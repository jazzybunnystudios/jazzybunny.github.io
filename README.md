# JazzyBunny Studios – Webseite

Statische Seite auf GitHub Pages mit eigenem Website-Builder unter `/admin`.

## So funktioniert's
- **Seiten** liegen in `content/pages/<name>.json`. Jede Seite ist eine Liste von Bausteinen
  (Bühne, Überschrift, Text, Bild, Bild+Text, Galerie, Karten, Spalten, Knöpfe, Kennzahlen,
  Zitat, FAQ, Video, Kontakt, Einbetten, Auftrags-Warteschlange, Abstand).
- Aufruf: `jazzybunny-studios.com/?p=<name>` oder kurz `jazzybunny-studios.com/<name>`.
  Die Startseite ist `start` (in den Einstellungen änderbar).
- **Einstellungen** (`content/settings.json`): Name, Logo, Akzentfarbe, Menü, Fußzeile,
  Ankündigungsleiste, Sperrseite.
- `content/queue.json` schreibt die Auftrags-Software automatisch – anzeigen mit dem
  Baustein „Auftrags-Warteschlange“.

## Dateien
- `assets/blocks.js` – macht aus Bausteinen HTML (Webseite + Admin-Vorschau)
- `assets/site.js` – lädt Einstellungen und Seite
- `assets/style.css` – Design (Schrift Gotham, dunkles Theme)
- `admin/config.yml` – Felder des Builders (nach Änderung `?v=` in `admin/index.html` hochzählen)
- `oauth/` – Cloudflare Worker für den GitHub-Login im Admin

## Lokal testen
    npx serve . -l 4173
    npx decap-server        # zweites Fenster, dann http://localhost:4173/admin/
