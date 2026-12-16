"""Export waste and pollution reports from Aachen's public map or RSS feed."""

import argparse
import hmac
import io
import json
import os
import re
import sys
from contextlib import contextmanager
from datetime import timezone
from email.utils import parsedate_to_datetime
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from tempfile import NamedTemporaryFile
from time import monotonic, sleep
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen
from xml.etree import ElementTree


FEED_URL = "https://maengelmelder.aachen.de/bms/rss"
MAP_URL = "https://maengelmelder.aachen.de/api/v1/domain/256/message/geojson"
MAP_CATEGORIES = ((2611, "muell"), (3309, "muell"), (2493, "verschmutzung"),
                  (3366, "verschmutzung"), (2486, "muell"), (3317, "verschmutzung"))
CRAWL_DELAY_SECONDS = 120
REPORT_URL = re.compile(r"https://maengelmelder\.aachen\.de/bms/([0-9]+)")
LOCAL_SUPABASE = "http://127.0.0.1:54321"
PHOTO_TABLE = "/rest/v1/aachen_report_photos"
PHOTO_BUCKET = "/storage/v1/object/aachen-report-photos"
MAX_PHOTO_BYTES = 10 * 1024 * 1024
COORDINATES = re.compile(r"<dt>\s*Geokoordinaten\s*</dt>\s*<dd[^>]*>\s*(\d+[,.]\d+)\s*-\s*(\d+[,.]\d+)", re.I)
DESCRIPTIONS = {
    ("muell",): "Gemeldeter Müll im öffentlichen Raum.",
    ("verschmutzung",): "Gemeldete Verschmutzung im öffentlichen Raum.",
    ("muell", "verschmutzung"): "Gemeldeter Müll und Verschmutzung im öffentlichen Raum.",
}
REPORTED_ITEMS = {
    "Sperrmüll": re.compile(r"\b(?:sperrmüll|sperrgut)\b", re.I),
    "Elektroschrott": re.compile(r"\belektroschrott\b", re.I),
    "Autoreifen": re.compile(r"\bautoreifen\b", re.I),
    "Müllsäcke": re.compile(r"\b(?:abfalls(?:ack|äcke)|mülls(?:ack|äcke)|mülltüte[n]?)\b", re.I),
    "Glasscherben": re.compile(r"\b(?:glasscherben|glasbruch)\b", re.I),
    "Hundekot": re.compile(r"\bhundekot\b", re.I),
}
TOPICS = {
    "muell": re.compile(r"\b\w*(?:müll|muell|abfall|abfäll|sperrgut|hundekot)\w*\b", re.I),
    "verschmutzung": re.compile(r"\b\w*(?:verschmutz|verunreinig|verdreck)\w*\b", re.I),
}


def is_gallery_image(url):
    parts = urlsplit(url)
    return (
        parts.scheme == "https"
        and parts.netloc == "imbo.werdenktwas.de"
        and parts.path.startswith("/users/prod-wdw/images/")
    )


class DescriptionText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


class ReportPhotos(HTMLParser):
    def __init__(self):
        super().__init__()
        self.gallery_link = None
        self.urls = []

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == "a":
            self.gallery_link = attrs.get("href") if attrs.get("data-gallery") else None
        if tag != "img" or "bms-details-picture" not in (attrs.get("class") or "").split():
            return
        if not self.gallery_link or not attrs.get("src"):
            return
        if is_gallery_image(self.gallery_link) and self.gallery_link not in self.urls:
            self.urls.append(self.gallery_link)

    def handle_endtag(self, tag):
        if tag == "a":
            self.gallery_link = None


