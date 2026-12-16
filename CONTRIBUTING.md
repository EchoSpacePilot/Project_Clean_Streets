# Entwicklungsregeln

## Git und Review

- Gemeinsamer Arbeitsbranch für das Team und die Projekt-Bots ist der bestehende lokale Branch `dev` mit `origin/dev` als Upstream. Geprüfte Änderungen werden dort committet und direkt nach `origin/dev` gepusht.
- Die Bots bleiben im bestehenden Checkout und erstellen keine zusätzlichen Branches. Pull Requests werden nur auf ausdrücklichen Auftrag und aus einem bestehenden Quellbranch erstellt.
- `main` ist die von Yassir geprüfte Version. Kein automatischer Merge oder Push nach `main`.
- Vor Arbeitsbeginn `git switch dev`, dann `git pull --ff-only origin dev`.
- Kleine, thematisch klare Commits verwenden, zum Beispiel `feat(mobile): add report form` oder `fix(db): prevent duplicate approval`.
- Vor dem Push die eigenen Änderungen prüfen und relevante Checks ausführen.
- Hat die andere Person inzwischen gepusht, zuerst die lokalen Commits mit `git pull --rebase origin dev` integrieren, Konflikte bewusst lösen und erneut prüfen. Kein Force-Push.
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
