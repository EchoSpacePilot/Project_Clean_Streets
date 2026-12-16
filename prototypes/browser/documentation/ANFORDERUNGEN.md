# Project Clean Streets – Website, Admin-Bereich und Server

Dieser Entwurf dokumentiert die ursprünglichen Anforderungen. Den umgesetzten Stand beschreiben [Architektur](architecture.md) und [Abnahmetests](acceptance.md).

> **Status:** Konzeptentwurf zur gemeinsamen Abstimmung im Team. Die beschriebenen Funktionen sind Vorschläge und noch keine abgeschlossenen Produkt- oder Technologieentscheidungen.
>
> **Projektidee:** Eine Web-App, die Menschen motiviert, Müll im öffentlichen Raum zu sammeln. Vermüllte Orte können gemeldet, auf einer Karte gefunden und nach einer Sammelaktion dokumentiert werden. Für nachweislich abgeschlossene Aktionen könnten Punkte vergeben werden.

## 1. Projektziel und Abgrenzung

Problem: Straßenmüll wird häufig wahrgenommen, aber aus der Beobachtung entsteht nicht automatisch eine konkrete Sammelaktion. Es fehlen möglicherweise Orientierung, Koordination und sichtbare Anerkennung für freiwilliges Engagement. Diese Annahmen müssen noch mit potenziellen Nutzerinnen und Nutzern überprüft werden.

How-Might-We-Frage aus der bisherigen Projektarbeit:

> Wie könnten wir Menschen motivieren, weniger Müll auf Straßen zu hinterlassen?

Möglicher Lösungsansatz: Project Clean Streets verbindet das Melden, Finden, Sammeln, Dokumentieren und gegebenenfalls Belohnen von Aktionen in einer Anwendung.

Wichtig: Das Sammeln von bereits herumliegendem Müll und die Vermeidung neuer Verschmutzung sind nicht identisch. Für die spätere Produktbewertung muss geklärt werden, welche Wirkung die Web-App tatsächlich erreichen soll.

### Vorgeschlagene Systembereiche

| Bereich | Zweck | Zugang |
| --- | --- | --- |
| Öffentliche Website / Web-App | Müllstellen entdecken, melden und Sammelaktionen nutzen | Öffentlich; bestimmte Aktionen mit Benutzerkonto |
| Admin-Bereich | Meldungen, Aktionen, Nachweise und Punkte prüfen und verwalten | Ausschließlich berechtigte Administrationskonten |
| Server / Backend (noch festzulegen) | Daten speichern, Rollen prüfen, Geschäftslogik ausführen und Schnittstellen bereitstellen | Kein gewöhnlicher Webseitenbereich; Zugriff über geschützte APIs |

Die drei Bereiche können technisch zusammen oder getrennt betrieben werden. Die konkrete Architektur wird später entschieden.

---

## 2. Öffentliche Website / Web-App

### 2.1 Seiten und Funktionen (Vorschlag)

| Seite / Route (Beispiel) | Zweck | Mögliche Funktionen |
| --- | --- | --- |
| `/` – Startseite | Projekt verständlich erklären | Kurzbeschreibung, Problem, Mitmachen, Einstieg zur Karte |
| `/karte` – Müllkarte | Gemeldete Orte sichtbar machen | Kartenpunkte, Status, Filter, Detailansicht |
| `/melden` – Müll melden | Eine vermüllte Stelle erfassen | Standort, Beschreibung, optionales Foto, Melden-Button |
| `/aktionen` – Sammelaktionen | Offene Aktionen finden | Liste, Suche, Filter nach Gebiet und Status |
| `/aktionen/:id` – Aktionsdetails | Eine Aktion nachvollziehen | Ort, Beschreibung, Teilnahme, Hinweise zur Entsorgung |
| `/aktionen/:id/nachweis` | Erledigte Sammlung einreichen | Foto nach der Aktion, kurze Beschreibung, Absenden |
| `/login` und `/registrieren` | Konto und Anmeldung | Anmeldung; benötigte Kontodaten noch festlegen |
| `/profil` | Eigene Aktivitäten einsehen | Eigene Meldungen, Teilnahmen, Bearbeitungsstände |
| `/punkte` | Engagement nachvollziehen | Punktestand und Verlauf, falls Punktesystem beschlossen wird |
| `/hilfe` | Fragen und Sicherheit | Anleitung, Datenschutz, Melden gefährlicher Abfälle |

Hinweis: Routen sind Platzhalter und keine finalen URL-Entscheidungen. Nicht jede Seite muss im ersten Prototyp umgesetzt werden.

