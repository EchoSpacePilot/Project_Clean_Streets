# Bildmodell – Verantwortung Yannick

Der Dienst trennt das eigene Bildmodell von App und Datenbank. Gewichte liegen lokal oder in einem versionierten Hugging-Face-Modellrepository. Das App-Backend ruft Inferenz über diesen Dienst auf. Ein späterer Wechsel des Inferenzhosts verändert den Vertrag nicht.

## Start und Tests

Vom Repository-Root:

```powershell
npm run setup
npm run model:dev
npm run model:test
```

`GET /health` prüft den Service-Prozess. `GET /ready` liefert ohne geladenes Modell bewusst HTTP 503. `MODEL_BACKEND=unconfigured` ist ein Integrationszustand und erfindet keine Vorhersagen.

## API v1

`POST /v1/analyze` akzeptiert Multipart-FormData:

| Feld | Inhalt |
| --- | --- |
| `task` | `screening` oder `cleanup_review` |
| `image` | JPEG / PNG / WebP, höchstens 8 MiB |
| `reference` | Vorher-Foto; für `cleanup_review` erforderlich |

Das Backend authentifiziert sich mit `Authorization: Bearer <MODEL_SERVICE_TOKEN>`. Dieser Token und ein optionaler `HF_TOKEN` bleiben serverseitig. Der Dienst lädt keine beliebigen Bild-URLs herunter.

```json
{
  "schemaVersion": "1",
  "task": "screening",
  "outcome": "inconclusive",
  "confidence": null,
  "modelVersion": null,
  "source": "unconfigured",
  "explanation": "Noch kein evaluiertes Bildmodell verbunden. Menschliche Prüfung erforderlich."
}
```

| Aufgabe | Ergebnisnamen |
| --- | --- |
| Screening | `no_hazard_detected`, `potential_hazard`, `inconclusive` |
| Cleanup-Bewertung | `likely_cleaner`, `litter_visible`, `inconclusive` |

Ein Confidence-Score ist ohne Evaluation keine garantierte Wahrscheinlichkeit. Das Backend kann den Hinweis speichern; die Sammlung bestätigt weiterhin ein unabhängiger Mensch.

## Eigenes Modell anschließen

1. Aufgaben und Labels definieren. Ein einzelner Müllklassifikator ist keine Vorher-/Nachher-Verifikation.
2. Datensatz mit Quellen und Nutzungsrechten versionieren. Nahezu gleiche Bilder und Aufnahmen desselben Orts nicht zwischen Training und Test verteilen.
3. Mit einem geeigneten vortrainierten Modell beginnen; bei Bedarf auf eigenen gelabelten Bildern fine-tunen.
4. Gewichte unter `model-artifacts` ablegen oder auf Hugging Face mit einer unveränderlichen Commit-Revision veröffentlichen. Keine Artefakte nach GitHub pushen.
5. Optional installieren: `uv --cache-dir .local/uv-cache sync --project services/model --extra inference`.
6. `MODEL_BACKEND=transformers` setzen. `MODEL_PATH` verwenden oder `HF_MODEL_ID` plus `HF_MODEL_REVISION` festlegen.
7. `app/predictor.py` implementieren und Tests ergänzen. Das vorhandene Screening-Mapping kennt `litter` und `potential_hazard`; andere Labels und niedrige Scores bleiben `inconclusive`.
8. Service neu starten und realistische Bilder prüfen. Für `cleanup_review` bleibt der Adapter absichtlich unentschieden, bis ein passendes Paarbild-Verfahren evaluiert wurde.

## Evaluation vor Feldnutzung

Erfasst Modellrevision, Datensatzversion, Labelregeln, Aufteilung nach Orten, Confusion Matrix, Precision/Recall je Klasse, übersehene Gefahren, fälschlich als erledigt bewertete Sammlungen und Inferenzlaufzeit. Schwellenwerte gemeinsam festlegen; `SCREENING_THRESHOLD=0.95` im Startadapter ist ein Entwicklungswert und noch kein empirisch freigegebener Grenzwert.

Fotos können die tatsächliche Entsorgung, die Identität einer Person oder die Sicherheit unbekannter Stoffe nicht beweisen. Keine automatische Cleanup-Freigabe oder Rangvergabe aus einem Modellscore.
