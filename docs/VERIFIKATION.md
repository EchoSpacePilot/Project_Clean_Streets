# Prüfstand der Entwicklungsgrundlage

Geprüft am 16. Dezember 2026 unter Windows mit Node.js 24 und Python 3.12. Dieser Stand ist eine lokale MVP-Grundlage; die Produktabnahme folgt mit echten Konten, Geräten und Modellgewichten.

| Prüfung                                      | Ergebnis                                                                                                                                                   |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                              | Erfolgreich: ESLint, Format, TypeScript, 9 Vitest-Tests, Ruff und 3 Python-API-Tests                                                                       |
| `npm run build:web`                          | Next.js-Produktionsbuild erfolgreich                                                                                                                       |
| `npm run build:all -w @clean-streets/mobile` | Android-, iOS- und Web-Bundles erfolgreich exportiert                                                                                                      |
| `npm run test:smoke`                         | Lokaler HTTP-Ablauf mit synthetischen Bildern erfolgreich                                                                                                  |
| `npm audit --omit=dev`                       | Keine gemeldeten Schwachstellen in Produktionsabhängigkeiten zum Prüfzeitpunkt                                                                             |
| Browserprüfung                               | Karten-/Listenansicht, manuelle Standortwahl, nahe Meldungen, Rollenwechsel und Reviewer-Ausschluss geprüft; kein horizontaler Überlauf bei 390 CSS-Pixeln |

Der HTTP-Test prüft privaten Bildzugriff, fehlendes Modell, Sicherheitsfreigabe, doppelte Teilnahme, fehlenden Upload, Einreichung und doppelte unabhängige Bestätigung. Dabei entsteht genau eine bestätigte Sammlung. SQL-Tests prüfen die echten Migrationen einschließlich Rollen, RLS, Nachfragen und veralteter Modellresultate bei ersetzten Bildern. Ein Modellhinweis kann den Status nicht auf „bestätigt“ setzen.

## Noch ausstehend

- Vollständiges Supabase mit Auth, tatsächlichem Storage und getrennten Datenbankverbindungen: Docker ist auf diesem Rechner nicht installiert. PGlite bildet die Supabase-Hilfsschemas nach und serialisiert Abfragen; echte gleichzeitige Transaktionen sind damit nicht abgenommen.
- Zwei reale Smartphones, Kamera, Standortverweigerung, WLAN-Verbindung und private Fotos mit getrennten Supabase-Konten.
- Yannicks Datensatz, Training, Modellgewichte, Evaluation und Festlegung der Schwellenwerte. Der Standarddienst liefert ausdrücklich „unklar“; `/ready` antwortet ohne Modell mit 503.
- Signierte Android-/iOS-App, Store-Konten und Hosting. Ein Bundle-Export ist kein installierbares App-Paket.

Der Expo-Web-Export meldet Warnungen zu Leaflet-CSS-Bilddateien. Die aktuelle Karte verwendet Kreismarker und keine betroffenen Standardmarker oder Ebenenauswahl. Der Python-Testclient meldet eine Deprecation-Warnung zu `httpx`; alle Tests laufen erfolgreich.

Die lokale Demo speichert Daten nur im API-Prozess. Nach dem Smoke-Test den Entwicklungsprozess neu starten, damit synthetische Testmeldungen und deren Zähler verschwinden.
