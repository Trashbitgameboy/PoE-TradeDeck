# Changelog

Alle nennenswerten Änderungen an diesem Projekt. Format nach [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionierung nach [SemVer](https://semver.org/lang/de/).

## [Unreleased]

## [0.9.1] – 2026-12-25

### Geändert
- **Volltextsuche nur noch in „+ Add Stat Filter“:** Die Item-Suche und alle anderen Felder bekommen kein `~` mehr vorangestellt

## [0.9.0] – 2026-12-22

### Hinzugefügt
- **Alarm nur bei Upgrades** (⚙ → Live-Alarme): Benachrichtigung und Ton nur, wenn ein Live-Treffer mindestens X % besser ist als dein Item (aktiver Build oder gewichtete Suche). Ohne PoB-Gewichte zählt auch eine DPS-Tendenz nach oben. Alle anderen Treffer stehen still im Tracker
- **Warnung „Res-Cap verloren“:** Fällt eine Resistenz durch den Tausch unter dein Cap, steht das direkt am Angebot
- **Bestes Upgrade je Preis:** Das Angebot mit der größten Verbesserung pro Preis ist markiert
- **Einkaufsliste je Build** (🛒 am Ordner): Budget je Slot, „gekauft“ abhaken, Summen je Währung
- **Ordner teilen** (⇪ am Ordner, ⇩ Ordner zum Importieren): Suchen und Build als Code. Beim Import werden nur Links zur offiziellen Trade-Seite übernommen
- **Preisverlauf je gespeicherter Suche:** das günstigste gesehene Angebot pro Tag (30 Tage), nur aus Seiten, die du ohnehin offen hast. Braucht die poe.ninja-Preise

### Geändert
- **EHP-Schätzung** bezieht jetzt Armour, Evasion und Energy Shield der Items mit ein. Bereits verknüpfte Builds dafür einmal **neu laden**

## [0.8.0] – 2026-12-22

### Hinzugefügt
- **Build am Ordner (DPS & EHP vergleichen):** Im Ordner-Fenster lässt sich ein Build verknüpfen, als pobb.in-, pastebin- oder poe.ninja/pob-Link oder als PoB-Code. Bei Maxroll und poe.ninja-Charakterseiten nimmt man den „Path of Building“-Export. TradeDeck liest die von PoB berechneten Werte (DPS, EHP, Leben, ES, Resistenzen) und die getragenen Items. Ohne eigenes Ordnerbild übernimmt der Ordner das Bild der Ascendancy
  - In der Seitenleiste zeigt der Ordner **⚔ DPS · 🛡 EHP** und einen Schalter **Aktiv**. Das Öffnen einer Suche aus dem Ordner aktiviert den Build ebenfalls
  - Auf der Trade-Seite bekommt jedes Angebot **🛡 EHP ▲/▼ in %** und **⚔ DPS ▲/▼** gegenüber deinem Item im selben Slot. Bei zwei Ringen vergleicht TradeDeck mit dem schwächeren. Der Tooltip zeigt die Aufschlüsselung (Leben, ES, Resistenzen inkl. Overcap) und das geschätzte EHP danach. Eine Leiste über den Ergebnissen zeigt den aktiven Build
  - **Schätzung vs. genau:** Ohne Gewichte ist EHP eine Schätzung aus Leben, ES und Resistenzen, DPS nur eine Tendenz aus Angriffs- und Zauber-Mods. Bei PoB-Suchen mit Gewichten („Trade for these items“) nutzt TradeDeck die genauen PoB-Gewichte und vergleicht automatisch mit dem Item deines Builds

## [0.7.4] – 2026-12-22

### Geändert
- **Live-Tracker:** Der Hinweis „Noch keine Live-Treffer“ bzw. die Trefferzahl steht jetzt in voller Breite über den Knöpfen, statt links daneben gequetscht zu werden

## [0.7.3] – 2026-12-22

### Geändert
- **Live-Tracker `✈ Sofort-TP` ist jetzt ein echter An/Aus-Schalter:** Der Knopf zeigt einen Schiebeschalter und „An“/„Aus“. Solange er an ist, heißt der Tracker-Knopf „✈ Hideout“ und **teleportiert immer**, auch wenn die Trade-Seite wegen „Item is in demand“ nachfragt. Klicks direkt auf der Trade-Seite fragen weiter wie gewohnt nach
- Die Rückfrage wird jetzt 10 statt 6 Sekunden lang automatisch bestätigt. Neu erkannt wird auch der Fall, dass die Seite nur einen Hinweis einblendet und denselben Reise-Button noch einmal braucht. Am Angebot wird „Travel to Hideout“ jetzt vor „Direct Whisper“ gewählt

## [0.7.2] – 2026-12-20

### Behoben
- **Upgrade-Suche beim Speichern sofort erkannt:** Speicherte man eine gewichtete Suche direkt nach dem Öffnen, konnte das Content-Script noch die vorige Suche melden – die Suche bekam dann keinen ⬆-Tag. Es wartet jetzt auf die gerade geöffnete Suche
- Der Tag **⬆ Upgrade** steht in der Unterzeile der gespeicherten Suche und wird bei langen Namen nicht mehr abgeschnitten

### Hinzugefügt
- **Live-Tracker: `✈ Sofort-TP` (In-Demand-Teleport immer bestätigen):** Bei Items mit „Item is in demand“ fragt die Trade-Seite vor dem Teleport noch einmal nach. Mit dem neuen Knopf `✈ Sofort-TP` oben im Tracker neben `🔊 Ton` (eingeschaltet im Look des jeweiligen Skins hervorgehoben) bestätigt TradeDeck diese Rückfrage automatisch, wenn du im Tracker auf **Hideout** klickst – egal ob sie als Browser-Dialog, als Fenster der Seite oder als zweiter Klick auf denselben Button kommt. Die Bestätigung gilt nur für wenige Sekunden nach dem Klick im Tracker; Klicks direkt auf der Trade-Seite fragen weiter wie gewohnt nach. Standardmäßig aus. Den Browser-Dialog beantwortet ein kleines Skript im Seitenkontext (`content/page-confirm.js`, nur Chromium); in Firefox greifen die beiden anderen Wege

## [0.7.1] – 2026-12-20

### Behoben
- **Upgrade-Suche: Vergleich erscheint sofort:** Nach der Wahl des Vergleichs-Items in der Seitenleiste zeigte die Trade-Seite die Prozentwerte („+43 % vs. dein Item“) erst beim nächsten neuen Angebot. Die Badges werden jetzt sofort aktualisiert, auch in Hintergrund-Tabs von Live-Suchen
- **Upgrade-Panel:** Unter dem Vergleichs-Item stand ein überflüssiges „null“; das Vergleichs-Item heißt jetzt nach seinem Namen („Ring 2: Doom Loop“) statt nach dem Basistyp
- **Demo:** kennt die Upgrade-Suche (Stat-Texte für Gewichte, Antworten des Content-Scripts, die etwas später kommen)

## [0.7.0] – 2026-12-20

### Hinzugefügt
- **Upgrade-Suche (Weighted Sum):** TradeDeck erkennt Suchen mit einer „Weighted Sum“-Gruppe, z. B. aus Path of Building („Trade for these items“, Gewichte nach DPS/Defensive des Builds), und markiert sie in der Seitenleiste mit **⬆ Upgrade**
  - Auf der Trade-Seite zeigt jedes Angebot seinen **Score** (Σ Wert × Gewicht, Aufschlüsselung im Tooltip) und den Abstand zu deinem Item; das beste Upgrade ist grün markiert, eine Leiste über den Ergebnissen fasst alles zusammen
  - Der **⬆**-Knopf an der gespeicherten Suche zeigt die Gewichte und lässt das **Vergleichs-Item** aus dem letzten PoB-Import wählen (passender Slot wird vorausgewählt) oder einen Score von Hand eintragen
  - **„Suche mit Mindestwert neu erstellen“**: legt die Suche mit „mindestens X % besser als dein Item“ als Mindestwert neu an, sortiert nach Score
  - **Live-Tracker:** Jeder Treffer zeigt den Score und den Abstand zu deinem Item; „Beste Werte“ pinnt den höchsten Score, „Preis-Leistung“ das meiste Upgrade pro Preis
  - Bereits gespeicherte gewichtete Suchen bekommen ihre Gewichte, sobald sie einmal geöffnet sind und die Seitenleiste offen ist

### Geändert
- **Trade-Seite reagiert schneller:** TradeDeck liest Mod-Zeilen und Preis jedes Angebots nur noch einmal (und erst wieder, wenn sich genau dieses Angebot ändert), ignoriert die eigenen Badges beim Beobachten der Seite und fasst schnelle Änderungsschübe zu einem Durchlauf zusammen. Vorher rechnete jede kleine Änderung, auch die eigenen Badges, alle Angebote komplett neu

## [0.6.40] – 2026-12-20

### Behoben
- **Schwert-Icon bei mehr Suchen:** Gespeicherte Suchen für Schwerter bekommen jetzt auch bei zusammengesetzten Namen („Shortsword“, „Broadsword“, „Onehandedsword“, „Einhandschwert“) und Basistypen wie Sabre, Falchion, Scimitar, Cutlass, Estoc oder Gladius das Schwert-Icon; ein reines „One/Two Handed“ ohne Waffenart bekommt das allgemeine Waffen-Icon

## [0.6.39] – 2026-12-20

### Behoben
- **Live-Tracker erfasst die Stat-Werte jetzt auch in der Live-Suche (PoE 2):** Auf der `/live`-Seite fand TradeDeck die gesuchten Stat-Filter nicht, daher blieben die Werte leer und „Beste Werte“ / „Preis-Leistung“ fielen immer auf das günstigste Item zurück. TradeDeck liest die gesuchten Stats jetzt direkt aus der Such-URL (dort ist die ganze Suche gepackt enthalten) und ordnet die Mod-Zeilen exakt über die Stat-Kennung zu – unabhängig vom Filterbereich. Auch die Gold-Markierung der gesuchten Mods nutzt das

## [0.6.38] – 2026-12-20

### Behoben
- **Stat-Werte im Live-Tracker kommen jetzt an:** Die Trade-Seite zeichnet die Mod-Zeilen eines Live-Treffers teils erst kurz nach dem Treffer selbst – die Werte wurden deshalb leer (`null`) gespeichert. TradeDeck liest sie jetzt bis zu 5 Sekunden lang nach und reicht sie zum gespeicherten Treffer nach; der Pin („Beste Werte“ / „Preis-Leistung“) rechnet dann mit den echten Werten. Findet TradeDeck gar keine Werte, steht in der Konsole der Trade-Seite `[TradeDeck] Live-Treffer ohne Stat-Werte` mit den erkannten Filtern und Mod-Zeilen
- **„Kopieren“ des Update-Helfer-Befehls klappt zuverlässig:** Im eingedockten Modus durfte das TradeDeck-iframe nicht in die Zwischenablage schreiben, der Klick verpuffte still. Das iframe hat jetzt die Berechtigung, zusätzlich gibt es einen Ersatzweg; klappt beides nicht, wird der Befehl markiert und der Button sagt „Bitte markieren + Strg+C“

## [0.6.37] – 2026-12-20

### Behoben
- **Tracker-Pin-Buttons überlappen nicht mehr:** Die Texte von `Preis-Leistung` / `Beste Werte` / `Günstigstes` liefen ineinander – jetzt kompakter; in den breiten Skin-Schriften (PoB, Pixel, Decker) stehen Kurzformen `P/L` / `Werte` / `Preis` (voller Name im Tooltip)
- **Stat-Werte auch bei eingeklappten Filtern:** Die gesuchten Stat-Filter werden pro Suche gemerkt, solange der Filterbereich sichtbar ist – blendet man die Filter aus („Hide Filters“), erfassen Live-Treffer und das Mod-Highlighting trotzdem weiter die gesuchten Werte

## [0.6.36] – 2026-12-20

### Hinzugefügt
- **Live-Tracker: Bessere Werte sichtbar:** Die gesuchten Stat-Werte stehen jetzt als Chips an jedem Treffer; der jeweils **beste Wert einer Suche** ist grün mit `▲` markiert, beim Drüberfahren zeigt jeder andere Wert, wie viel Prozent vom besten Wert er erreicht

## [0.6.35] – 2026-12-20

### Hinzugefügt
- **Live-Tracker: Pin-Modus wählbar:** Oben im Tracker legen drei Buttons fest, welches Angebot angepinnt wird – **`💰 Preis-Leistung`** (beste gesuchte Stat-Werte im Verhältnis zum Preis), **`★ Beste Werte`** (höchste Werte der gesuchten Stats, bei Gleichstand das günstigere) oder **`◆ Günstigstes`** (wie bisher). Dafür liest jeder Live-Treffer die Werte der aktiven Stat-Filter aus dem Item aus (Pseudo-/Total-Filter summieren alle passenden Zeilen) und zeigt sie unter dem Angebot an; verglichen wird jeweils innerhalb derselben Suche. Das angepinnte Angebot bleibt wie gehabt stehen, bis ein besseres es ersetzt

## [0.6.34] – 2026-12-20

### Geändert
- **Buttons neu angeordnet:** „Jetzt prüfen“ sitzt unter **⚙ → Updates** jetzt direkt rechts neben „Automatisch nach Updates suchen“, „↻ Neu laden“ steht unten neben „App zurücksetzen“

### Behoben
- **Ein-/Ausklapp-Griffe auf einer Höhe:** Der Logo-Griff auf der Trade-Seite und der `❯`-Griff der Seitenleiste sind jetzt in allen Skins exakt gleich hoch und auf einer Linie – im **Classic**-Skin rutschte der `❯`-Griff zudem durch den Blur-Hintergrund deutlich nach unten

## [0.6.33] – 2026-12-20

### Geändert
- **1-Klick-Mod-Filter (`+`/`−`) vorübergehend deaktiviert:** Die Buttons neben den Mod-Zeilen werden vorerst nicht mehr angezeigt

### Entfernt
- **Ergebnis-Sortierung:** Die Sortier-Leiste über den Trade-Ergebnissen (`Standard` / `★ Bester Marktwert (%)` / `◆ Günstigster Preis`) und die Einstellung „Ergebnisse sortieren“ sind entfernt – die Ergebnisse stehen wieder in der Reihenfolge der Trade-Seite. Der Hinweis „⚡ Nur Instant Buyout“ bleibt

### Behoben
- **Prefix-/Suffix-Farben bei hervorgehobenen Mods:** Die Tier-Labels (z. B. `P8`, `S3`) behalten bei goldenen ◆-Treffern jetzt ihre eigene Prefix-/Suffix-Farbe statt ebenfalls gold zu werden

## [0.6.32] – 2026-12-20

### Hinzugefügt
- **PoB-Import abbrechen:** Neuer **Abbrechen**-Button neben „Suchen speichern“ – verwirft den geladenen Build ohne zu speichern, leert die Eingabe und schließt die PoB-Box

### Geändert
- **Live-Tracker: Angepinntes günstigstes Angebot bleibt erhalten:** Das mit `📌 Günstigstes Angebot` fixierte Angebot wird nicht mehr durch die automatische Löschzeit oder das 50-Treffer-Limit entfernt – es verschwindet nur, wenn ein günstigeres Angebot es ersetzt (oder der Tracker manuell geleert wird)

## [0.6.31] – 2026-12-20

### Hinzugefügt / Geändert
- **Live-Tracker: Günstigstes Angebot oben angepinnt:** Das günstigste aktive Angebot im Tracker wird automatisch mit `📌 Günstigstes Angebot` ganz oben fixiert und erst durch ein noch günstigeres Angebot abgelöst
- **Tracker-Löschzeit in Sekunden:** Unter **⚙ → Live-Alarme** lässt sich die automatische Löschzeit jetzt frei in **Sekunden** eingeben (`0` = nie, z. B. `15`, `30`, `60` Sek.) mit 2-Sekunden-Aktualisierung

## [0.6.30] – 2026-12-20

### Hinzugefügt / Behoben
- **Tracker-Sounds (inkl. Hintergrund-Live-Suchen):** Jeder neue Live-Tracker-Treffer spielt den gewählten Sound (Synth & geheime MP3s) jetzt zentral über ein Chrome-Offscreen-Audio-Dokument ab – funktioniert zuverlässig ohne Autoplay-Blockade auch bei Hintergrund-Tabs, eingeklapptem Overlay oder im Spiel (mit Fallback für Firefox), plus neuer **`🔊 Ton` / `🔇 Stumm`**-Schnellschalter direkt im Tracker-Tab

## [0.6.29] – 2026-12-20

### Hinzugefügt
- **Nur Instant Buyout anzeigen (erzwingen):** Neue Einstellung unter **⚙ → Trade-Seite** – stellt das Status-Dropdown auf der Trade-Seite automatisch auf **Instant Buyout** um (inkl. einmaliger Neusuche bei geladenen Ergebnissen) und blendet verbliebene In-Person-/Direct-Whisper-Angebote (samt Live-Alarmen) konsequent aus

## [0.6.28] – 2026-12-20

### Behoben
- **1-Klick-Mod-Filter (`+` / `−`):** `addStatFilter()` zielt jetzt exakt auf das `+ Add Stat Filter`-Feld in **Stat Filters** (statt `Item Category`), öffnet eingeklappte Filter („Show Filters“) automatisch, wählt Vue-Multiselect-Optionen zuverlässig per `mousedown` + Polling aus, `removeStatFilter()` findet den `×`-Button auch auf PoE 2, und die Buttons erscheinen beim Hover über das Angebot deutlich sichtbar (20×18 px) mit `✓`-Feedback

## [0.6.27] – 2026-12-20

### Hinzugefügt
- **Sortierung nach bestem Marktwert (%) & günstigstem Echtpreis:** Neue Sortierleiste direkt über den Trade-Ergebnissen (für alle 5 Skins gestaltet) sowie unter **⚙ → Trade-Seite** – sortiert Angebote Vue-sicher per CSS `order` nach größtem Rabatt unter dem poe.ninja-Marktwert (`★ Bester Marktwert (%)`) oder nach günstigstem umgerechnetem Preis über alle Währungen (`◆ Günstigster Preis`)

## [0.6.26] – 2026-12-20

### Behoben
- **PoE-2-Mod-Highlighting (`pathofexile2.com/trade`):** Erweiterte PoE-2-BEM-Selektoren plus klassenunabhängiger struktureller Fallback in `getModLines()`, Entfernung von Tier-Tags (`P5`/`S2`/`S3`) in `getModText()` und zuverlässige Goldfärbung innerer `<span>`-Elemente bei `.td-mod-hit`

### Geändert
- **Schwebendes Overlay für Rechts & Links (ohne Verschieben der Webseite):** TradeDeck fährt auf Trade-Tabs jetzt sowohl **Rechts** als auch **Links** als sanft gleitendes In-Page-Overlay über die Seite (inkl. echter 72-%-Live-Transparenz im klassischen Skin, sofortigem Seitenwechsel ohne Neuladen und Toggle über Logo-Button oder Toolbar-Icon); die Position „Unten“ wurde aus den Einstellungen entfernt, **Losgelöstes Fenster** bleibt erhalten

## [0.6.25] – 2026-12-20

### Entfernt
- **Zählerbox „✓ X/Y gesuchte Mods“ (`.td-mod-count`):** Auf Trade-Ergebniszeilen entfernt (das goldene Hervorheben der passenden Mod-Zeilen bleibt unverändert aktiv)

## [0.6.24] – 2026-12-20

### Behoben
- **Mod-Highlighting aller Stat-Filter:** Alle aktiven Filter aus **Stat Filters** werden jetzt zuverlässig auf passenden Item-Mods hervorgehoben (inkl. Mod-Typ-Badges ohne Leerzeichen wie `explicit+...`, Roll-Ranges `(80–99)` & Tier-Spalten `.lc.l`/`.lc.r`, nicht-numerische Stats wie `Cannot be Frozen`/`Blood Magic`, Klammer-Zusätze wie `(Local)`/`(Desecrated)`, Pseudo-/Total-Stats wie `total Elemental Resistance`, sowie Ignorieren deaktivierter Filter)

## [0.6.23] – 2026-12-20

### Entfernt
- **Eigene Highlight-Begriffe (Volltextsuche mit Stat-Vorschlägen):** Vorerst aus den Einstellungen (**⚙ → Trade-Seite**) und dem Mod-Highlighting entfernt (das Hervorheben gesuchter Stat-Filter bleibt unverändert aktiv)

## [0.6.22] – 2026-12-20

### Behoben / Hinzugefügt
- **Seitenleiste wirklich nach Links & Unten verschieben:** Da Chrome das native SidePanel nicht per Erweiterung nach links oder unten bewegen kann, dockt TradeDeck bei Auswahl von **Links** oder **Unten** jetzt als echtes In-Page-Dock direkt am linken bzw. unteren Rand der Trade-Seite an (inkl. sofortigem Umschalten aus den Einstellungen, Ein-/Ausklappen über den Logo-Button und echter Live-Transparenz im klassischen Skin)

## [0.6.21] – 2026-12-20

### Behoben
- **Geheime Live-Sounds (MP3-Wiedergabe):** MP3-Clips werden jetzt primär über die Web Audio API (`fetch` + `AudioContext.decodeAudioData` mit Cache) statt nur über `new Audio()` abgespielt (mit automatischem `Audio`-Fallback), Hintergrund-Live-Tabs leiten blockierte Sounds an die offene Seitenleiste weiter und echte Wiedergabefehler werden im Einstellungen-Tab angezeigt statt stumm verschluckt zu werden

## [0.6.20] – 2026-12-20

### Geändert
- **Klassischer Skin mit Trade-Site-Transparenz (72 %):** Der klassische Skin übernimmt jetzt den Live-Hintergrund der PoE-1-/PoE-2-Trade-Webseite (mit atmosphärischem Wraeclast-Fallback) hinter demselben halbtransparenten dunklen Schleier (`rgba(0, 0, 0, 0.72)`) wie auf `pathofexile.com/trade` – sowohl in der Seitenleiste als auch auf den eingeblendeten Trade-Page-Badges (`✓ Mods`, `◆ Günstigstes Angebot`, `poe.ninja`-Box & Logo-Tab)

## [0.6.19] – 2026-12-20

### Hinzugefügt
- **Seitenleiste per Logo-Button ein- und ausklappen:** Ein Klick auf das TradeDeck-Logo am Bildschirmrand (`#td-dock-toggle`) klappt eine bereits ausgefahrene Seitenleiste (oder das losgelöste Fenster) jetzt auch wieder ein

## [0.6.18] – 2026-12-20

### Behoben
- **Windows-Updater (`tradedeck_updater.ps1` v1.2 & `popup.js`):** Fehler `(res.log || []).forEach is not a function` beim 1-Klick-Update behoben – PowerShell serialisiert einzeilige Log-Ausgaben jetzt garantiert als JSON-Array, und `popup.js` verarbeitet sowohl Arrays als auch einzelne Strings sicher

## [0.6.17] – 2026-12-20

### Behoben
- **Ausklapp-Button (`#td-dock-toggle`):** Seitenleiste klappt beim Klick auf das TradeDeck-Logo am Bildschirmrand wieder zuverlässig aus (`chrome.sidePanel.open()` / `browser.sidebarAction.open()` wird jetzt synchron innerhalb der User-Gesture statt erst nach asynchronem Storage-Read aufgerufen, inkl. automatischem Fallback auf das losgelöste Fenster)

## [0.6.16] – 2026-12-20

### Hinzugefügt
- **Hintergrund-Live-Suchen (`● Live`):** Klick auf `Live` startet die Live-Suche lautlos in einem Hintergrund-Tab; erneuter Klick beendet sie sauber (Hard-Limit: maximal 50 parallele Live-Suchen mit deutlichem Warnhinweis)
- **Eigener Reiter `Live`:** Zeigt alle aktuell laufenden Hintergrund-Live-Suchen (`X / 50 aktiv`) mit `Tab`-Sprung, einzelnem `■ Stop` und `Alle beenden`
- **Reiter `Tracker` (umbenannt von `Live`):** Zeigt zu jedem eingehenden Treffer jetzt direkt den **`Hideout`**-Button („Travel to Hideout“ / Direct Whisper) sowie eine kompakte, farbig bewertete **poe.ninja-Preisbilanz** (z. B. `poe.ninja 5 c · −21 %`)
- **Gesetzte Preisfilter bei Suchen:** Buyout-Preisfilter aus dem Trade-Formular (z. B. `≤ 50 c`, `1–5 div`) werden beim Speichern automatisch übernommen und in *Suchen* & *Live* als Badge angezeigt
- **Auto-Ablauf für Tracker-Einträge:** Unter **⚙ → Live-Alarme** einstellbar, nach wie vielen Minuten alte Tracker-Treffer automatisch verschwinden (Nie / 2 / 5 / 10 / 15 / 30 / 60 Min.)

## [0.6.15] – 2026-12-20

### Hinzugefügt
- **1-Klick-Mod-Filter (`+` / `−`):** Beim Drüberfahren über jede Mod-Zeile auf der Trade-Seite erscheinen grüne `+`- und rote `−`-Buttons (für alle 5 Skins gestaltet), um Mods direkt zu den Stat-Filtern hinzuzufügen oder zu entfernen
- **Seitenleisten-Position & eigenes Fenster:** Unter **⚙ → Aussehen** lässt sich die Seitenleiste jetzt auf **Rechts**, **Links**, **Unten** (mit mehrspaltigem Grid) oder **Losgelöstes Fenster** (`↗ Als eigenes Fenster lösen`) umstellen – inklusive angepasster Einklapp-Buttons, Logo-Tabs und Skin-Styles
- **Eigene Highlight-Begriffe mit Volltextsuche & Stat-Vorschlägen:** Statt einer einfachen Textbox schlägt die Suche echte Stats aus der offiziellen PoE-1-/PoE-2-Stat-Liste vor und verwaltet sie als entfernbare Chips (blaues Mod-Highlighting)

## [0.6.14] – 2026-12-20

### Hinzugefügt
- Neuer Reiter **Live** (Live-Tracker) zwischen *Suchen* und *⚙* mit Zähler-Badge, Echtzeit-Protokoll der letzten 50 Live-Search-Treffer (inkl. Slot-Icon, PoE-1-/PoE-2-Rand, Preis, Seller, Zeitstempel, 1-Klick-Sprung zum Tab und „Leeren“-Button)
- Eigene Vektor-Icons für alle PoE-1- & PoE-2-Waffen- und Offhand-Typen (Bogen, Armbrust, Schwert, Axt, Streitkolben/Hammer/Szepter, Dolch, Klaue, Speer, Flegel, Stab/Kampfstab, Zauberstab, Köcher, Fokus, Schild) – insgesamt 25 Equipment-Slot-Icons

## [0.6.13] – 2026-12-20

### Hinzugefügt
- Einfahrbare Seitenleiste mit neuem TradeDeck-Logo als schwebender Rand-Tab am rechten Bildschirmrand (für alle 5 Skins gestaltet) und Einklapp-Button (`❯`) auf derselben Höhe (`50 %`) am linken Rand der Seitenleiste
- Ordner lassen sich direkt einklappen (`▾`/`▸`), per `✎`-Button bearbeiten und per Drag & Drop (`⬍`) neu sortieren
- Gespeicherte Suchen lassen sich per `✎`-Button umbenennen und per Drag & Drop (`⬍`) innerhalb eines Ordners oder direkt in einen anderen Ordner verschieben
- Eigene Vektor-Symbole für Equipment-Slots (Bogen, Waffe, Schild/Offhand, Helm, Rüstung, Handschuhe, Stiefel, Amulett, Ring, Gürtel, Flask, Charm, Juwel) bei gespeicherten Suchen

### Geändert
- Spiel-Kennzeichnung (`PoE 1` / `PoE 2`) bei gespeicherten Suchen kompakt über farbigen linken Rahmen (Gold = PoE 1, Blau = PoE 2; Decker: Acid/Neon) statt breitem Tag-Badge

## [0.6.12] – 2026-12-20

### Hinzugefügt
- Wählbare Live-Search-Sounds passend zu allen 5 aktiven Skins (*Klassisch · Orb-Glocke*, *Minimal · Sanfter Ping*, *PoB-Stil · Doppel-Klick*, *Pixel-RPG · 8-Bit Fanfare*, *Decker · Cyberdeck-Ping*) inkl. **▶ Test**-Button in **⚙ → Live-Alarme**
- Vermerk in Code und `README.md`, für kommende Skins ebenfalls passende Live-Alarm-Sounds zu erstellen

## [0.6.11] – 2026-12-20

### Geändert
- Preisumrechnung wird ab `1` immer auf ganze Zahlen gerundet (z. B. `6 c` statt `5.95 c`) und direkt als kompakte Pill mit offiziellem Währungs-Icon neben dem Asking/Exact Price angezeigt (für alle 5 Skins gestaltet); die kleine doppelte Zeile darunter entfällt
- Einstellungen-Tab (⚙) in 5 übersichtliche Karten gegliedert (*Aussehen*, *Trade-Seite*, *Live-Alarme*, *Updates* einklappbar, *Daten & Sicherung*) mit eigenen Styles für alle 5 Skins

### Hinzugefügt
- 8 Demo-Vorschaubilder (`.github/previews/*.svg`) direkt in der Feature-Tabelle der `README.md`

## [0.6.10] – 2026-12-20

### Behoben
- PoE-2-Trade-Seite (`pathofexile2.com/trade`): Neue BEM-Selektoren `.item-popup__header-line` für Item-Namen und Basistyp ergänzt – damit werden poe.ninja-Unique-Preise und Marktwert-Hinweise auf PoE-2-Angeboten jetzt zuverlässig angezeigt

### Hinzugefügt
- poe.ninja-Unique-Kategorien `UniqueSanctumRelics` und `UniqueTablets` für PoE 2 ergänzt

## [0.6.9] – 2026-12-20

### Hinzugefügt
- Automatischer Firefox-Build (`poe-tradedeck-<version>-firefox.xpi`, Manifest V3 mit `sidebar_action` und `background.scripts`) in `scripts/build.mjs` und GitHub Actions – jedes Release enthält ab jetzt sowohl die Chromium-ZIP als auch das Firefox-Add-on

## [0.6.8] – 2026-12-20

### Hinzugefügt
- macOS/Linux-Installer `tools/updater/install.sh` (`sh tools/updater/install.sh --id …`): installiert den Update-Helfer nach `~/Library/Application Support/PoE-TradeDeck/` bzw. `~/.local/share/poe-tradedeck/` mit festem `python3`-Pfad und ohne Quarantäne-Flag (behebt „Native host has exited.“ auf macOS)
- Versionsnummer (`v0.6.8`) direkt im Header neben „TradeDeck“ (für alle 5 Skins gestaltet)
- Button „App zurücksetzen“ in den Einstellungen, der alle Suchen, Ordner, Einstellungen und Caches auf die Standardwerte zurücksetzt

## [0.6.7] – 2026-12-20

### Hinzugefügt
- Windows-Update-Helfer auf PowerShell-Basis (`tools/updater/install.ps1` und `tools/updater/tradedeck_updater.ps1`) – funktioniert unter Windows komplett ohne Python-Installation
- GitHub-Rate-Limit-Fallback in `update.js`: Bei HTTP 403/429 von `api.github.com` wird automatisch der Redirect von `github.com/.../releases/latest` genutzt
- Offene Trade-Tabs werden nach einem Erweiterungs-Update automatisch neu geladen, damit das neue Content-Script sofort aktiv ist
- Button „↻ Verbindung prüfen“ direkt in den Update-Einstellungen sowie Link zum vollständigen Changelog in den Release-Notes

### Behoben
- Python-Update-Helfer (`tradedeck_updater.py` v1.1) setzt einen eigenen User-Agent und erhält Ausführungsrechte (`+x`) beim Entpacken neuer Versionen unter macOS/Linux

## [0.6.6] – 2026-12-20

### Hinzugefügt
- Marktwert-Hinweis direkt am Angebot in einem kompakten zweizeiligen Kasten mit farbigem Rahmen (grün ab −10 % unter Marktwert, orange ab +10 % über Marktwert, rot ab +25 % über Marktwert) und poe.ninja-Preis in Angebots- und Basiswährung
- poe.ninja-Info-Popover zeigt den Marktpreis jetzt in allen verfügbaren Währungen (Chaos, Exalted, Divine) und verlinkt direkt auf `poe.ninja/<game>/economy`
- Alle 5 aktiven Skins (Klassisch, Minimal, PoB-Stil, Pixel-RPG, Decker) gelten jetzt live auch für die Overlays auf der Trade-Seite (Ninja-Box, Popover, „◆ Günstigstes Angebot“ und Mod-Zähler)

## [0.6.5] – 2026-12-20

### Behoben
- poe.ninja-Preise in PoE 2: Werte unter 1 Divine werden jetzt sinnvoll in Chaos umgerechnet (z. B. `≈ 5.8 c` statt `≈ 0.26 div`) statt blind in `div`
- Unique-Preisabgleich über `.itemName:not(.typeLine)` und `Name + BaseType`, damit Uniques mit mehreren Basis-Varianten (z. B. *Blood Price* auf *Fierce Greathelm* vs. *Runemastered Fierce Greathelm*) zuverlässig erkannt und unterschieden werden
- Schlägt das Laden der poe.ninja-Unique-Listen fehl, wird kein leerer Unique-Cache mehr eine Stunde lang festgehalten (erneuter Versuch nach 2 Minuten)

### Entfernt
- Seller-Blacklist (`✕`-Button auf der Trade-Seite und „Geblockte Spieler“ in den Einstellungen), da die Trade-Seite Spieler bereits direkt über „Ignore Player“ blockieren kann

## [0.6.4] – 2026-12-20

### Behoben
- PoB-Import: Die Stat-Filter der Items kommen wieder auf der Trade-Seite an. TradeDeck lässt sich jede Suche von der Trade-Seite erstellen und speichert deren normalen Suchlink statt eines „?q=“-Links. Dadurch geht bei PoB-Suchen jetzt auch „Live“
- Die Trade-Seite erlaubt nur wenige Suchen pro Minute: Der Import wartet dann und zeigt den Fortschritt. Antwortet die Seite nicht, wird die Suche wie bisher gespeichert und die Meldung nennt die Anzahl
- Bereits importierte PoB-Suchen behalten ihren alten Link: Build einfach neu importieren

## [0.6.3] – 2026-12-20

### Hinzugefügt
- Lassen sich die poe.ninja-Preise nicht laden, steht der Grund beim ersten Angebot. TradeDeck versucht es jede Minute erneut statt gar nicht mehr
- Update-Helfer: Unter ⚙ steht, was der Browser meldet, wenn der Helfer eingerichtet ist, aber nicht antwortet

### Geändert
- Update-Helfer unter Windows: Der angezeigte Befehl beginnt mit `py` statt `python3`, mit Hinweis auf Python 3. Die Ausgabe der Einrichtung bricht in Konsolen ohne UTF-8 nicht mehr ab

### Behoben
- Der Hinweis „◆ Günstigstes Angebot“ verschiebt das Angebot nicht mehr: Er sitzt als Schild auf der oberen Kante, die Zeile bleibt in einer Linie mit den übrigen
- Update-Helfer unter macOS: Die Einrichtung entfernt die Quarantäne-Markierung aus dem Download, die den Start durch den Browser verhindern konnte

## [0.6.2] – 2026-12-20

### Behoben
- Der Update-Helfer fehlte in der Release-ZIP. Er liegt jetzt darin unter `tools/updater/`, und `install.py` findet den Erweiterungsordner bei ZIP-Installation und Git-Klon von selbst

## [0.6.1] – 2026-12-20

### Behoben
- poe.ninja-Umrechnung bei Preisen wie „Asking Price: 11925× Chaos Orb“ mit „Fee“ und „Item is in demand“ im selben Block: Zeilenumbrüche, Tausendertrennzeichen (11,925 / 12 345 / 1.234,5) und Währungen, die nur als Symbol dastehen, werden jetzt erkannt

### Geändert
- Steht ein Preis schon in der Basiswährung, zeigt TradeDeck darunter den Wert in Divine, z. B. „≈ 15.3 div“

### Entfernt
- Der schwebende Button „★ Suche speichern“ unten rechts auf der Trade-Seite und sein kleines Speichern-Fenster. Gespeichert wird über „★ Aktuelle Suche speichern“ in der Seitenleiste

## [0.6.0] – 2026-12-20

### Hinzugefügt
- Update-Helfer (`tools/updater/`): installiert neue Releases mit einem Klick auf „⬇ Jetzt installieren“ oder ganz automatisch. Bei einem Git-Klon per `git pull`, sonst durch Entpacken der Release-ZIP. Danach lädt sich TradeDeck selbst neu. Einrichtung einmalig mit dem Befehl aus den Einstellungen, ohne Admin-Rechte

### Geändert
- Der Skin „Klassisch“ ist jetzt der PoE-2-Trade-Seite nachempfunden: schwarzer Hintergrund, Felder in Schiefergrau, Filterzeilen mit brauner Kante, schieferblaue Trennlinien, goldener Titel und unterstrichener aktiver Reiter

## [0.5.0] – 2026-12-20

### Hinzugefügt
- Ordner mit Bildern: „+ Neuer Ordner“ öffnet ein eigenes Fenster mit Name und Bild. Zuerst stehen die Basisklassen zur Wahl, ein Klick blendet darüber ihre Ascendancys ein (PoE 1 und PoE 2, Bilder von poe.ninja). Der Name folgt der Auswahl, bis man selbst einen eintippt. Ein Klick auf das Bild eines Ordners öffnet ihn zum Bearbeiten und Umbenennen, die Suchen ziehen mit
- Leere Ordner bleiben stehen und lassen sich löschen
- „★ Aktuelle Suche speichern“ in der Seitenleiste fragt nach dem Ordner: vorhandene Ordner mit Bild oder „+ Neuer Ordner“, in den die Suche dann direkt gespeichert wird
- PoB-Import: Der Ordner bekommt das Bild der Ascendancy des Builds, ohne Ascendancy das der Basisklasse
- Neuer Skin „Decker“: Cyberdeck-Terminal mit Neon in Cyan und Magenta, Matrix-Raster, Scanlines, abgeschrägten Ecken und blinkendem Cursor

### Geändert
- Der Reiter „Blacklist“ entfällt. Die geblockten Spieler stehen aufklappbar in den Einstellungen
- Der Filter „Alle Spiele / PoE 1 / PoE 2“ bei den Suchen entfällt
- PoB-Import ohne Liga-Feld: Die Liga kommt vom offenen Trade-Tab, sonst von der zuletzt gespeicherten Suche, sonst „Standard“
- „PoB importieren“ steht als Button neben „+ Neuer Ordner“
- Die Seitenleiste erscheint nur noch auf Tabs mit der Trade-Seite. Auf anderen Seiten wird sie ausgeblendet, dort öffnet ein Klick aufs Icon TradeDeck als Popup

### Behoben
- Die Reiterleiste der Seitenleiste lag beim Scrollen falsch, wenn sich die Höhe der Kopfzeile nach dem Start änderte (Schriften, Seiten-Badge)

## [0.4.0] – 2026-12-20

### Hinzugefügt
- Update-Hinweis: TradeDeck prüft beim Browserstart und alle 6 Stunden, ob es auf GitHub ein neueres Release gibt. Dann zeigt das Icon ein „↑“, und die Seitenleiste zeigt die neue Version mit Release-Notes, einem Download-Link zum ZIP und einer Anleitung (ZIP über den alten Ordner entpacken oder `git pull`)
- Button „Neu laden“: lädt die Erweiterung nach dem Austausch der Dateien neu, ohne Umweg über `chrome://extensions`. Suchen und Einstellungen bleiben erhalten
- Einstellung „Automatisch nach Updates suchen“ mit „Jetzt prüfen“ und Anzeige der installierten Version

## [0.3.0] – 2026-12-20

### Hinzugefügt
- TradeDeck läuft jetzt in der Seitenleiste des Browsers statt im Popup. Ein Klick aufs Icon öffnet sie. Sie bleibt offen, folgt dem aktiven Tab, und Kopf und Tabs bleiben beim Scrollen sichtbar. Ohne Side-Panel-API öffnet sich ersatzweise das Popup
- Volltextsuche (Fuzzy): In den Suchfeldern der Trade-Seite wird automatisch ein „~“ vorangestellt. Ein Leerzeichen am Anfang schaltet das für eine Eingabe ab. Ein- und ausschaltbar in den Einstellungen

### Entfernt
- Whisper-Verlauf und der Tab „Whispers“, die Whisper-Erkennung auf der Trade-Seite und die Einstellung „Whisper-Verlauf behalten“

## [0.2.0] – 2026-12-20

### Hinzugefügt
- PoB-Import im Popup: Link (pobb.in, pastebin, poe.ninja) oder Code einfügen, Items auswählen. Pro Item wird eine gespeicherte Suche angelegt, sortiert nach Preis. Uniques nach Name, Rares nach Basistyp und Mods mit etwa 80 % der Werte, wobei mindestens die Hälfte passen muss. Magische Items sind standardmäßig abgewählt
- Jedes Angebot zeigt seinen Wert in der Basiswährung (PoE 1 Chaos, PoE 2 Exalted), z. B. „≈ 38 ex“. Der Ninja-Preis steht in derselben Währung und ist mit einem eigenen Ninja-Symbol gekennzeichnet
- Ein Klick auf das Ninja-Symbol öffnet ein Info-Fenster: Herkunft des Preises (poe.ninja), Item, Ninja-Preis und Angebot in Basiswährung und Divine, Abweichung, Liga und Alter der Daten
- poe.ninja-Preise: Angebote werden in eine Währung umgerechnet und das günstigste markiert. Uniques zeigen den Ninja-Preis mit Abweichung in Prozent. Die Daten werden zwischengespeichert, bei PoE 1 für 15 Minuten, bei PoE 2 für eine Stunde
- Gesuchte Mods hervorheben: Die Stat-Filter der aktuellen Suche werden in den Ergebnissen markiert, dazu zeigt jedes Angebot eine Anzeige wie „✓ 2/3 gesuchte Mods“
- Eigene Highlight-Begriffe in den Einstellungen; diese Mods werden immer markiert, in Blau
- Der Name in der Suchleiste der Trade-Seite wird automatisch als Name für gespeicherte Suchen vorgeschlagen, sowohl beim Button auf der Seite als auch im Popup
- „★ Suche speichern“ öffnet ein eigenes Fenster mit editierbarem Namen und Ordnerauswahl statt des Browser-Dialogs. Enter speichert, Esc bricht ab
- Skin-Auswahl in den Einstellungen: „Klassisch“ ist aktiv, weitere Skins sind als „bald“ vorbereitet
- Neuer Skin „Minimal“: flach, Systemschrift, neutrale Grautöne mit Gold als Akzent
- Neuer Skin „Pixel-RPG“: 8-Bit-Dialogfenster, Pixelschriften (Press Start 2P, VT323, SIL OFL), Buttons, die sich beim Klicken eindrücken, ein blinkender ▶-Cursor und die Retro-Palette Sweetie 16
- Neuer Skin „PoB-Stil“, angelehnt an Path of Building: schwarzer Hintergrund, eckige Rahmen, Gruppenboxen mit Titel und farbige Texte
- Klickbare Demo (`npm run demo`): echter Erweiterungs-Code auf einer nachgebauten Trade-Seite
- Das Popup aktualisiert sich live, wenn sich Daten auf der Trade-Seite ändern
- PoE 2 läuft jetzt über `pathofexile2.com/trade`; `pathofexile.com/trade2` wird weiterhin erkannt

### Geändert
- Neues Design nach dem Vorbild der PoE-Trade-Seite: Small-Caps-Schrift, Item-Header als Titel, braune Buttons, Item-Farben (Schriften: Alegreya SC und Alegreya Sans, SIL OFL)
- Die Erkennung von Preisen versteht jetzt auch „Exact Price:“ und „Asking Price:“

### Behoben
- Live-Alarme lösten beim Wechsel zu einer anderen Suche fälschlich für alle vorhandenen Treffer aus

## [0.1.0] – 2026-12-20

### Hinzugefügt
- Gespeicherte Suchen mit Ordnern und Filter nach PoE 1 / PoE 2, direkt als normale oder Live-Suche öffnen
- „★ Suche speichern“-Button auf der Trade-Seite
- Whisper-Verlauf: kopierte Whisper werden mit Item, Preis und Seller gespeichert und lassen sich erneut kopieren
- Seller-Blacklist mit ⛔-Button an jedem Angebot, Modus „ausblenden“ oder „abdunkeln“
- Live-Search-Alarme: Desktop-Benachrichtigung, Ton und Hervorhebung neuer Treffer
- Export und Import aller Daten als JSON
- Build-Script ohne Abhängigkeiten, CI und automatische Releases über GitHub Actions
