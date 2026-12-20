<p align="center">
  <img src=".github/banner.jpg" alt="PoE TradeDeck" width="100%" />
</p>

<p align="center">
  Ein Toolkit für die <b>Path of Exile 1 &amp; 2</b> Trade-Seite.<br />
  Für Chrome, Brave, Edge, Opera, Vivaldi, Firefox und alle anderen Chromium-Browser.
</p>

<p align="center">
  <a href="../../actions/workflows/ci.yml"><img src="../../actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Manifest-V3-e2b65c" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/PoE-1%20%26%202-8a6a2f" alt="PoE 1 & 2" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/Lizenz-MIT-blue" alt="MIT" /></a>
</p>

---

## Features

| | Funktion | Beschreibung |
|---|---|---|
| ★ | **Gespeicherte Suchen** | Suchen in der Seitenleiste speichern. Als Name wird automatisch der Text aus der Suchleiste vorgeschlagen. In der Seitenleiste fragt **★ Aktuelle Suche speichern** nach dem Ordner oder legt einen neuen an. Mit einem Klick normal oder als **Live-Search** öffnen. |
| 🗂 | **Ordner mit Klassenbildern** | Ordner bekommen das Bild einer Klasse oder Ascendancy aus PoE 1 oder PoE 2. Das Fenster „+ Neuer Ordner“ zeigt zuerst die Klassen, ein Klick blendet deren Ascendancys ein. Ein Klick auf das Bild eines Ordners öffnet ihn zum Bearbeiten und Umbenennen. |
| 🧩 | **PoB-Import** | Einen Path-of-Building-Link (pobb.in, pastebin, poe.ninja) oder Code einfügen. Für jedes ausgerüstete Item wird eine Suche gespeichert, in einem Ordner mit dem Bild der Ascendancy des Builds. Die Liga kommt automatisch vom offenen Trade-Tab oder der zuletzt gespeicherten Suche. Die Suchen sind nach Preis aufsteigend sortiert. Uniques werden nach Name gesucht. Rares nach Basistyp und ihren Mods mit etwa 80 % der Werte, wobei mindestens die Hälfte der Mods passen muss. Jede Suche wird von der Trade-Seite selbst erstellt, deshalb klappt auch „Live“. Die Seite erlaubt nur wenige Suchen pro Minute, ein ganzer Build braucht daher 1–2 Minuten. |
| 🔎 | **Volltextsuche (Fuzzy)** | Setzt in den Suchfeldern der Trade-Seite automatisch ein `~` voran. So findet z. B. „cold fire res“ den Mod „+#% to Fire and Cold Resistances“. Beginnt die Eingabe mit einem Leerzeichen, wird für diese Suche exakt gesucht. Lässt sich in den Einstellungen abschalten. |
| ◆ | **Gesuchte Mods hervorheben** | Mods, die zu den Stat-Filtern deiner Suche passen, leuchten in den Ergebnissen. Jedes Angebot zeigt dazu an, wie viele der gesuchten Mods es hat, z. B. „✓ 2/3“. Eigene Begriffe aus den Einstellungen werden immer in Blau markiert. |
| 💰 | **poe.ninja-Preise** | Jedes Angebot wird in eine vergleichbare Währung umgerechnet (z. B. `≈ 5.8 c` oder ab 1 Divine `≈ 1.5 div`; bei Divine-Angeboten in Chaos), und das **günstigste Angebot** wird markiert. Bei Uniques (inkl. PoE-2-Basis-Varianten, Relics &amp; Tablets) erscheint eine kompakte, gerahmte Marktwert-Box mit Ninja-Preis in Angebots- und Basiswährung sowie farbiger Bewertung: grün ab −10 % unter Marktwert, orange ab +10 % über Marktwert, rot ab +25 % über Marktwert. Ein Klick öffnet das Info-Popover mit allen Währungen (Chaos, Exalted, Divine), Stand und direktem poe.ninja-Link. |
| 🔔 | **Live-Search-Alarme** | Neue Treffer in einer Live-Suche lösen eine Desktop-Benachrichtigung und einen Ton aus und werden hervorgehoben. Ein Klick auf die Benachrichtigung springt zum Tab. |
| 📌 | **Seitenleiste &amp; Skins** | TradeDeck läuft in der Seitenleiste des Browsers (Side-Panel in Chromium, native Sidebar in Firefox) – mit Versionsanzeige im Header und 5 Skins (**Klassisch**, **Minimal**, **PoB-Stil**, **Pixel-RPG**, **Decker**), die live für Seitenleiste **und** Trade-Seiten-Overlays gelten. Auf anderen Seiten öffnet ein Klick auf das Icon TradeDeck als Popup. |
| ⬆ | **Updates &amp; Helfer** | TradeDeck prüft regelmäßig auf neue [Releases](../../releases) (inkl. automatischem Fallback bei GitHub-API-Rate-Limits) und zeigt ein „↑“ am Icon sowie die Neuerungen und den Changelog-Link. Mit dem optionalen Update-Helfer (Windows via PowerShell ohne Python, macOS/Linux via `install.sh`) lassen sich Updates per Klick oder automatisch installieren; offene Trade-Tabs laden danach automatisch neu. |
| 💾 | **Backup &amp; Reset** | Alle Daten lassen sich als JSON exportieren und wieder importieren. In den Einstellungen lässt sich die App bei Bedarf komplett auf die Standardwerte zurücksetzen. |