### 2.2 Beispielhafter Nutzerablauf

1. Eine Person entdeckt Müll im öffentlichen Raum und meldet den Ort mit Beschreibung und optionalem Foto.
2. Die Meldung wird auf einer Karte angezeigt (gegebenenfalls erst nach Prüfung).
3. Eine andere Person findet die Stelle und entscheidet sich, dort Müll zu sammeln.
4. Nach der Sammlung wird ein Ergebnis dokumentiert, z. B. mit einem Nachher-Foto.
5. Ein festzulegender Prüfprozess bewertet den Nachweis.
6. Bei bestätigter Aktion können Punkte gutgeschrieben werden, wenn das Team dieses Modell wählt.
7. Die Person sieht den Status ihrer Aktion im Profil.

### 2.3 Anforderungen für ein erstes nutzbares Produkt (MVP-Vorschlag)

- W-01: Öffentliche Startseite mit verständlichem Projektziel.
- W-02: Karte oder Liste mit gemeldeten Müllstellen.
- W-03: Formular für neue Meldungen (mindestens Ort und Beschreibung).
- W-04: Detailansicht einer Meldung mit nachvollziehbarem Status.
- W-05: Möglichkeit, eine Sammlung als erledigt zu melden und einen Nachweis hochzuladen.
- W-06: Einfache Anmeldung für Funktionen, bei denen eine eindeutige Person benötigt wird.
- W-07: Responsives Design für Smartphone und Desktop.
- W-08: Klare Hinweise zu Sicherheit, Datenschutz und korrekter Entsorgung.

Optionale spätere Funktionen: Teamaktionen, Benachrichtigungen, Ranglisten, Abzeichen, Einlösen von Punkten und Anbindung kommunaler Stellen. Diese Punkte sind nicht entschieden.

---

## 3. Geschützter Admin-Bereich

Der Admin-Bereich ist keine öffentlich zugängliche Seite. Ein eigener Link wie `/admin` ist denkbar, reicht für die Sicherheit aber nicht aus: Der Server muss jede geschützte Aktion anhand der Benutzerrolle prüfen.

### 3.1 Mögliche Admin-Seiten

| Seite / Route (Beispiel) | Zweck | Mögliche Funktionen |
| --- | --- | --- |
| `/admin` – Übersicht | Aktuellen Stand sehen | Neue Meldungen, offene Nachweise, auffällige Fälle |
| `/admin/meldungen` | Müllmeldungen bearbeiten | Prüfen, freigeben, ablehnen, zusammenführen, Status ändern |
| `/admin/aktionen` | Sammelaktionen verwalten | Aktionen einsehen, bearbeiten, bei Bedarf schließen |
| `/admin/nachweise` | Eingereichte Ergebnisse kontrollieren | Vorher-/Nachher-Bilder prüfen, Rückfragen, bestätigen/ablehnen |
| `/admin/nutzer` | Nutzerverwaltung | Kontostatus sehen, Missbrauchsmeldungen bearbeiten |
| `/admin/punkte` | Punkteverwaltung | Vergabe überprüfen, Korrekturen begründet dokumentieren |
| `/admin/einstellungen` | Regeln verwalten | Spätere Konfiguration von Kategorien, Punkten und Statuswerten |

### 3.2 Zentrale Admin-Anforderungen

- A-01: Zugriff ausschließlich für autorisierte Admin-Konten.
- A-02: Meldungen können geprüft und moderiert werden.
- A-03: Nachweise können bestätigt oder abgelehnt werden; eine Begründung wird gespeichert.
- A-04: Punkte werden nicht allein durch einen Klick im Browser gutgeschrieben, sondern nach serverseitiger Prüfung.
- A-05: Änderungen an wichtigen Daten werden protokolliert (wer, was, wann).
- A-06: Verdächtige Mehrfacheinreichungen können markiert und geprüft werden.
- A-07: Personenbezogene Daten sind nur für Berechtigte sichtbar, die sie tatsächlich benötigen.
- A-08: Einfache Statusfilter und Suchfunktionen unterstützen die Bearbeitung.

### 3.3 Vorgeschlagene Statusmodelle

- Müllmeldung: `Eingereicht` → `In Prüfung` → `Freigegeben` → `In Bearbeitung` → `Erledigt` (oder `Abgelehnt`).
- Sammelnachweis: `Eingereicht` → `In Prüfung` → `Bestätigt` (oder `Abgelehnt / Rückfrage`).
- Punkte: `Vorgemerkt` → `Gutgeschrieben` (oder `Nicht vergeben / Korrigiert`).

