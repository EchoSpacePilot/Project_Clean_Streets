# Aufgaben und Zuständigkeiten

Ziel: Ein kleiner, prüfbarer MVP. Yassir arbeitet hauptsächlich an Oberfläche und Anwendungsbackend; Jannik verantwortet das eigene Bildmodell.

| ID      | Priorität | Verantwortung               | Aufgabe                                        | Fertig, wenn                                                                                  |
| ------- | --------- | --------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| DEV-01  | P0        | Beide                       | Lokale Umgebung auf beiden Rechnern einrichten | Beide starten App, API und Modell-Service; Lockfiles bleiben gleich                           |
| UI-01   | P0        | Yassir                      | Mobile Screens mit Figma abgleichen            | Karte, Detail, Meldung, Teilnahme, Nachweis und Profil sind auf zwei Geräten bedienbar        |
| API-01  | P0        | Yassir                      | Supabase lokal anbinden                        | Anmeldung, private Uploads und RPCs funktionieren mit echten lokalen Konten                   |
| DB-01   | P0        | Yassir                      | Rechte mit echtem Supabase prüfen              | Gäste sehen keine Evidenz; Beteiligte können auch als Reviewer nicht selbst freigeben         |
| ML-01   | P0        | Jannik                      | Modellaufgaben und Labels festlegen            | Gefahrenscreening und Vorher-/Nachher-Bewertung sind getrennt definiert; „unklar“ ist möglich |
| ML-02   | P0        | Jannik                      | Nutzbaren, gelabelten Datensatz erstellen      | Quellen, Nutzungsrechte, Labelregeln und Ausschluss persönlicher Daten sind dokumentiert      |
| ML-03   | P0        | Jannik                      | Vortrainiertes Modell auswählen und anpassen   | Reproduzierbares Training / Fine-Tuning erzeugt ein versioniertes Artefakt                    |
| ML-04   | P0        | Jannik                      | Unabhängig evaluieren                          | Testorte kommen nicht im Training vor; übersehene Gefahren und Fehlfreigaben sind ausgewertet |
| ML-05   | P0        | Jannik                      | Predictor mit echten Gewichten verbinden       | `/ready` meldet bereit; reale Bilder liefern API v1 mit Modellrevision                        |
| INT-01  | P0        | Beide                       | Schwellenwerte und Unsicherheit festlegen      | Modellfehler führen zu menschlicher Prüfung; kein Modell genehmigt einen Cleanup              |
| REV-01  | P0        | Yassir                      | Reviewer-Ablauf abnehmen                       | Freigabe, Rückfrage, Antwort und Ablehnung sind nachvollziehbar und wiederholbar              |
| TEST-01 | P0        | Beide                       | Zwei-Geräte-Test mit getrennten Konten         | Vollständiger Ablauf läuft mit echtem Supabase und privaten Fotos                             |
| GAME-01 | P1        | Yassir                      | Fortschrittssystem visuell abstimmen           | Rang, freiwillige Rangliste und Teilen basieren auf bestätigten Teilnahmen                    |
| APP-01  | P1        | Yassir                      | Eigene Vorschau-Builds erstellen               | Kamera, Standort, Karte und Backend sind auf Android/iOS geprüft                              |
| REL-01  | P1        | Yassir, Review durch Jannik | MVP-Abnahme und Merge nach `main`              | Checks grün, Einschränkungen notiert, keine Secrets oder Modellgewichte im Diff               |

## Stand auf `dev`

Abgleich mit dem Quellcode, den Migrationen und dem dokumentierten [Prüfstand](VERIFIKATION.md). **Erledigt** bedeutet, dass das Fertig-Kriterium oben belegt ist. **Teilweise** bedeutet, dass Implementierung oder Prüfungen vorliegen und ein Teil der Abnahme noch aussteht.