Unterstützt `pathofexile.com/trade` (PoE 1) und `pathofexile2.com/trade` (PoE 2), inklusive Subdomains wie `de.pathofexile.com`. Die alte PoE-2-Adresse `pathofexile.com/trade2` wird weiterhin erkannt.

## Installation

### Aus einem Release (empfohlen)

#### Chrome / Brave / Edge / Opera / Vivaldi
1. Die neueste `poe-tradedeck-x.y.z.zip` unter [Releases](../../releases) herunterladen und entpacken.
2. `chrome://extensions` öffnen. In Brave heißt die Seite `brave://extensions`, in Edge `edge://extensions`.
3. Oben rechts den **Entwicklermodus** aktivieren.
4. Auf **Entpackte Erweiterung laden** klicken und den entpackten Ordner auswählen.

#### Firefox
Jedes Release enthält zusätzlich eine fertige **`poe-tradedeck-x.y.z-firefox.xpi`** (Manifest V3 mit Firefox-Sidebar und Popup):
- **Temporär in normalem Firefox:** `about:debugging#/runtime/this-firefox` öffnen → **Temporäres Add-on laden** → die `.xpi`-Datei auswählen.
- **Dauerhaft in Firefox Developer Edition / Nightly / LibreWolf / Zen:** in `about:config` `xpinstall.signatures.required` auf `false` setzen und die `.xpi`-Datei per Drag & Drop in Firefox ziehen. *(Für dauerhafte Installation im normalen Release-Firefox müsste die `.xpi` einmalig kostenlos über Mozilla AMO signiert werden.)*

### Aus dem Quellcode

```bash
git clone https://github.com/Trashbitgameboy/PoE-TradeDeck.git
```

Danach wie oben **Entpackte Erweiterung laden** wählen und den Ordner `src/` angeben.
Nach Code-Änderungen reicht ein Klick auf ↻ bei der Erweiterung und ein Neuladen der Trade-Seite.

### Automatische Updates (Update-Helfer)

Eine entpackt geladene Erweiterung kann sich nicht selbst aktualisieren. Dafür gibt es einen kleinen Helfer in `tools/updater/`. Admin-Rechte sind nicht nötig:
- **Windows:** läuft direkt über das eingebaute PowerShell (`tools\updater\install.ps1`) – **kein Python nötig**.
- **macOS / Linux:** wird über `tools/updater/install.sh` sauber in `~/Library/Application Support/PoE-TradeDeck/` bzw. `~/.local/share/poe-tradedeck/` eingerichtet.

1. In TradeDeck unter **⚙ → Updates** den angezeigten Befehl kopieren. Er enthält die ID deiner Installation.
2. Im Terminal bzw. PowerShell im TradeDeck-Ordner ausführen:
   - Windows: `powershell -ExecutionPolicy Bypass -File tools\updater\install.ps1 -Id abcd…`
   - macOS / Linux: `sh tools/updater/install.sh --id abcd…`
3. In den Einstellungen auf **↻ Verbindung prüfen** klicken – dort steht dann „Update-Helfer verbunden ✓“. Ein neues Release installierst du mit **⬇ Jetzt installieren**, oder du setzt das Häkchen **Updates automatisch installieren**. Offene Trade-Tabs laden nach dem Update automatisch neu.

Bei einem Git-Klon führt der Helfer `git pull --ff-only` aus, sonst lädt er die Release-ZIP von GitHub und entpackt sie über den Ordner. Hat der Klon eigene Änderungen, bricht er ab. Entfernen: `sh tools/updater/install.sh --uninstall` bzw. unter Windows `powershell -ExecutionPolicy Bypass -File tools\updater\install.ps1 -Uninstall`.

## Entwicklung