Die exakten Statusnamen und Übergänge müssen im Team festgelegt werden.

---

## 4. Server / Backend – noch nicht entschieden

Der Server ist kein dritter normaler Webseitenbereich. Er stellt die Daten und Funktionen bereit, die die öffentliche Website und der Admin-Bereich benötigen.

### 4.1 Vorgeschlagene Aufgaben des Backends

- Benutzer anmelden, Sitzungen verwalten und Berechtigungen prüfen.
- Meldungen und Sammelaktionen speichern und auslesen.
- Standortdaten für Karte oder Liste bereitstellen.
- Fotos sicher hochladen, speichern und abrufen.
- Nachweise und Moderationsentscheidungen verarbeiten.
- Optional Punkte nach bestätigten Aktionen berechnen und protokollieren.
- Missbrauch begrenzen (z. B. durch Eingabeprüfung und Anfragelimits).
- Protokolle, Fehlermeldungen, Backups und Monitoring bereitstellen.

### 4.2 Technische Komponenten (Vorschläge, keine Auswahl getroffen)

| Komponente | Aufgabe | Entscheidung |
| --- | --- | --- |
| Frontend | Öffentliche Website und Admin-Oberfläche | Framework noch festzulegen |
| Backend / API | Geschäftslogik und Server-Endpunkte | Sprache/Framework noch festzulegen |
| Datenbank | Nutzer, Meldungen, Aktionen, Status, Punkte | Datenbanktyp noch festzulegen |
| Dateispeicher | Fotos und Nachweisbilder | Speicherlösung noch festzulegen |
| Karten-/Geodienst | Orte darstellen und auswählen | Anbieter, Datenschutz und Kosten prüfen |
| Authentifizierung | Anmeldung und Rollenprüfung | Eigene Lösung oder Dienst noch festzulegen |
| Hosting / Deployment | Web-App und Server betreiben | Plattform noch festzulegen |
| CI/CD | Tests und Bereitstellung automatisieren | Später definieren |

### 4.3 Mögliche API-Endpunkte (nur Beispiele)

| Methode | Route | Zweck |
| --- | --- | --- |
| `GET` | `/api/reports` | Meldungen laden (mit geeigneten Filtern) |
| `POST` | `/api/reports` | Neue Müllmeldung erstellen |
| `GET` | `/api/reports/:id` | Details einer Meldung abrufen |
| `POST` | `/api/actions/:id/proofs` | Sammelnachweis einreichen |
| `GET` | `/api/me/actions` | Eigene Aktionen anzeigen |
| `GET` | `/api/me/points` | Eigenen Punktestand anzeigen (optional) |
| `GET` | `/api/admin/reports` | Admin-Übersicht über Meldungen |
| `PATCH` | `/api/admin/reports/:id` | Meldung moderieren / Status ändern |
| `PATCH` | `/api/admin/proofs/:id` | Nachweis bestätigen oder ablehnen |

API-Versionierung, konkrete Payloads und Authentifizierungsverfahren sind noch offen.

### 4.4 Mögliche Datenobjekte (Entwurf)

- Benutzer: ID, Kontostatus, Rolle, Erstellungsdatum.
- Müllmeldung: ID, Ort, Beschreibung, Bildreferenz, Ersteller, Status, Zeitstempel.
- Sammelaktion: ID, zugehörige Meldung, Teilnehmer, Status, Zeitstempel.
- Nachweis: ID, zugehörige Aktion, Bildreferenz, Beschreibung, Prüfstatus, Prüfergebnis.
- Punktebuchung (optional): ID, Nutzer, Aktion, Punkte, Grund, Prüfstatus, Datum.
- Audit-Eintrag: ID, durchführende Person, Aktion, betroffener Datensatz, Zeitstempel.

Datenschutz-Hinweis: Standortdaten von Müllstellen sollten nicht mit persönlichen Bewegungsprofilen verwechselt werden. Öffentliche Karten dürfen keine unnötigen persönlichen Informationen zeigen. Fotos können Personen oder Kennzeichen enthalten und müssen entsprechend behandelt werden.

### 4.5 Mindestanforderungen an Sicherheit und Betrieb

- Rollen- und Rechteprüfung auf dem Server, nicht nur versteckte Admin-Buttons.
- HTTPS, sichere Sitzungen, Eingabeprüfung und begrenzte Uploadgrößen.
- Einschränkung erlaubter Dateitypen und Prüfung hochgeladener Dateien.
- Datenschutzkonzept, Löschfristen und Datensparsamkeit vor dem öffentlichen Betrieb.
- Backups, Fehlerprotokollierung und Wiederherstellung testen.
- Keine sensiblen Passwörter oder API-Schlüssel im GitHub-Repository speichern.