def matching_reports(xml):
    channel = ElementTree.fromstring(xml).find("channel")
    if channel is None:
        raise ValueError("Kein RSS-Kanal in der Eingabe gefunden.")

    reports = {}
    for item in channel.findall("item"):
        link = item.findtext("link", "").strip()
        match = REPORT_URL.fullmatch(link)
        if match is None:
            continue

        description = DescriptionText()
        description.feed(item.findtext("description", ""))
        description.close()
        text = " ".join([item.findtext("title", ""), *description.parts])
        topics = [topic for topic, pattern in TOPICS.items() if pattern.search(text)]
        if not topics:
            continue

        report_id = match.group(1)
        date = item.findtext("pubDate", "").strip()
        timestamp = parsedate_to_datetime(date) if date else None
        if timestamp and timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=timezone.utc)
        reports[report_id] = {
            "source_id": report_id,
            "source_url": link,
            "published_at": timestamp.astimezone(timezone.utc).isoformat() if timestamp else None,
            "topics": topics,
            "reported_items": [label for label, pattern in REPORTED_ITEMS.items() if pattern.search(text)],
        }

    return list(reports.values())


class Portal:
    def __init__(self):
        self.next_request = 0

    @contextmanager
    def open(self, url):
        delay = self.next_request - monotonic()
        if delay > 0:
            sleep(delay)
        self.next_request = monotonic() + CRAWL_DELAY_SECONDS
        request = Request(url, headers={"User-Agent": "Project-Clean-Streets-RSS-Exporter/1.0"})
        with urlopen(request, timeout=20) as response:
            yield response


def inspect_report(report, portal):
    try:
        with portal.open(report["source_url"]) as response:
            html = response.read().decode(response.headers.get_content_charset() or "utf-8", errors="replace")
    except HTTPError as error:
        if error.code not in (404, 410):
            raise
        return None

    photos = ReportPhotos()
    photos.feed(html)
    photos.close()
    if not photos.urls:
        return None

    location = report.get("location")
    match = COORDINATES.search(html)
    if match:
        latitude, longitude = (float(value.replace(",", ".")) for value in match.groups())
        location = {"latitude": round(latitude, 2), "longitude": round(longitude, 2)}
    return {**report, "location": location, "image_urls": photos.urls}


def export_reports(xml, portal, max_details, *, existing=(), target=None, checkpoint=None):
    reports = list(existing)
    existing_ids = {report["source_id"] for report in reports}
    candidates = [report for report in matching_reports(xml) if report["source_id"] not in existing_ids][:max_details]
    for index, report in enumerate(candidates, 1):
        if target is not None and len(reports) >= target:
            break
        print(f"Prüfe Meldung {index}/{len(candidates)} auf Fotos …", file=sys.stderr, flush=True)
        result = inspect_report(report, portal)
        if result is not None and (target is None or result["location"] is not None):
            reports.append(result)
            if checkpoint is not None:
                checkpoint({"source": FEED_URL, "reports": reports})

    return {"source": FEED_URL, "reports": reports}


def map_reports(portal, category, topic):
    query = urlencode({"sort": "-created", "rows": 200, "visible_map": 1, "type": category})
    with portal.open(f"{MAP_URL}?{query}") as response:
        layer = json.load(response)
    if layer.get("type") != "FeatureCollection" or not isinstance(layer.get("features"), list):
        raise ValueError("Die öffentliche Karte lieferte keine GeoJSON-Meldungen.")

    for feature in layer["features"]:
        source_id = str(feature.get("id", ""))
        geometry = feature.get("geometry") or {}
        coordinates = geometry.get("coordinates", [])
        if not source_id.isascii() or not source_id.isdecimal() or geometry.get("type") != "Point" or len(coordinates) < 2:
            continue
        longitude, latitude = coordinates[:2]
        if not (50.6 <= latitude <= 51 and 5.9 <= longitude <= 6.4):
            continue
        yield {
            "source_id": source_id,
            "source_url": f"https://maengelmelder.aachen.de/bms/{source_id}",
            "topics": [topic],
            "location": {"latitude": round(latitude, 2), "longitude": round(longitude, 2)},
        }


