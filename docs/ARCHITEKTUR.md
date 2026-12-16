# MVP-Architektur

Stand: Entwicklungsgrundlage, Dezember 2026. Diese Architektur folgt der vereinbarten mobilen Ausrichtung und ersetzt die frühere reine Vite-Web-App als Implementierungsziel.

## Systemgrenzen

```mermaid
flowchart LR
  Phone["Android / iOS: Expo + React Native + TypeScript"]
  subgraph Web["apps/web · lokal, später auf Vercel"]
    Review["Reviewer: Next.js + React"]
    API["Next.js API: Sitzung und Eingaben prüfen"]
  end
  Auth["Supabase Auth"]
  DB["Postgres: RLS und transaktionale RPCs"]
  Photos["Supabase Storage: privater evidence-Bucket"]
  ML["Python / FastAPI: eigenes Bildmodell"]
  HF["Hugging Face: versioniertes Modellartefakt"]
  Phone --> Auth
  Review --> Auth
  Phone --> API
  Review --> API
  API --> DB
  API --> Photos
  Phone -. geplanter Direktupload .-> Photos
  API -->|Bildbytes und Service-Token| ML
  HF -. fixierte Revision .-> ML
```

Das native UI und der Reviewer teilen Domain-Typen und Validierung, aber keine Bildschirmkomponenten. Native Ansichten verwenden React-Native-Komponenten. Die Browser-Vorschau ist ein Entwicklungswerkzeug. Next.js stellt die Desktop-Prüfung und die API bereit; es wird nicht in die Smartphone-App eingebettet.

## Foto-Uploads auf Vercel