---

## 5. Schnittstellen zwischen den Bereichen

```text
[Besucherin / Nutzer]
        |
        v
[Öffentliche Web-App] -----------+
                                 |
                                 v
                         [Backend / API]
                                 |
                         +-------+-------+
                         |               |
                         v               v
                     [Datenbank]    [Foto-Speicher]
                         ^               ^
                         |               |
                         +-------+-------+
                                 ^
                                 |
[Admin mit Berechtigung] -> [Admin-Oberfläche]
```

Beispiel: Wird eine Sammelaktion eingereicht, speichert der Server den Nachweis. Die Admin-Oberfläche zeigt die offene Prüfung. Nach einer berechtigten Freigabe setzt das Backend den Status und verbucht gegebenenfalls Punkte. Die öffentliche Website zeigt den aktualisierten Status.

---

## 6. Vorschlag für die Aufteilung im Projekt

| Arbeitsbereich | Konkretes Ergebnis |
| --- | --- |
| Konzept & UX | Zielgruppe, User Stories, Seitenübersicht und klickbarer Ablauf |
| Öffentliche Website | Responsives Frontend mit Karte/Liste, Meldung und Aktionsdetails |
| Admin-Oberfläche | Moderationsansichten für Meldungen und Nachweise |
| Backend & Datenmodell | API-Entwurf, Rollenmodell, Datenschema und Nachweislogik |
| Qualität & Integration | Tests, Datenschutz-Check, Deployment-Entwurf und Integration |

Diese Bereiche sind keine verbindliche Aufgaben- oder Personenverteilung. Priorität und Zuständigkeiten werden im Team festgelegt.

---

## 7. Offene Entscheidungen – gemeinsam festlegen

- [ ] Zielgruppe: Wer soll die Anwendung hauptsächlich nutzen (z. B. Studierende, Anwohnende, Gruppen)?
- [ ] MVP: Welche Funktionen sind für den ersten Prototyp wirklich notwendig?
- [ ] Veröffentlichung von Meldungen: Sofort sichtbar oder erst nach Moderation?
- [ ] Prüfung: Wer bestätigt Sammelaktionen? Wie zuverlässig ist ein Foto?
- [ ] Punkte: Gibt es Punkte überhaupt? Wofür können sie verwendet werden? Kein Geldwert zugesagt.
- [ ] Entsorgung: Wohin mit dem gesammelten Müll und wer übernimmt die Verantwortung?
- [ ] Sicherheit: Welche Abfälle dürfen Freiwillige nicht sammeln (z. B. Spritzen, Chemikalien, unbekannte gefährliche Stoffe)?
- [ ] Kooperation: Besteht Interesse bei Stadt Aachen oder Entsorgungsbetrieben? Bisher nicht vereinbart.
- [ ] Frontend und Backend: Welche Technologien passen zu Vorkenntnissen und Projektumfang?
- [ ] Datenbank, Speicherung, Hosting: Welche Lösung ist im Rahmen des Projekts machbar?
- [ ] Rollen: Reichen Nutzer und Admin oder braucht es Moderations- und Partnerrollen?
- [ ] Datenschutz: Welche Daten müssen wirklich gespeichert werden?

## 8. Akzeptanzkriterien für einen ersten Prototyp (Vorschlag)

- Eine Müllstelle lässt sich mit einem Ort und einer Beschreibung erfassen.
- Gespeicherte Meldungen erscheinen nach der vorgesehenen Freigabe in einer Liste oder Karte.
- Ein Nutzer kann einen Sammelnachweis zu einer konkreten Meldung einreichen.
- Nur ein berechtigter Admin kann einen Nachweis bestätigen oder ablehnen.
- Der aktualisierte Status erscheint anschließend in der Web-App.
- Falls Punkte Teil des MVP sind: Eine bestätigte Aktion erzeugt genau eine nachvollziehbare Punktebuchung.
- Alle wesentlichen Abläufe sind auf einem Smartphone benutzbar.
- Der Prototyp gibt keine nicht vorhandene Zusammenarbeit mit der Stadt oder reale Belohnungen vor.

---

## 9. GitHub und Dokumentation

Repository: EchoSpacePilot/Project_Clean_Streets

Empfohlener Speicherort: `documentation/ANFORDERUNGEN.md`

Dokumentstatus: Team-Entwurf. Ergänzungen zu Architektur, konkreten Technologien und API-Verträgen werden erst nach gemeinsamen Entscheidungen vorgenommen.
