# Lokale Entwicklung

## Erste Einrichtung

1. Node.js 24 LTS und npm installieren.
2. `uv` aus der offiziellen Astral-Dokumentation installieren. `uv` verwaltet Python 3.12 und die gesperrten Python-Abhängigkeiten.
3. Repository auschecken und `git switch dev` ausführen.
4. `npm ci`, anschließend `npm run setup` ausführen.
5. `npm run dev` starten. Mit `Ctrl+C` die vom Startskript erzeugten Dienste beenden.

`npm run setup` erzeugt lokale, ignorierte Umgebungsdateien und einen zufälligen Token für die Verbindung API → Modell. Bereits vorhandene Dateien werden nicht überschrieben. Keine `.env.local`-Datei oder Tokens an GitHub senden.

```powershell
npm run doctor
npm run dev
```

Die mobile Web-Vorschau läuft auf Port 8081, Next.js auf 3000 und der Modell-Service auf 8000. Standardmäßig ist die API nur an Loopback gebunden. `npm run dev -- --lan` öffnet die App-API für Geräte im eigenen WLAN. Das Modell bleibt lokal erreichbar.

## Demo-Modus

Die Voreinstellung benötigt keine externen Konten und keinen Docker-Daemon. Die Testidentitäten Yassir, Yannick und unabhängige Prüfung sind ausschließlich eine lokale UI-/API-Vorschau. Beim API-Neustart werden die Beispieldaten zurückgesetzt. Die Daten sind kein Ersatz für Supabase und keine Produktionsauthentifizierung.

Im Profil der mobilen App ein Testkonto auswählen. Den Reviewer separat auf Port 3000 öffnen. So kann der komplette Ablauf mit getrennten Testidentitäten geübt werden. Vorhandene Beispielmeldungen sind offen; neue Meldungen bleiben ohne Modell zunächst in Sicherheitsprüfung und können von der unabhängigen Prüfung freigegeben werden.

## Vollständiger lokaler Supabase-Betrieb

Unter Windows benötigt der Supabase-Stack einen laufenden Docker-kompatiblen Containerdienst. Docker ist auf dem bei der Einrichtung geprüften Rechner nicht installiert; der vollständige lokale Supabase-Integrationstest steht deshalb noch aus. Es werden keine Cloud-Projekte angelegt.

```powershell
npm run db:start
# Nur für die eigene lokale Entwicklungsdatenbank; löscht deren vorhandene Daten:
npm run db:reset
```

Die eingecheckte `supabase/config.jsonc` stammt aus `supabase init`. Migrationen unter `supabase/migrations` werden beim lokalen Aufbau angewendet. `npm run db:reset` ist ausdrücklich lokal und destruktiv für die lokale Testdatenbank.

Aus `npx supabase status` die lokale Project URL und den Publishable Key übernehmen. Secret Key ausschließlich in die serverseitige Web-Konfiguration eintragen. Schlüssel nicht in Konsolenmitschnitte oder Tickets kopieren.

