# Weinkeller

Persönliche Weinkeller-Verwaltung. Backend: Supabase (Projekt `cdxmdavnspgczenhgjmk`, Tabelle `public.weine`).

## Aktuelle App
- `weinkeller-app2.html`: neue App (Keller, Trinkreife, Getrunken), eine Datei, Login über Supabase Auth.
- Zugriff nur mit Anmeldung. Die Datenbank erlaubt Lesen und Schreiben nur dem Konto des Besitzers (Policy "Nur Besitzer").
- Der Schlüssel in der Datei ist der öffentliche anon-Schlüssel. Der Schutz liegt in der Policy, nicht im Schlüssel.

## Notvorrat
- `notvorrat.html`: Notvorrat-App (Ablauf, Vollständigkeit, Bestand), eine Datei, gleiche Supabase-Anmeldung wie die Weinkeller-App.
- Tabellen `public.notvorrat_artikel` und `public.notvorrat_soll` im selben Supabase-Projekt, Policy "Nur Besitzer".
- `manifest-notvorrat.json`, `icon-notvorrat-*.png`: Installation auf dem Homescreen.

## Entfernt (Dezember 2026)
- `weinkeller-dashboard.html` und `archiv/` (alte Apps ohne Login, funktionierten nicht mehr). Sie sind in der Git-Historie weiter abrufbar.

## Test
- `node tests/app-test.js` prüft die App mit erfundenen Testdaten (Playwright, ohne Netz und ohne echte Datenbank).

## Stand
Siehe `APP2_STAND_20261018.md` im Claude-Projekt "Weine".