def collect_map(portal, path, existing, checked, target, max_details):
    reports = list(existing.values())
    checked.update(existing)
    export = {"source": MAP_URL, "reports": reports, "checked_ids": sorted(checked)}
    inspected = 0
    for category, topic in MAP_CATEGORIES:
        print(f"Lade öffentliche Kartenkategorie {category} …", file=sys.stderr, flush=True)
        for report in map_reports(portal, category, topic):
            if report["source_id"] in checked:
                continue
            print(f"Stand {len(reports)}/{target}. Prüfe Meldung {report['source_id']} …", file=sys.stderr, flush=True)
            result = inspect_report(report, portal)
            checked.add(report["source_id"])
            inspected += 1
            if result is not None:
                reports.append(result)
            export["checked_ids"] = sorted(checked)
            save_collection(path, export)
            if len(reports) >= target or inspected == max_details:
                return export
    return export


def save_collection(path, export):
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as pending:
        pending_path = Path(pending.name)
        try:
            json.dump(export, pending, ensure_ascii=False, indent=2)
            pending.write("\n")
            pending.close()
            pending_path.replace(path)
        finally:
            pending.close()
            pending_path.unlink(missing_ok=True)


def photo_type(data):
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", "png"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "image/webp", "webp"
    raise ValueError("Nur JPEG, PNG und WebP werden unterstützt.")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def export_reports_list(export):
    if not isinstance(export, dict) or export.get("source") not in (FEED_URL, MAP_URL) or not isinstance(export.get("reports"), list):
        raise ValueError("Die Datei ist kein JSON-Export des Aachener Mängelmelders.")
    for report in export["reports"]:
        if not isinstance(report, dict):
            raise ValueError("Ungültiger Eintrag im Export.")
        source_id = report.get("source_id")
        source_url = report.get("source_url", "")
        match = REPORT_URL.fullmatch(source_url) if isinstance(source_url, str) else None
        if match is None or match.group(1) != source_id:
            raise ValueError("Ungültiger Meldungslink oder ungültige ID im Export.")
        urls = report.get("image_urls")
        if not isinstance(urls, list) or not all(isinstance(url, str) and is_gallery_image(url) for url in urls):
            raise ValueError(f"Ungültige Bildlinks für Meldung {source_id}.")
        yield report


def photo_entries(report):
    for index, url in enumerate(dict.fromkeys(report["image_urls"]), 1):
        yield f"{report['source_id']}-{index:02d}", url


def reviewed_photo_paths(directory, name):
    paths = (directory / f"{name}.{ext}" for ext in ("jpg", "jpeg", "png", "webp"))
    return [path for path in paths if path.is_file()]


def prepare_photos(export, directory):
    directory.mkdir(parents=True, exist_ok=True)
    opener = build_opener(NoRedirect())
    for report in export_reports_list(export):
        for name, url in photo_entries(report):
            if any((directory / f"{name}.{ext}").exists() for ext in ("jpg", "png", "webp")):
                continue
            with opener.open(url, timeout=30) as response:
                data = response.read(MAX_PHOTO_BYTES + 1)
            if len(data) > MAX_PHOTO_BYTES:
                raise ValueError(f"Foto {name} ist größer als 10 MiB.")
            _, extension = photo_type(data)
            (directory / f"{name}.{extension}").write_bytes(data)


def anonymized_metadata(report, key):
    topics = report.get("topics")
    if not isinstance(topics, list) or not all(isinstance(topic, str) for topic in topics):
        raise ValueError("Ungültige Themen im Export.")
    topics = sorted(set(topics))
    description = DESCRIPTIONS.get(tuple(topics))
    items = report.get("reported_items", [])
    if not isinstance(items, list) or not all(isinstance(item, str) and item in REPORTED_ITEMS for item in items):
        raise ValueError("Ungültige Beschreibungsmerkmale im Export.")
    items = [item for item in REPORTED_ITEMS if item in items]
    location = report.get("location")
    if description is None or not isinstance(location, dict):
        raise ValueError("Thema oder Kartenstandort fehlt. Bitte einen aktuellen Export erzeugen.")
    latitude = location.get("latitude")
    longitude = location.get("longitude")
    if not isinstance(latitude, (float, int)) or not isinstance(longitude, (float, int)):
        raise ValueError("Ungültige Koordinaten im Export.")
    if not (50.6 <= latitude <= 51 and 5.9 <= longitude <= 6.4):
        raise ValueError("Koordinaten liegen außerhalb des Suchbereichs Aachen.")
    if items:
        description += " Genannt: " + ", ".join(items) + "."
    return {
        "report_key": hmac.new(key.encode(), f"aachen-report:{report['source_id']}".encode(), sha256).hexdigest(),
        "latitude": round(latitude, 2),
        "longitude": round(longitude, 2),
        "topics": topics,
        "description": description,
    }


