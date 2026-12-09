"""Export recent waste and pollution reports from Aachen's public RSS feed."""

import argparse
import json
import re
import sys
from contextlib import contextmanager
from datetime import timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from time import monotonic, sleep
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree


FEED_URL = "https://maengelmelder.aachen.de/bms/rss"
CRAWL_DELAY_SECONDS = 120
REPORT_URL = re.compile(r"https://maengelmelder\.aachen\.de/bms/([0-9]+)")
TOPICS = {
    "muell": re.compile(r"\b\w*(?:müll|muell|abfall|abfäll|sperrgut|hundekot)\w*\b", re.I),
    "verschmutzung": re.compile(r"\b\w*(?:verschmutz|verunreinig|verdreck)\w*\b", re.I),
}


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
        url = urlsplit(self.gallery_link)
        if (
            url.scheme == "https"
            and url.netloc == "imbo.werdenktwas.de"
            and url.path.startswith("/users/prod-wdw/images/")
            and self.gallery_link not in self.urls
        ):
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


def export_reports(xml, portal, max_details):
    candidates = matching_reports(xml)[:max_details]
    reports = []
    for index, report in enumerate(candidates, 1):
        print(f"Prüfe Meldung {index}/{len(candidates)} auf Fotos …", file=sys.stderr, flush=True)
        try:
            with portal.open(report["source_url"]) as response:
                html = response.read().decode(response.headers.get_content_charset() or "utf-8", errors="replace")
        except HTTPError as error:
            if error.code not in (404, 410):
                raise
            continue

        photos = ReportPhotos()
        photos.feed(html)
        photos.close()
        if photos.urls:
            reports.append({**report, "image_urls": photos.urls})

    return {"source": FEED_URL, "reports": reports}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="Lokal gespeicherte RSS-Datei einlesen")
    parser.add_argument("--output", type=Path, help="JSON-Datei schreiben (Standard: stdout)")
    parser.add_argument("--max-details", type=int, help="Höchstens so viele passende Detailseiten prüfen")
    args = parser.parse_args()
    if args.max_details is not None and args.max_details < 1:
        parser.error("--max-details muss mindestens 1 sein")

    try:
        portal = Portal()
        if args.input:
            xml = args.input.read_bytes()
        else:
            with portal.open(FEED_URL) as response:
                xml = response.read()
        output = json.dumps(export_reports(xml, portal, args.max_details), ensure_ascii=False, indent=2) + "\n"
        if args.output:
            args.output.write_text(output, encoding="utf-8")
        else:
            sys.stdout.buffer.write(output.encode("utf-8"))
    except (OSError, ElementTree.ParseError, ValueError) as error:
        parser.exit(1, f"Export fehlgeschlagen: {error}\n")


if __name__ == "__main__":
    main()
