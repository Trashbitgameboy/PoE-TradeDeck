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

| Vorschau | Funktion &amp; Beschreibung |
|---|---|
| <img src=".github/previews/searches.svg" alt="Gespeicherte Suchen und Ordner" width="260" /> | ★ **Gespeicherte Suchen, Ordner &amp; Slot-Icons**<br />Suchen in der Seitenleiste speichern (mit 25 Equipment-Slot-Symbolen und farbigem PoE-1-/PoE-2-Rand), in einklappbaren Ordnern mit Klassen-/Ascendancy-Bildern organisieren, per **Drag &amp; Drop** sortieren/verschieben, umbenennen und mit einem Klick öffnen oder als **Hintergrund-Live-Suche (`● Live`)** starten &amp; wieder beenden. |
| <img src=".github/previews/pob.svg" alt="PoB-Import" width="260" /> | 🧩 **PoB-Import**<br />Einen Path-of-Building-Link (`pobb.in`, `pastebin`, `poe.ninja`) oder Code einfügen. Für jedes ausgerüstete Item wird eine echte Trade-Suche (inkl. „Live“) im passenden Ascendancy-Ordner erstellt – Uniques nach Name, Rares nach Basistyp und ~80 % der Mods. |
| <img src=".github/previews/pob.svg" alt="Upgrade-Suche" width="260" /> | ⬆ **Upgrade-Suche (Weighted Sum)**<br />Gewichtete Suchen, etwa aus PoB („Trade for these items“), werden erkannt und mit **⬆ Upgrade** markiert. Jedes Angebot zeigt seinen Score (Σ Wert × Gewicht, Aufschlüsselung im Tooltip) und den Abstand zu deinem Item aus dem PoB-Import; das beste Upgrade ist grün markiert. In der Seitenleiste wählst du das Vergleichs-Item und erstellst die Suche mit einem Mindestwert („mindestens +10 % besser“) neu. Im Tracker steht der Score an jedem Live-Treffer. |
| <img src=".github/previews/pob.svg" alt="Build am Ordner" width="260" /> | ⚔ **Build am Ordner: DPS & EHP vergleichen**<br />An einen Ordner einen Build hängen (pobb.in, pastebin, poe.ninja/pob oder PoB-Code; Maxroll und poe.ninja-Charaktere über deren PoB-Export). Ist der Ordner **aktiv**, zeigt die Trade-Seite an jedem Angebot **🛡 EHP ▲/▼ %** und **⚔ DPS ▲/▼** gegenüber deinem Item im selben Slot. Ohne PoB-Gewichte ist das eine Schätzung (EHP aus Leben/ES/Resistenzen, DPS als Tendenz). Mit PoB-„Trade for these items“-Suchen rechnet TradeDeck genau mit den PoB-Gewichten gegen dein Item. |
| <img src=".github/previews/pob.svg" alt="Upgrade-Helfer" width="260" /> | 🛒 **Upgrade-Helfer**<br />Warnung, wenn ein Tausch dein **Res-Cap** kostet, Markierung für das **beste Upgrade je Preis**, **Live-Alarm nur bei Upgrades** und eine **Einkaufsliste** je Build mit Budget und Haken. |
| <img src=".github/previews/searches.svg" alt="Ordner teilen und Preisverlauf" width="260" /> | ⇪ **Ordner teilen &amp; Preisverlauf**<br />Ordner samt Build als Code weitergeben. Gespeicherte Suchen zeigen das günstigste gesehene Angebot im Verlauf. |
| <img src=".github/previews/fuzzy.svg" alt="Volltextsuche (Fuzzy)" width="260" /> | 🔎 **Volltextsuche (Fuzzy)**<br />Setzt im Feld „+ Add Stat Filter“ der Trade-Seite automatisch ein `~` voran (nur dort) – so findet z. B. „cold fire res“ den Mod „+#% to Fire and Cold Resistances“. Ein Leerzeichen am Anfang sucht exakt; in den Einstellungen abschaltbar. |
| <img src=".github/previews/mods.svg" alt="Gesuchte Mods hervorheben" width="260" /> | ◆ **Gesuchte Mods hervorheben &amp; 1-Klick-Filter (`+`/`−`)**<br />Mods, die zu deinen Stat-Filtern passen, leuchten golden in den Ergebnissen; jedes Angebot zeigt den Trefferzähler (z. B. „✓ 2/2 gesuchte Mods“). Die 1-Klick-Buttons **`+`**/**`−`** neben jeder Mod-Zeile sind vorübergehend deaktiviert. Eigene Highlight-Begriffe lassen sich in den Einstellungen per **Volltextsuche mit echten Stat-Vorschlägen** als Chips auswählen und leuchten blau. |
| <img src=".github/previews/ninja.svg" alt="poe.ninja-Preise und Marktwert" width="260" /> | 💰 **poe.ninja-Preise &amp; Marktwert-Box**<br />Rechnet jedes Angebot in eine vergleichbare Währung um (`≈ 5.84 c` / `≈ 1.5 div`) und markiert das **günstigste Angebot**. Bei Uniques (inkl. PoE-2-Basis-Varianten, Relics &amp; Tablets) erscheint eine kompakte, gerahmte Marktwert-Box mit Ninja-Preis und farbiger Abweichung (grün ab −10 %, orange ab +10 %, rot ab +25 %). Klick öffnet alle Währungen (c · ex · div) &amp; poe.ninja-Link. |
| <img src=".github/previews/live.svg" alt="Live-Search-Alarme" width="260" /> | 🔔 **Live, Tracker &amp; Skin-Sounds**<br />Eigener **Live**-Reiter zeigt alle aktuell laufenden Hintergrund-Live-Suchen (bis 50 parallel, einzeln oder alle auf einmal beendbar). Der **Tracker**-Reiter protokolliert alle eingehenden Treffer in Echtzeit inkl. kompakter **poe.ninja-Preisbilanz**, direktem **Hideout**-Button („Travel to Hideout“, auf Wunsch mit automatischer Bestätigung der „In demand“-Rückfrage), 1-Klick-Tab-Sprung und wählbaren Skin-Sounds. Oben angepinnt wird wahlweise das Angebot mit dem besten **Preis-Leistungs-Verhältnis**, den **besten Stat-Werten** oder das **günstigste**. |
| <img src=".github/previews/skins.svg" alt="Seitenleiste und Skins" width="260" /> | 📌 **Einfahrbare Seitenleiste &amp; 5 Skins**<br />Läuft als einfahrbares Side-Panel in Chromium bzw. native Sidebar in Firefox (mit schwebendem Logo-Tab am Rand und Versionsanzeige im Header). 5 Skins (**Klassisch**, **Minimal**, **PoB-Stil**, **Pixel-RPG**, **Decker**) wirken live in der Seitenleiste **und** auf den Trade-Seiten-Overlays. |
| <img src=".github/previews/updates.svg" alt="Updates, Backup und Reset" width="260" /> | ⬆ **Updates, Backup &amp; Reset**<br />Automatische Prüfung auf neue [Releases](../../releases) (mit Rate-Limit-Fallback &amp; Changelog-Link). Mit dem Update-Helfer (Windows via PowerShell ohne Python, macOS/Linux via `install.sh`) per Klick oder automatisch aktualisierbar inkl. Auto-Reload offener Trade-Tabs. JSON-Backup/Import und „App zurücksetzen“ inklusive. |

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
│   ├── upgrade.js                 # Upgrade-Suche: Gewichte (Weighted Sum) lesen & Score berechnen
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
3. In `src/lib/sounds.js` einen passenden Live-Alarm-Sound (`skin-<id>`) für den neuen Skin ergänzen.
4. In `src/lib/skins.js` beim passenden Eintrag `available: true` setzen.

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
