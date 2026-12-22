# Übergabe: Build am Ordner (DPS & EHP vergleichen)

Stand: aus `feature/build-vergleich` nach `main` übernommen und veröffentlicht (Build-Vergleich 0.8.0, Upgrade-Helfer, Teilen und Preisverlauf 0.9.0).

## Ziel (Wunsch des Nutzers)

An einen Ordner kann man einen Build hängen: pobb.in-, pastebin- oder poe.ninja-Link oder PoB-Code.
Maxroll-URLs waren auch gewünscht, siehe „Offen“. TradeDeck liest DPS und EHP aus dem Build. Wird der
Ordner aktiv geschaltet, zeigt die Trade-Seite an jedem Angebot, ob es gegenüber dem getragenen Item
eine **Verbesserung oder Verschlechterung** für DPS bzw. EHP ist.

Vereinbarter Ansatz (der Nutzer hat die Kombination aus 1 und 2 gewählt):

1. **Schätzung im Add-on:** EHP aus Leben, ES und Resistenzen (inkl. Overcap), DPS nur als ▲/▼-Tendenz
   aus gängigen Offensiv-Mods. Kein Nachbau der PoB-Rechen-Engine.
2. **PoB-Gewichte:** Ist die offene Suche eine „Trade for these items“-Suche aus PoB (Weighted Sum),
   nutzt TradeDeck die bestehende Upgrade-Suche (`lib/upgrade.js`). Als Vergleichs-Item nimmt es
   automatisch das Item des aktiven Builds im passenden Slot.

## Was gebaut ist

| Datei | Änderung |
|---|---|
| `src/lib/build.js` (neu) | Reine Logik, global `TDBuild`: `summary(stats)` liest die PoB-PlayerStats (`FullDPS`/`CombinedDPS`/`TotalDPS`, `TotalEHP`, `Life`, `Spec:LifeInc`, `EnergyShield`, `Spec:EnergyShieldInc`, `<El>Resist`, `<El>ResistOverCap`). `slotsFor(typeLine, items)` ordnet einen Basistyp einem Slot zu. `defence()`/`offence()` werten Mod-Zeilen aus. `ehpChange()` berechnet den EHP-Faktor. `compare()` vergleicht ein Angebot mit dem getragenen Item, bei Ringen mit dem schwächeren. `short()` formatiert Zahlen als 1.24M/45.2k. |
| `src/lib/pob.js` | `parseBuild()` liefert zusätzlich `stats` (alle `<PlayerStat>` unter `<Build>`) und `level`. Für Maxroll und poe.ninja-Charakterseiten gibt es eigene Fehlermeldungen mit Verweis auf den PoB-Export. |
| `src/lib/storage.js` | Ordner-Eintrag `{ name, asc, build? }`, `setFolderBuild(name, build)`, neuer Top-Level-Key `activeBuild` (Ordnername oder null). `renameFolder` behält Bild und Build und zieht `activeBuild` mit, `removeFolder` setzt `activeBuild` zurück. |
| `src/popup/folder.html/js` | Abschnitt „Build verknüpfen“ mit Laden, Neu laden und Entfernen sowie der Checkbox „Ordner aktiv“. Ohne eigenes Bild übernimmt der Ordner das der Ascendancy. Das Fenster ist jetzt 860 px hoch (`openFolderDialog` in `popup.js`). |
| `src/popup/popup.js/html/css` | Unter einem Ordner mit Build stehen „⚔ DPS · 🛡 EHP“ und der Schalter „◉ Aktiv / ○ Aktivieren“. Das Öffnen einer Suche aus dem Ordner aktiviert dessen Build. `lib/build.js` wird geladen, neu gerendert wird bei `activeBuild`. |
| `src/content/content.js/css` | `loadActiveBuild()` (nur ein Build des gleichen Spiels wie die Seite), `renderBuild(rows)` (Badge `.td-build` pro Angebot mit Tooltip-Aufschlüsselung), `updateBuildBar()` (Leiste `#td-build-bar`), `upgradeBaseFromBuild(rows)` (Score des Build-Items als Vergleichswert, wenn bei einer gewichteten Suche keiner von Hand gesetzt ist). Mit Gewichten werden die `.td-build`-Badges ausgeblendet, dann gilt der genaue Upgrade-Score. Reagiert auf Storage-Änderungen von `activeBuild` und `folders`. |
| `src/manifest.json` | `lib/build.js` vor `content/content.js` |
| `scripts/demo/*` | Die Demo hat den Ordner „PoE 2 Monk“ mit Beispiel-Build, der aktiv ist, und lädt `lib/build.js`. |
| `README.md`, `CHANGELOG.md` | Feature beschrieben (Unreleased) |

## Getestet (Demo, Headless-Chromium)

- Badges, Leiste und Schalter in der Seitenleiste: Ein/Aus/Ein funktioniert. Ein PoE-1-Build zeigt auf einer PoE-2-Seite nichts.
- Ordner-Fenster: Ein PoB-Code mit PlayerStats lädt, zeigt „Deadeye Lv 94 · 1.24M DPS · 46.3k EHP · 5 Items“ und speichert Build und `activeBuild`. Ein Maxroll-Link zeigt den Hinweis.
- Unit-Checks für `compare()`/`slotsFor()` in Node, z. B. Shortbow → Waffe, Leather Belt → Gürtel, Ringmail → Rüstung.
- Regression: Live-Tracker „✈ Sofort-TP“ läuft weiter.

## Offen / nicht getestet

1. **Weg mit PoB-Gewichten** (`upgradeBaseFromBuild`) ist in der Demo mit einem nachgestellten
   Suchzustand (ein Life-Gewicht) getestet: Vergleichswert, Prozente und Build Aus/Ein stimmen. Offen ist
   eine echte „Trade for these items“-Suche.
2. **Echte Trade-Seite:** Zu prüfen ist, ob die Badges an echten PoE-1/2-Angeboten richtig sitzen. Die
   Slot-Zuordnung selbst ist gegen alle 2890 Ausrüstungs-Basen aus PoB (PoE 1 und 2) geprüft.
3. **PlayerStat-Namen:** Am PoB2-Quellcode bestätigt. Offen ist ein Test mit einem echten Export.
   `Spec:LifeInc`/`Spec:EnergyShieldInc` enthalten nur die Boni aus dem Baum, die Schätzung ist
   dort also grob.
4. **EHP-Schätzung** rechnet Armour/Evasion/ES der Items mit (an PoBs Werten kalibriert, grob). Block und Suppression fehlen. Offen: Liest `getDefences` die Werte auf der echten Trade-Seite (PoE 1 und 2)?
5. **Maxroll:** Es gibt keine öffentliche API, der Nutzer nimmt den PoB-Export. **poe.ninja-Charakterseiten** (`/builds/…`) werden ebenfalls nicht gelesen, nur `poe.ninja/pob/…`.
6. Vor dem Mergen gilt die Gewohnheit des Nutzers: **zuerst Demo bzw. Screenshots zeigen, erst nach OK pushen und releasen** (Version erhöhen, CHANGELOG „Unreleased“ → neue Version, Commit „Release X.Y.Z: …“ auf `main`; der Release-Workflow baut dann automatisch).

## Nützliche Befehle

```bash
npm run check   # Manifest + Syntax
npm run demo    # dist/demo/ bauen (Build-Vergleich ist im Ordner „PoE 2 Monk“ aktiv)
npx serve dist/demo
```