| Datei                    | Einstellungen                                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.env.local`             | `APP_MODE=supabase`, interne Modell-URL und Modell-Service-Token                                                                                      |
| `apps/mobile/.env.local` | `EXPO_PUBLIC_APP_MODE=supabase`, Supabase-URL, Publishable Key und API-URL                                                                            |
| `apps/web/.env.local`    | `NEXT_PUBLIC_APP_MODE=supabase`, öffentliche Auth-Konfiguration sowie serverseitige `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` |

Auf dem Telefon bedeutet `localhost` das Telefon. Für API und lokalen Supabase-Zugriff deshalb die LAN-Adresse des Rechners verwenden; beide Ports müssen erreichbar sein. Anschließend Expo mit `--lan` starten. Keine privaten Tokens mit `EXPO_PUBLIC_` oder `NEXT_PUBLIC_` kennzeichnen.

Konten über den Anmeldebildschirm erstellen. E-Mail-Bestätigung kann im lokalen Mail-Viewer von Supabase geöffnet werden. Für Reviewer ausschließlich in der eigenen lokalen Supabase-SQL-Konsole ausführen:

```sql
insert into private.reviewers(user_id)
values ('UUID-DES-SEPARATEN-REVIEWER-KONTOS')
on conflict do nothing;
```

Die UUID stammt aus der lokalen Auth-Benutzerliste. Reporter und Teilnehmende können ihren eigenen Vorgang auch mit dieser Rolle nicht freigeben. Es gibt keinen öffentlichen Endpoint zur Rollenvergabe.

## Eigene Modellgewichte

Der Standard `MODEL_BACKEND=unconfigured` stellt nur die Integration bereit und erfindet keine Vorhersagen. Yannick bearbeitet `services/model/app/predictor.py` und führt Training sowie Evaluation getrennt vom laufenden App-Backend aus.

```powershell
uv --cache-dir .local/uv-cache sync --project services/model --extra inference
npm run model:dev
```

Im Root-Environment `MODEL_BACKEND=transformers` und entweder `MODEL_PATH` oder `HF_MODEL_ID` plus unveränderliche `HF_MODEL_REVISION` setzen. `HF_TOKEN` bleibt serverseitig. Nach Modellwechsel den Modell-Service neu starten. Daten und Modellgewichte bleiben in den ignorierten Verzeichnissen `services/model/data` und `services/model/model-artifacts`.

## Prüfen und Bauen

```powershell
npm run check
npm run build:web
npm run build:mobile:web
npm run build:all -w @clean-streets/mobile
```

Bei laufender, wegwerfbarer Demo führt `npm run test:smoke` zusätzlich den echten lokalen HTTP-Ablauf aus. Dieser Test erzeugt synthetische Meldungen und verändert die Demo-Zähler. Anschließend den lokalen API-Prozess neu starten, um wieder mit unveränderten Beispielen zu beginnen.

`npm run check` führt Lint-/Formatprüfung, TypeScript-Prüfung, Domain-/SQL-Tests und Python-API-Tests aus. Python-Pakete werden über `uv.lock`, JavaScript-Pakete über `package-lock.json` reproduziert. Für eine normale Neuinstallation `npm ci` verwenden.

Die SQL-Tests prüfen die echten Migrationen in PGlite. Auth- und Storage-Schemas sind für diesen Test nachgebildet. Supabase Auth, tatsächliche Storage-Uploads, native Kamera, Kartenanbieter und Rennen mit getrennten Datenbankverbindungen müssen zusätzlich mit dem vollständigen Stack geprüft werden.

## Abnahme vor dem Feldtest

- Auf Telefon A bei verweigertem Standortzugriff manuell melden.
- Auf Telefon B dieselbe Stelle finden, beitreten und Foto plus Entsorgungsnotiz einreichen.
- Mit einem separaten, unbeteiligten Reviewer-Konto freigeben; beide Telefone danach aktualisieren.
- Als Gast Karte ansehen und privaten Fotozugriff ablehnen lassen.
- Doppelt beitreten, doppelt bestätigen und bei drei Teilnehmenden weiterhin einen sauberen Ort zählen.
- Upload unterbrechen und wiederholen; vor vollständigem Nachweis bleibt die Stelle einreichbar.
- Sicherheitswarnung, unklare KI-Antwort und Modell-Ausfall testen.
- Nach einer Sammlung loser Abfälle weiterhin den Mängelmelder für einen vollen Behälter öffnen können.

## Build und Veröffentlichung

Die Expo-Konfiguration enthält Entwicklungs-, Vorschau- und Produktionsprofile. App-IDs sind vorläufige Projektkennungen und werden vor dem ersten Store-Build mit den Teamkonten abgestimmt. Native Android-Karten können für eigene Builds einen Google-Maps-Key benötigen. iOS-/Android-Signierung und Store-Konten sind nicht eingerichtet.

### Vercel

Für die spätere Veröffentlichung von API und Reviewer ist ein gemeinsames Next.js-Projekt auf Vercel vorgesehen. Die lokale Entwicklung funktioniert ohne Vercel-Konto.

**Erster Start.** Vercel behandelt das [erste Deployment eines neuen Projekts](https://vercel.com/docs/deployments/environments#first-deployment) auch von einem anderen Branch aus als Produktion. Deshalb zuerst den geprüften Stand von `apps/web` durch Yassir nach `main` übernehmen und den ersten Import mit diesem Stand durchführen. Danach dient `dev` für Vorschauen und `main` für Produktion.

| Einstellung                                         | Geplanter Wert                                                                                                                                                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Root Directory](https://vercel.com/docs/monorepos) | `apps/web` mit Zugriff auf `packages/contracts`, `tsconfig.base.json` und das gemeinsame Lockfile im Repository                                                                                           |
| Framework und Build                                 | Next.js, Node.js 24, `npm run build` in `apps/web`. Lokal entspricht das `npm run build:web` im Repository-Root.                                                                                          |
| Preview und Production                              | Jeweils eigene Supabase-Zugangsdaten und Datenbestände. Die Migrationen vor Nutzung der API auf die jeweilige Datenbank anwenden.                                                                         |
| Modus                                               | `APP_MODE=supabase` und `NEXT_PUBLIC_APP_MODE=supabase` für beide Umgebungen. Der Demo-Modus ist lokal.                                                                                                   |
| Supabase                                            | `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` für den Reviewer. `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` und `SUPABASE_SECRET_KEY` auf dem Server.                              |
| Browserzugriff                                      | In `ALLOWED_ORIGINS` die exakten HTTPS-Ursprünge der jeweiligen Reviewer-Oberfläche eintragen, bei mehreren durch Komma getrennt. Für `dev` eine feste Vorschauadresse verwenden.                         |
| Bildmodell                                          | Yannick betreibt FastAPI separat. Auf Vercel nur serverseitig `MODEL_SERVICE_URL` mit der HTTPS-Basisadresse und `MODEL_SERVICE_TOKEN` setzen. Der Hugging-Face-Token bleibt beim Modell-Service.         |
| Expo                                                | Im jeweiligen App-Build `EXPO_PUBLIC_APP_MODE=supabase`, passende öffentliche Supabase-Werte und `EXPO_PUBLIC_API_URL` mit der HTTPS-Basisadresse ohne `/api/v1` oder abschließenden Schrägstrich setzen. |

Vor dem ersten Feldtest den [geplanten Direktupload](ARCHITEKTUR.md#foto-uploads-auf-vercel) mit einem 8-MiB-Foto, einem unterbrochenen Upload und einem fremden Konto prüfen. Bei der Abnahme auch eine Review-Entscheidung über die tatsächliche Vorschauadresse speichern, um die Browserfreigabe zu prüfen.