| ID      | Status    | Nachweis oder nächster Schritt                                                                                                                                                                                |
| ------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DEV-01  | Teilweise | Startskripte, Lockfiles und lokale Demo sind dokumentiert. Der gemeinsame Start auf beiden Rechnern ist nicht belegt.                                                                                         |
| UI-01   | Teilweise | Expo-Screens und Web-Vorschau sind vorhanden. Abgleich mit Figma und Bedienung auf zwei Geräten stehen aus.                                                                                                   |
| API-01  | Teilweise | Auth, private Uploads und RPCs sind implementiert. Der durchgängige Expo-/Next.js-Test mit echten lokalen Konten und Storage steht aus.                                                                       |
| DB-01   | Teilweise | Die SQL-Tests prüfen RLS und den Ausschluss Beteiligter in PGlite. Die Prüfung derselben Rechte im vollständigen Supabase-Stack des Expo-/Next.js-MVP steht aus.                                              |
| ML-01   | Erledigt  | Der Modellvertrag trennt Gefahrenscreening und Vorher-/Nachher-Bewertung, mit eigenen Ergebnislabels und `inconclusive` für beide.                                                                            |
| ML-02   | Teilweise | Der Browser-Prototyp hat einen Aachen-Fotoexport und speichert korrigierte Beispiellabels lokal. Ein gelabelter, versionierter Datensatz mit dokumentierten Nutzungsrechten und Datenschutzprüfung steht aus. |
| ML-03   | Teilweise | Ein optionaler Transformers-Adapter ist vorhanden. Reproduzierbares Training mit einem versionierten Artefakt für den Python-Dienst steht aus.                                                                |
| ML-04   | Offen     | Es fehlt die unabhängige Evaluation mit nach Orten getrennten Testdaten sowie einer Auswertung übersehener Gefahren und Fehlfreigaben.                                                                        |
| ML-05   | Teilweise | API v1 und `/ready` sind implementiert. Echte Gewichte und der Nachweis mit realen Bildern und Modellrevision stehen aus.                                                                                     |
| INT-01  | Teilweise | Modellfehler und unklare Ergebnisse führen zur menschlichen Prüfung. Die Abschlussfreigabe bleibt beim unabhängigen Review. Evaluierte Schwellenwerte stehen aus.                                             |
| REV-01  | Teilweise | Bestätigung, Rückfrage, Antwort und Ablehnung sind implementiert. Demo- und SQL-Tests prüfen unter anderem Bestätigung und Rückfragen. Die Abnahme mit getrennten Supabase-Konten steht aus.                  |
| TEST-01 | Offen     | Der vollständige Ablauf mit zwei realen Geräten, getrennten Konten und privaten Supabase-Fotos ist nicht belegt.                                                                                              |
| GAME-01 | Teilweise | Rang, freiwillige Rangliste und Teilen sind implementiert. Die visuelle Abstimmung steht aus.                                                                                                                 |
| APP-01  | Teilweise | Android-, iOS- und Web-Exports sind dokumentiert. Installierbare Vorschau-Builds und Gerätechecks für Kamera, Standort, Karte und Backend sind nicht belegt.                                                  |
| REL-01  | Offen     | Der geprüfte Entwicklungsstand liegt auf `dev`. Die Produktabnahme und der Merge nach `main` stehen aus.                                                                                                      |

### Eigenständiger Browser-Prototyp

Der [Vite-Pilot](../prototypes/browser/README.md) liegt ebenfalls auf `dev` und hat ein eigenes Supabase-Schema. Dort gibt es getrennte Einstiege für Meldung und Bearbeitung, Admin-Prüfrechte und die Wiederöffnung abgelehnter Stellen. Bildkorrekturen verbessern die Erkennung lokal im jeweiligen Browser. Beim Melden wird der Aufwand als Einzelperson, Gruppe oder Fachstelle eingestuft. Automatisierte Datenbanktests decken unter anderem die Wiederöffnung und die Sperre von Fachstellenfällen für Freiwillige ab. Der [Gerätetest](../prototypes/browser/documentation/acceptance.md) bleibt separat.

Der [Aachen-Export](../prototypes/browser/documentation/development.md#export-recent-aachen-reports-with-photos) und die Kartenbeispiele mit Foto, Beschreibung und ungefährem Standort sind umgesetzt. 100 importierte und vor Veröffentlichung geprüfte Fotofälle sind im Repository nicht belegt.

## Bereits vorbereitete Grundlage

- npm-Workspace mit Expo-App, Next.js-API/Reviewer und gemeinsamen Verträgen.
- Lokale Demo mit getrennten Testrollen, API und Python-Service.
- Supabase-Migrationen mit RLS, privaten Bildern, eindeutigen Teilnahmen und transaktionalem Review.
- Tests für Domainregeln, SQL-Rechte und die Modellschnittstelle.
- CI-Vorlage, Umgebungsbeispiele und reproduzierbare Lockfiles.

## Spätere Veröffentlichung auf Vercel

- **Yassir** setzt den [privaten Direktupload](ARCHITEKTUR.md#foto-uploads-auf-vercel) um und richtet nach dem Review die [Vercel-Umgebungen](ENTWICKLUNG.md#vercel) für `apps/web` ein.
- **Jannik** stellt den Modell-Service über HTTPS bereit und prüft die Modellrevision und die Authentifizierung der API.
- **Beide** testen auf `dev` mit getrennten Konten einen vollständigen Ablauf vom Foto bis zur unabhängigen Bestätigung.

## Übergabe

Jannik liefert das Modell, eine unveränderliche Modellrevision, unterstützte Aufgaben, Labels und einen Evaluationsbericht. Yassir integriert den vereinbarten API-Vertrag. Vertragsänderungen werden zuerst in `packages/contracts` und `services/model/app/contracts.py` gemeinsam abgestimmt.

Yassir liefert UI-/API-Änderungen samt Screens und Prüfschritten. Jannik prüft insbesondere die Darstellung von Modellhinweisen und Unsicherheit. Beide prüfen Integrationsänderungen; Yassir übernimmt die Freigabe nach `main`.

Es gibt keine festen Personentage oder Termine, solange Modellumfang, Geräte und Datensatz noch nicht gemeinsam geprüft wurden. Neue Funktionen werden nach dem MVP als eigene Entscheidung aufgenommen. NFC bleibt offen und ist kein bestehender Arbeitsauftrag.
