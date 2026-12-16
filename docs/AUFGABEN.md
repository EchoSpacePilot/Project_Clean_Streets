# Aufgaben und Zuständigkeiten

Ziel: Ein kleiner, prüfbarer MVP. Yassir arbeitet hauptsächlich an Oberfläche und Anwendungsbackend; Yannick verantwortet das eigene Bildmodell. Einträge mit „Grundlage vorhanden“ sind implementierte Startpunkte, keine Behauptung einer abgeschlossenen Produktabnahme.

| ID      | Priorität | Verantwortung                | Aufgabe                                        | Fertig, wenn                                                                                  |
| ------- | --------- | ---------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| DEV-01  | P0        | Beide                        | Lokale Umgebung auf beiden Rechnern einrichten | Beide starten App, API und Modell-Service; Lockfiles bleiben gleich                           |
| UI-01   | P0        | Yassir                       | Mobile Screens mit Figma abgleichen            | Karte, Detail, Meldung, Teilnahme, Nachweis und Profil sind auf zwei Geräten bedienbar        |
| API-01  | P0        | Yassir                       | Supabase lokal anbinden                        | Anmeldung, private Uploads und RPCs funktionieren mit echten lokalen Konten                   |
| DB-01   | P0        | Yassir                       | Rechte mit echtem Supabase prüfen              | Gäste sehen keine Evidenz; Beteiligte können auch als Reviewer nicht selbst freigeben         |
| ML-01   | P0        | Yannick                      | Modellaufgaben und Labels festlegen            | Gefahrenscreening und Vorher-/Nachher-Bewertung sind getrennt definiert; „unklar“ ist möglich |
| ML-02   | P0        | Yannick                      | Nutzbaren, gelabelten Datensatz erstellen      | Quellen, Nutzungsrechte, Labelregeln und Ausschluss persönlicher Daten sind dokumentiert      |
| ML-03   | P0        | Yannick                      | Vortrainiertes Modell auswählen und anpassen   | Reproduzierbares Training / Fine-Tuning erzeugt ein versioniertes Artefakt                    |
| ML-04   | P0        | Yannick                      | Unabhängig evaluieren                          | Testorte kommen nicht im Training vor; übersehene Gefahren und Fehlfreigaben sind ausgewertet |
| ML-05   | P0        | Yannick                      | Predictor mit echten Gewichten verbinden       | `/ready` meldet bereit; reale Bilder liefern API v1 mit Modellrevision                        |
| INT-01  | P0        | Beide                        | Schwellenwerte und Unsicherheit festlegen      | Modellfehler führen zu menschlicher Prüfung; kein Modell genehmigt einen Cleanup              |
| REV-01  | P0        | Yassir                       | Reviewer-Ablauf abnehmen                       | Freigabe, Rückfrage, Antwort und Ablehnung sind nachvollziehbar und wiederholbar              |
| TEST-01 | P0        | Beide                        | Zwei-Geräte-Test mit getrennten Konten         | Vollständiger Ablauf läuft mit echtem Supabase und privaten Fotos                             |
| GAME-01 | P1        | Yassir                       | Fortschrittssystem visuell abstimmen           | Rang, freiwillige Rangliste und Teilen basieren auf bestätigten Teilnahmen                    |
| APP-01  | P1        | Yassir                       | Eigene Vorschau-Builds erstellen               | Kamera, Standort, Karte und Backend sind auf Android/iOS geprüft                              |
| REL-01  | P1        | Yassir, Review durch Yannick | MVP-Abnahme und Merge nach `main`              | Checks grün, Einschränkungen notiert, keine Secrets oder Modellgewichte im Diff               |

## Bereits vorbereitete Grundlage

- npm-Workspace mit Expo-App, Next.js-API/Reviewer und gemeinsamen Verträgen.
- Lokale Demo mit getrennten Testrollen, API und Python-Service.
- Supabase-Migrationen mit RLS, privaten Bildern, eindeutigen Teilnahmen und transaktionalem Review.
- Tests für Domainregeln, SQL-Rechte und die Modellschnittstelle.
- CI-Vorlage, Umgebungsbeispiele und reproduzierbare Lockfiles.

## Spätere Veröffentlichung auf Vercel

- **Yassir** setzt den [privaten Direktupload](ARCHITEKTUR.md#foto-uploads-auf-vercel) um und richtet nach dem Review die [Vercel-Umgebungen](ENTWICKLUNG.md#vercel) für `apps/web` ein.
- **Yannick** stellt den Modell-Service über HTTPS bereit und prüft die Modellrevision und die Authentifizierung der API.
- **Beide** testen auf `dev` mit getrennten Konten einen vollständigen Ablauf vom Foto bis zur unabhängigen Bestätigung.

## Übergabe

Yannick liefert das Modell, eine unveränderliche Modellrevision, unterstützte Aufgaben, Labels und einen Evaluationsbericht. Yassir integriert den vereinbarten API-Vertrag. Vertragsänderungen werden zuerst in `packages/contracts` und `services/model/app/contracts.py` gemeinsam abgestimmt.

Yassir liefert UI-/API-Änderungen samt Screens und Prüfschritten. Yannick prüft insbesondere die Darstellung von Modellhinweisen und Unsicherheit. Beide prüfen Integrationsänderungen; Yassir übernimmt die Freigabe nach `main`.

Es gibt keine festen Personentage oder Termine, solange Modellumfang, Geräte und Datensatz noch nicht gemeinsam geprüft wurden. Neue Funktionen werden nach dem MVP als eigene Entscheidung aufgenommen. NFC bleibt offen und ist kein bestehender Arbeitsauftrag.
