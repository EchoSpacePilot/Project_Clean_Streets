# Clean Streets

Ein MVP für gemeinsames Müllsammeln in Aachen im FH-Aachen-Kurs _Interdisziplinäre Prototypentwicklung_.

Der aktuelle Stand ist eine ausführbare Entwicklungsgrundlage mit Android-/iOS-App, lokaler Web-Vorschau, Reviewer-Oberfläche, Supabase-Migrationen und einer Schnittstelle für das eigene Bildmodell. Jannik ergänzt die echten Modellgewichte. Die native App ist noch nicht im App Store veröffentlicht.

Der bisherige Vite-Prototyp liegt in [prototypes/browser](prototypes/browser/README.md). Er hat eigene Startbefehle und ein eigenes Supabase-Schema. Die App aus `apps/mobile` und der Vite-Prototyp benötigen getrennte Datenbanken.

## Lokal starten

Voraussetzungen: Node.js 24 LTS, npm und [uv](https://docs.astral.sh/uv/getting-started/installation/). Die Python-Umgebung verwendet Python 3.12. Docker wird für den vollständigen lokalen Supabase-Betrieb benötigt.

```powershell
npm ci
npm run setup
npm run dev
```

| Oberfläche / Dienst                            | Lokale Adresse               |
| ---------------------------------------------- | ---------------------------- |
| Mobile UI im Browser zur schnellen Entwicklung | http://localhost:8081        |
| Reviewer-Oberfläche und API                    | http://localhost:3000        |
| Modell-Service / API-Dokumentation             | http://localhost:8000/docs   |
| Modell-Service erreichbar?                     | http://localhost:8000/health |
| Supabase Studio, nach `npm run db:start`       | http://localhost:54323       |

Die Voreinstellung `APP_MODE=demo` verwendet flüchtige Beispieldaten und gekennzeichnete Testidentitäten. Mehrere lokale Ansichten teilen denselben API-Prozess. Beim Neustart gehen die Beispieldaten verloren. In einem Produktionsbuild ist der Demo-Modus gesperrt.

Für ein Smartphone im gleichen WLAN:

```powershell
npm run dev -- --lan
```

Die vom Expo-Terminal ausgegebene Adresse mit Expo Go auf einem kompatiblen Android-/iOS-Gerät öffnen. Der API-Hostname wird aus der Expo-Adresse ermittelt. Beide Geräte müssen den Entwicklungsrechner erreichen können. Für eigene installierbare App-Builds gibt es `apps/mobile/eas.json`; diese benötigen ein eigenes Expo-/Store-Setup. Die Web-Vorschau ersetzt den abschließenden Test auf echten Geräten nicht.

## Technologie und Struktur

| Bereich                            | Technologie                                           | Verzeichnis              |
| ---------------------------------- | ----------------------------------------------------- | ------------------------ |
| Android / iOS                      | React Native, Expo Router, TypeScript                 | `apps/mobile`            |
| Review und API                     | Next.js, React, TypeScript, später auf Vercel         | `apps/web`               |
| Gemeinsame Schnittstellen          | TypeScript und Zod                                    | `packages/contracts`     |
| Anmeldung, Daten und private Fotos | Supabase Auth, Postgres, Storage                      | `supabase`               |
| Eigenes Bildmodell                 | Python, FastAPI; optional Transformers / Hugging Face | `services/model`         |
| Kartenvorschau im Web              | Leaflet / OpenStreetMap                               | mobile Web-Komponente    |
| Native Karte                       | react-native-maps                                     | mobile native Komponente |

Die API greift mit der Sitzung des angemeldeten Benutzers auf Supabase zu. Die Datenbank erzwingt Teilnahme-, Nachweis- und Review-Regeln. Der Python-Service verarbeitet Bilder ausschließlich über die geschützte Backend-Schnittstelle. Modellhinweise können keine Sammlung genehmigen.

Für die [spätere Veröffentlichung auf Vercel](docs/ENTWICKLUNG.md#vercel) sind Vorschauen aus `dev` und der Produktivbetrieb aus `main` nach Yassirs Review vorgesehen. Die Android- und iOS-App bauen wir separat mit Expo.

## MVP-Ablauf

1. Als Gast Karte und Status ansehen.
2. Anmelden, nahe Meldungen prüfen und eine Stelle mit Foto und korrigierbarem Pin melden.
3. Bildprüfung: möglicher gefährlicher Abfall oder Unsicherheit führt zur Sicherheitsprüfung. Ohne verbundenes Modell bleibt eine neue Meldung ebenfalls in dieser Prüfung.
4. Nach Freigabe mithelfen; Reporter können selbst teilnehmen.
5. Nachher-Foto und Entsorgungsnotiz vollständig speichern und zur Prüfung einreichen.
6. Eine berechtigte Person außerhalb der Reporter-/Teilnehmergruppe bestätigt, fragt nach oder lehnt ab.
7. Bestätigte Teilnahmen bestimmen Profilrang und freiwillige Rangliste. Ein sauberer Ort zählt insgesamt genau einmal.

Eine Meldung oder ein Upload allein gibt keinen Fortschritt. Drei Helfende an einer Stelle ergeben eine bestätigte Sammlung und drei eindeutige Teilnahmen. Das Teilen des Profils veröffentlicht keine privaten Nachweisfotos. NFC, Gutscheine, zeitbasierte Wettbewerbe und weitere Spielmechaniken sind nicht Teil dieses MVP.

Volle Behälter oder problematische Fundstellen können weiterhin über den [Aachener Mängelmelder](https://serviceportal.aachen.de/de/suche/-/vr-bis-detail/dienstleistung/5802006/show) gemeldet werden. Eine automatische Weiterleitung oder Kooperation mit der Stadt wird nicht behauptet.

## Zusammenarbeit

| Person        | Hauptverantwortung                                                                                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Yassir**    | Mobile UI, Next.js-API, Supabase-Integration, lokale Umgebung, Review der Integration und Merge nach `main`           |
| **Jannik**   | Datensatz, Training / Fine-Tuning, Modellevaluation, Python-Adapter und versionierte Modellartefakte auf Hugging Face |
| **Gemeinsam** | API-Vertrag, Datenschutz der Trainingsbilder, Gerätests und Abnahme des vollständigen Ablaufs                         |

Konkrete Arbeitspakete stehen in [docs/AUFGABEN.md](docs/AUFGABEN.md). [CONTRIBUTING.md](CONTRIBUTING.md) enthält den Entwicklungsablauf. Features gehen über eigene Branches und Pull Requests nach `dev`. Yassir prüft und merged ausschließlich von `dev` nach `main`.

## Checks

```powershell
npm run doctor
npm run check
npm run build:web
npm run build:mobile:web
# Android-, iOS- und Web-Bundles; noch kein signiertes Installationspaket:
npm run build:all -w @clean-streets/mobile
```

Die Datenbanktests verwenden eingebettetes PostgreSQL (PGlite) mit nachgebildeten Supabase-Schemas. Sie prüfen echte SQL-Funktionen und RLS-Regeln, ersetzen aber keinen Integrationstest des vollständigen Supabase-Stacks und keine Rennen mit getrennten Postgres-Verbindungen.

## Weitere Dokumentation

- [Architektur und Datenfluss](docs/ARCHITEKTUR.md)
- [Lokale Umgebung, Supabase und Gerätests](docs/ENTWICKLUNG.md)
- [Aufgaben für Yassir und Jannik](docs/AUFGABEN.md)
- [Prüfstand und offene Abnahme](docs/VERIFIKATION.md)
- [Modellvertrag und Evaluation](services/model/README.md)

## Lizenz

GPL-3.0-only; siehe [LICENSE](LICENSE). Der Expo-Starter enthält seine ursprünglichen Lizenzhinweise unter `apps/mobile/LICENSE`.