def write_map_preview(export, directory, output):
    examples = []
    for report in export_reports_list(export):
        if not any(len(reviewed_photo_paths(directory, name)) == 1 for name, _ in photo_entries(report)):
            continue
        metadata = anonymized_metadata(report, "local-preview")
        examples.append({
            "id": f"local-{len(examples) + 1}",
            **{name: metadata[name] for name in ("latitude", "longitude", "description")},
        })
    save_collection(output, examples)
    print(f"{len(examples)} geprüfte Beispiele für die lokale Karte gespeichert.")


def import_photos(export, key, directory):
    try:
        from PIL import Image, ImageOps
    except ImportError as error:
        raise ValueError("Für den Fotoimport wird Pillow benötigt: python -m pip install Pillow") from error

    opener = build_opener(NoRedirect())
    credentials = {"apikey": key}
    if key.count(".") == 2:
        credentials["Authorization"] = f"Bearer {key}"
    preflight = Request(LOCAL_SUPABASE + PHOTO_TABLE + "?select=storage_path&limit=1", headers=credentials)
    with opener.open(preflight, timeout=10):
        pass

    saved = 0
    skipped = 0
    failed = 0
    for report in export_reports_list(export):
        paths = set()
        for name, _ in photo_entries(report):
            reviewed = reviewed_photo_paths(directory, name)
            if not reviewed:
                skipped += 1
                continue

            try:
                if len(reviewed) != 1:
                    raise ValueError("Genau eine geprüfte Bilddatei pro Foto ablegen.")
                metadata = anonymized_metadata(report, key)
                if reviewed[0].stat().st_size > MAX_PHOTO_BYTES:
                    raise ValueError("Das Foto ist größer als 10 MiB.")
                with Image.open(reviewed[0], formats=["JPEG", "PNG", "WEBP"]) as image:
                    pixels = ImageOps.exif_transpose(image).convert("RGB")
                    clean = Image.new("RGB", pixels.size)
                    clean.paste(pixels)
                    encoded = io.BytesIO()
                    clean.save(encoded, format="JPEG", quality=90)
                data = encoded.getvalue()
                if len(data) > MAX_PHOTO_BYTES:
                    raise ValueError("Das neu kodierte Foto ist größer als 10 MiB.")
                storage_path = f"{metadata['report_key']}/{sha256(data).hexdigest()}.jpg"
                if storage_path in paths:
                    continue

                upload = Request(LOCAL_SUPABASE + PHOTO_BUCKET + "/" + storage_path, data=data, headers={
                    **credentials, "Content-Type": "image/jpeg", "x-upsert": "true",
                })
                with opener.open(upload, timeout=30):
                    pass

                photo = {
                    **metadata,
                    "storage_path": storage_path,
                    "byte_size": len(data),
                }
                upsert = Request(LOCAL_SUPABASE + PHOTO_TABLE + "?on_conflict=storage_path",
                                 data=json.dumps(photo).encode("utf-8"), headers={
                                     **credentials, "Content-Type": "application/json",
                                     "Prefer": "resolution=merge-duplicates,return=minimal",
                                 })
                with opener.open(upsert, timeout=15):
                    pass
                paths.add(storage_path)
                saved += 1
            except (OSError, ValueError, Image.DecompressionBombError) as error:
                print(f"Foto {name}: {error}", file=sys.stderr)
                failed += 1

    print(f"{saved} Fotos gespeichert, {skipped} ohne geprüfte Datei, {failed} fehlgeschlagen.")
    return int(failed > 0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--input", type=Path, help="Lokal gespeicherte RSS-Datei einlesen")
    source.add_argument("--import-export", type=Path, help="JSON-Export für die Fotovorbereitung oder den Import")
    source.add_argument("--from-map", action="store_true", help="Öffentliche Kartenkategorien anstelle des RSS-Feeds prüfen")
    photos = parser.add_mutually_exclusive_group()
    photos.add_argument("--prepare-photos", type=Path, help="Originalfotos zur Prüfung lokal herunterladen")
    photos.add_argument("--reviewed-photos", type=Path, help="Ausschließlich geprüfte Fotos aus diesem Ordner importieren")
    parser.add_argument("--preview-output", type=Path, help="Nur Kartenfelder geprüfter Beispiele für die lokale App schreiben")
    parser.add_argument("--output", type=Path, help="JSON-Datei schreiben (Standard: stdout)")
    parser.add_argument("--max-details", type=int, help="Höchstens so viele passende Detailseiten prüfen")
    parser.add_argument("--collect", type=int, help="Den lokalen Bestand bis zur Zielzahl ergänzen")
    args = parser.parse_args()
    if args.max_details is not None and args.max_details < 1:
        parser.error("--max-details muss mindestens 1 sein")
    if args.import_export and (args.output or args.max_details is not None or args.collect is not None):
        parser.error("--output, --max-details und --collect sind nur beim Export verfügbar")
    if args.collect is not None and (args.collect < 1 or not args.output):
        parser.error("--collect benötigt eine positive Zielzahl und --output")
    if args.from_map and args.collect is None:
        parser.error("--from-map benötigt --collect und --output")
    if bool(args.import_export) != bool(args.prepare_photos or args.reviewed_photos):
        parser.error("--import-export benötigt --prepare-photos oder --reviewed-photos und umgekehrt")
    if args.preview_output and not args.reviewed_photos:
        parser.error("--preview-output benötigt --import-export und --reviewed-photos")

    try:
        if args.import_export:
            export = json.loads(args.import_export.read_text(encoding="utf-8-sig"))
            if args.prepare_photos:
                prepare_photos(export, args.prepare_photos)
                return 0
            if not args.reviewed_photos.is_dir():
                raise ValueError("Der Ordner mit den geprüften Fotos fehlt.")
            if args.preview_output:
                write_map_preview(export, args.reviewed_photos, args.preview_output)
                return 0
            key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
            if not key:
                raise ValueError("SUPABASE_SERVICE_ROLE_KEY für das lokale Supabase fehlt.")
            return import_photos(export, key, args.reviewed_photos)

        existing = {}
        checked = set()
        if args.collect and args.output.exists():
            previous = json.loads(args.output.read_text(encoding="utf-8-sig"))
            for report in export_reports_list(previous):
                if report.get("location") and report["image_urls"]:
                    existing[report["source_id"]] = report
            checked = set(previous.get("checked_ids", ()))
            if len(existing) >= args.collect:
                print(f"{len(existing)}/{args.collect} Meldungen mit Foto und Standort vorhanden.")
                return 0

        portal = Portal()
        if args.from_map:
            export = collect_map(portal, args.output, existing, checked, args.collect, args.max_details)
            save_collection(args.output, export)
            count = len(export["reports"])
            print(f"{count}/{args.collect} Meldungen mit Foto und Standort vorhanden.")
            return int(count < args.collect and args.max_details is None)
        if args.input:
            xml = args.input.read_bytes()
        else:
            with portal.open(FEED_URL) as response:
                xml = response.read()
        if args.collect:
            export = export_reports(xml, portal, args.max_details, existing=existing.values(),
                                    target=args.collect, checkpoint=lambda data: save_collection(args.output, data))
            save_collection(args.output, export)
            print(f"{len(export['reports'])}/{args.collect} Meldungen mit Foto und Standort vorhanden.")
            return 0

        output = json.dumps(export_reports(xml, portal, args.max_details), ensure_ascii=False, indent=2) + "\n"
        if args.output:
            args.output.write_text(output, encoding="utf-8")
        else:
            sys.stdout.buffer.write(output.encode("utf-8"))
    except (OSError, ElementTree.ParseError, ValueError) as error:
        parser.exit(1, f"Vorgang fehlgeschlagen: {error}\n")


if __name__ == "__main__":
    sys.exit(main())
