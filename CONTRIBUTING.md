# Entwicklungsregeln

## Git und Review

- `dev` ist der gemeinsame Integrationsbranch. Vor einem neuen Feature lokal `git switch dev` und `git pull --ff-only origin dev` ausführen.
- Für jedes Feature einen eigenen Branch vom aktuellen `dev` erstellen, zum Beispiel `git switch -c feature/nahe-meldungen`. Kleine, thematisch klare Commits verwenden, zum Beispiel `feat(mobile): add report form`.
- Vor dem Push die relevanten Checks ausführen. Den Feature-Branch pushen und einen Pull Request mit Ziel `dev` öffnen. Das Ergebnis der Checks im Pull Request festhalten und das Feature nach dem Review in `dev` mergen.
- Wenn sich `dev` während der Arbeit geändert hat, den aktuellen Stand in den Feature-Branch integrieren, Konflikte lösen und die Checks wiederholen. Kein Force-Push.
- `main` erhält Änderungen ausschließlich über einen Pull Request von `dev` nach `main`. Yassir prüft den integrierten Stand und entscheidet über den Merge.
- Größere Änderungen an gemeinsamen Verträgen und Migrationen vorher abstimmen.

## Code und Daten

- TypeScript bleibt strikt. Gemeinsame API-Verträge liegen in `packages/contracts`.
- Mobile Screens gehören in `apps/mobile/src/app`; wiederverwendbare Komponenten außerhalb des Router-Verzeichnisses.
- Datenbankänderungen als neue Migration einchecken. Bereits gemeinsam angewendete Migrationen nicht umschreiben.
- Berechtigungen, eindeutige Teilnahme und Review-Übergänge serverseitig und in Postgres erzwingen.
- Kein Service-/Secret-Key in App-Code, öffentlichen Environment-Variablen oder Logs.
- Nur Beispieldateien `.env.example` einchecken. Keine Trainingsbilder, Benutzerfotos, Datensätze, virtuellen Umgebungen oder Modellgewichte in Git.
- Lockfiles mitprüfen. Modelländerungen mit Datensatz-/Codeversion, Seed, Modellrevision und Testmetriken nachvollziehbar machen.
- Eine lokale Vorschau niemals als produktionsfähige Authentifizierung oder trainiertes Modell darstellen.

## Definition of Done

Eine Aufgabe ist fertig, wenn der konkrete Nutzerablauf funktioniert, Lade-/Fehlerzustände behandelt werden, relevante Rechte und Wiederholungen geprüft sind und `npm run check` erfolgreich ist. Bundle-Änderungen zusätzlich mit dem jeweiligen Build prüfen. Native Funktionen benötigen Tests auf echten Geräten.

Eine Sammlung zählt erst nach unabhängiger Freigabe. Modellresultate sind Hinweise; unklare Resultate bleiben unklar. NFC und neue Spielmechaniken werden erst nach ausdrücklicher Aufnahme in den MVP umgesetzt.