Du brauchst nur [Node.js](https://nodejs.org/) ab Version 18. Es gibt keine weiteren Abhängigkeiten und kein `npm install`.

```bash
npm run check   # prüft das Manifest und die Syntax aller JS-Dateien
npm run build   # erzeugt dist/poe-tradedeck-<version>.zip (Chromium) und -firefox.xpi (Firefox)
npm run demo    # baut eine klickbare Demo nach dist/demo/
```

Die Demo lässt den echten Code aus `src/` auf einer nachgebauten Trade-Seite laufen. Die `chrome.*`-APIs werden dabei von `scripts/demo/stub.js` simuliert. Ansehen kannst du sie mit `npx serve dist/demo`.

### Projektstruktur

```
src/
├── manifest.json
├── background/
│   ├── service-worker.js          # Desktop-Benachrichtigungen, Side-Panel, Updates, Auto-Reload
│   └── ninja.js                   # poe.ninja-Preise & Unique-Snapshots (gecacht)
├── content/
│   ├── content.js                 # Live-Alarme, Marktwert-Boxen, Mod-Highlighting, Fuzzy-Suche
│   └── content.css                # Overlays inkl. Skin-Styles für die Trade-Seite
├── lib/
│   ├── storage.js                 # gemeinsame Datenschicht (chrome.storage.local, Backup, Reset)
│   ├── pricing.js                 # Währungsumrechnung & poe.ninja-Abweichung
│   ├── pob.js                     # Path-of-Building-Import & Trade-API-Suchlinks
│   ├── ascendancy.js              # Klassen/Ascendancys und ihre Bilder (poe.ninja)
│   ├── skins.js                   # Skin-Registry
│   ├── update.js                  # Prüfung auf neue GitHub-Releases (mit Rate-Limit-Fallback)
│   └── trade-site.js              # alle Selektoren (PoE 1 & PoE 2) und URL-Parsing
├── popup/                         # Seitenleiste (popup.*) und Ordner-Fenster (folder.*)
└── icons/
tools/updater/                     # Update-Helfer für Windows (PowerShell) & macOS/Linux (sh/Python)
scripts/                           # Build (Chromium-ZIP + Firefox-XPI), Demo und Checks
.github/workflows/                 # CI und automatische Releases
```

### Skins

In den Einstellungen gibt es eine Skin-Auswahl. Verfügbar sind **Klassisch** (angelehnt an die PoE-2-Trade-Seite), **Minimal**, **PoB-Stil** (angelehnt an Path of Building), **Pixel-RPG** und **Decker** (Cyberdeck-Terminal mit Neon und Matrix-Raster), weitere Skins sind schon eingetragen und als „bald“ markiert. Jeder Skin wirkt live sowohl in der Seitenleiste als auch auf den Trade-Seiten-Overlays. Einen neuen Skin fügst du so hinzu:

1. In `src/popup/popup.css` einen Block `body[data-skin="<id>"] { … }` ergänzen, der die CSS-Variablen überschreibt.
2. Optional in `src/content/content.css` passende Regeln unter `[data-td-skin="<id>"]` für die Trade-Seiten-Overlays ergänzen.
3. In `src/lib/skins.js` beim passenden Eintrag `available: true` setzen.

> **Wenn GGG die Trade-Seite ändert:** Die Selektoren stehen gesammelt in `src/lib/trade-site.js`. Meist muss nur diese Datei angepasst werden.

### Releases

Releases entstehen **automatisch**. Bei jedem Push auf `main` prüft GitHub Actions die Version in `src/manifest.json`. Gibt es dafür noch kein Release, baut der Workflow die Chromium-ZIP und das Firefox-Add-on (`.xpi`), setzt den Tag `vX.Y.Z` und veröffentlicht das Release. Die Release-Notes übernimmt er aus dem passenden Abschnitt im `CHANGELOG.md`.

Für ein neues Release:

1. Die Version in `src/manifest.json` **und** in `package.json` erhöhen.
2. In `CHANGELOG.md` die Einträge unter „Unreleased“ unter eine neue Überschrift `## [X.Y.Z] – Datum` verschieben.
3. Committen und auf `main` pushen. Den Rest erledigt der Workflow.

## Datenschutz

TradeDeck speichert deine Daten wie Suchen und Einstellungen ausschließlich lokal in deinem Browser (`chrome.storage.local`).
Auf der Trade-Seite liest die Erweiterung nur, was ohnehin angezeigt wird. Sie stellt keine zusätzlichen Anfragen an die Trade-API und belastet daher keine Rate-Limits.

Externe Anfragen gibt es nur in diesen Fällen. Erstens beim **PoB-Import**: Dann lädt die Erweiterung den eingefügten Link (pobb.in, pastebin oder poe.ninja). Enthält der Build Rares, holt sie außerdem einmal die öffentliche Mod-Liste der Trade-Seite (`/api/trade/data/stats`) und speichert sie für 24 Stunden zwischen. Für jedes gewählte Item schickt sie die Suche an die Such-API der Trade-Seite (`/api/trade/search`), so wie der „Search“-Knopf der Seite. Zweitens bei den Preisen: Dafür fragt sie die [öffentliche Economy-API von poe.ninja](https://poe.ninja/docs/api) ab. Dabei werden nur Spiel und Liga übertragen. Die Antworten werden zwischengespeichert: bei PoE 1 für 15 Minuten, bei PoE 2 für eine Stunde. Das entspricht dem Aktualisierungstakt von poe.ninja. Die Preisfunktion lässt sich in den Einstellungen abschalten.
Drittens für die **Ordnerbilder**: Die Bilder der Klassen und Ascendancys werden von `assets.poe.ninja` geladen. Viertens bei der **Update-Prüfung**: Etwa alle 6 Stunden fragt TradeDeck bei GitHub (`api.github.com`, mit Fallback auf `github.com/…/releases/latest`) nach dem neuesten Release. Das lässt sich in den Einstellungen abschalten.

## Rechtliches

PoE TradeDeck ist ein Fan-Projekt und steht in keiner Verbindung zu Grinding Gear Games.
„Path of Exile“ ist eine Marke von Grinding Gear Games.

Lizenz: [MIT](LICENSE)