Aktuell sendet die App Fotos bis 8 MiB an `POST /api/v1/uploads`. Das überschreitet bei großen Bildern das [Standardlimit von 4,5 MB für Anfragen an Vercel Functions](https://vercel.com/docs/functions/limitations#request-body-size). Für die [Veröffentlichung](ENTWICKLUNG.md#vercel) ist daher folgender Ablauf geplant.

1. Die angemeldete App lädt ein Foto direkt in den privaten Supabase-Bucket `evidence` hoch. Die Storage-Regeln beschränken den Schreibzugriff auf den eigenen Benutzerpfad.
2. Nach erfolgreichem Upload schickt die App den Objektpfad mit der Meldung oder dem Nachweis an die API. Bei einem Abbruch bleibt die Einreichung wiederholbar.
3. Die API prüft mit der Benutzersitzung Zugriff, Dateigröße und Bildformat. Die Datenbank prüft Eigentümerpfad und Existenz vor dem Statuswechsel. Der Modell-Service erhält die Bilder weiterhin nur vom Backend.

## Komponenten

| Verzeichnis                  | Verantwortung                                          | Darf nicht                                        |
| ---------------------------- | ------------------------------------------------------ | ------------------------------------------------- |
| `apps/mobile/src/app`        | Navigation und mobile Screens                          | Secrets enthalten oder Freigaben direkt setzen    |
| `apps/mobile/src/components` | Wiederverwendbare UI und Plattformkarten               | Geschäftsregeln ersetzen                          |
| `apps/web/src/app/api/v1`    | Authentifizierte Anwendungsfälle und Bildweitergabe    | Vom Client gelieferte Rollen vertrauen            |
| `apps/web/src/server`        | Supabase- und klar getrennter Demo-Adapter             | Demo-Identitäten in Produktion zulassen           |
| `packages/contracts`         | API-Datentypen, Zod-Schemas und Rangberechnung         | Plattform- oder Modellcode importieren            |
| `supabase/migrations`        | Datenmodell, RLS, Storage-Regeln und Übergänge         | Nach angewendeter Migration still geändert werden |
| `services/model/app`         | Bilder decodieren, Inferenz, standardisiertes Resultat | Konten, Punkte oder Freigaben verwalten           |

## Datenmodell

| Objekt              | Wesentliche Regel                                                               |
| ------------------- | ------------------------------------------------------------------------------- |
| `profiles`          | Anzeigename und freiwillige Ranglistenteilnahme; keine Reviewer-Rolle           |
| `private.reviewers` | Nur administrativ vergebene Berechtigungen                                      |
| `cleanups`          | Ein Ort, privates Vorher-Foto, Status, Screening-Hinweis                        |
| `participations`    | Primärschlüssel aus Cleanup und Benutzer verhindert doppelte Teilnahme          |
| `submissions`       | Ein aktueller Nachweis je Cleanup; Revisionen erlauben Antworten auf Rückfragen |
| `review_events`     | Entscheidungen mit Reviewer, Begründung und Zeitpunkt                           |
| `storage.objects`   | Private, unveränderliche Bilder; Schreibpfad beginnt mit Benutzer-ID            |

Öffentliche Views `cleanup_map`, `community_stats` und `leaderboard` geben ausschließlich die ausgewählten öffentlichen Felder bzw. Aggregate frei. Die Rangliste zeigt nur freiwillig freigegebene Anzeigenamen. Private Fotos und Entsorgungsnotizen sind kein Teil dieser Views.

## Zustandsmodell

```mermaid
stateDiagram-v2
  [*] --> hazard_review: Meldung und Vorher-Foto gespeichert
  hazard_review --> open: Modell ohne Gefahrenhinweis oder unabhängige Freigabe
  hazard_review --> rejected: Fachprüfung lehnt ab
  open --> in_progress: Eindeutige Teilnahme
  in_progress --> pending_review: Nachher-Foto und Entsorgungsnotiz gespeichert
  pending_review --> needs_info: Rückfrage
  needs_info --> pending_review: Antwort der einreichenden Person
  pending_review --> approved: Unabhängige Bestätigung
  pending_review --> rejected: Ablehnung mit Begründung
```

Ein Ergebnis ohne erkannten Gefahrenhinweis ist keine Sicherheitsgarantie. Unklare, fehlende oder fehlgeschlagene Modellresultate führen nicht zu einer automatischen Sicherheitsfreigabe. Ein möglicher Gefahrfund kann an die Stadt gemeldet werden. Es gibt keine Belohnung für das Sammeln gefährlicher Gegenstände.

## Anwendungsfälle und API

Alle Routen liegen unter `/api/v1`. Erfolgsantworten enthalten `{ data: ... }`, Fehler `{ error: ... }`. Die API ist nicht cachebar. Native Clients senden ein Supabase-Bearer-Token; Browserzugriffe werden zusätzlich auf konfigurierte Origins beschränkt.

| Methode / Route             | Zugang                          | Verhalten                                                           |
| --------------------------- | ------------------------------- | ------------------------------------------------------------------- |
| `GET /cleanups`             | Öffentlich                      | Begrenzte Liste öffentlicher Map-Felder                             |
| `GET /cleanups/:id`         | Öffentlich / berechtigtes Konto | Private Evidenz nur bei Berechtigung                                |
| `GET /me`, `GET /progress`  | Je nach Inhalt                  | Sitzungsprofil, eigene Beiträge und öffentliche Aggregate           |
| `POST /uploads`             | Angemeldet                      | Privates Bild speichern, danach Objektpfad zurückgeben              |
| `POST /cleanups`            | Angemeldet                      | Gespeichertes Vorher-Foto voraussetzen; Screening anstoßen          |
| `POST /cleanups/:id/join`   | Angemeldet                      | Eindeutige, wiederholbare Teilnahme                                 |
| `POST /cleanups/:id/submit` | Teilnehmende                    | Vollständigen Nachweis speichern; Fehler verändern den Status nicht |
| `POST /cleanups/:id/review` | Unabhängiger Reviewer           | Transaktionaler Übergang und Audit-Eintrag                          |
| `POST /profile`             | Eigenes Konto                   | Anzeigename und Ranglisten-Einwilligung ändern                      |

Die eigentlichen Schreibregeln liegen in Postgres-RPCs, nicht nur in dieser API. Ein direkter Datenbankaufruf darf Reporter-/Teilnehmerausschlüsse nicht umgehen. Privilegierte Supabase- und Modell-Tokens werden ausschließlich serverseitig konfiguriert.

## Parallelität und Wiederholungen

- `join_cleanup` sperrt den Cleanup-Datensatz und verwendet den eindeutigen Teilnahme-Schlüssel.
- `submit_cleanup` prüft das vorhandene Storage-Objekt und die Notiz vor der Statusänderung. Dieselbe Einreichung ist wiederholbar; nach einer Rückfrage darf nur die einreichende Person antworten.
- `review_cleanup` prüft Rolle und Ausschluss auch bei wiederholter Bestätigung. Row Locks sorgen dafür, dass eine zweite Bestätigung keinen weiteren Abschluss erzeugt.
- Die Community-Zahl wird aus genehmigten Cleanups abgeleitet. Rangfortschritt wird aus eindeutigen Teilnahmen an diesen Cleanups abgeleitet.
- Ein Netzwerkfehler kann bereits gespeicherte Bilder zurücklassen. Beim erneuten Absenden wird der vorhandene Objektpfad wiederverwendet. Eine spätere serverseitige Bereinigung verwaister Uploads muss Referenzen und Aufbewahrungsfristen beachten.

## Modellgrenze

Yannick liefert das Modell hinter `POST /v1/analyze` des Python-Service. Vertrag und Beispiele stehen in `services/model/README.md`. Das Backend sendet Bildbytes, keine frei wählbare Download-URL. Dadurch wird der Modell-Service nicht zu einem allgemeinen URL-Downloader.

Der Standardadapter liefert ausdrücklich `inconclusive` und `source=unconfigured`. Das optionale Transformers-Screening unterstützt dokumentierte Labelnamen. Für echte Vorher-/Nachher-Bewertung ist ein getrennt evaluiertes Modell bzw. Verfahren erforderlich. Die finale Cleanup-Genehmigung bleibt im MVP menschlich.

## Bewusst außerhalb des MVP

NFC, einlösbare Belohnungen, Zeitrennen, Team-Ligen, Push-Benachrichtigungen, automatisches Genehmigen, automatische kommunale Übermittlung und öffentliche Nachweisfotos werden nicht eingebaut. Weitere Funktionen werden nach gesonderter Entscheidung ergänzt.
