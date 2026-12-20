#!/bin/sh
# Registers the PoE TradeDeck update helper on macOS & Linux (no admin rights needed).
# Usage:
#   sh tools/updater/install.sh --id <extension-id> [--dir <extension-folder>]
#   sh tools/updater/install.sh --uninstall
set -eu

HOST="de.tradedeck.updater"
HERE="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
PY="$(command -v python3 || true)"
if [ -z "$PY" ]; then
  echo "Fehler: python3 wurde nicht gefunden." >&2
  exit 1
fi

EXT_ID=""
EXT_DIR=""
UNINSTALL=0

while [ $# -gt 0 ]; do
  case "$1" in
    --id) EXT_ID="${2:-}"; shift 2 ;;
    --dir) EXT_DIR="${2:-}"; shift 2 ;;
    --uninstall) UNINSTALL=1; shift ;;
    *) echo "Unbekannte Option: $1" >&2; exit 1 ;;
  esac
done

OS="$(uname -s)"
if [ "$OS" = "Darwin" ]; then
  APP_DIR="$HOME/Library/Application Support/PoE-TradeDeck"
  BROWSER_DIRS="
$HOME/Library/Application Support/Google/Chrome
$HOME/Library/Application Support/Chromium
$HOME/Library/Application Support/BraveSoftware/Brave-Browser
$HOME/Library/Application Support/Microsoft Edge
$HOME/Library/Application Support/Vivaldi
"
else
  APP_DIR="$HOME/.local/share/poe-tradedeck"
  BROWSER_DIRS="
$HOME/.config/google-chrome
$HOME/.config/chromium
$HOME/.config/BraveSoftware/Brave-Browser
$HOME/.config/microsoft-edge
$HOME/.config/vivaldi
"
fi

if [ "$UNINSTALL" -eq 1 ]; then
  echo "$BROWSER_DIRS" | while IFS= read -r base; do
    [ -n "$base" ] || continue
    rm -f "$base/NativeMessagingHosts/$HOST.json"
  done
  rm -rf "$APP_DIR"
  echo "Update-Helfer entfernt."
  exit 0
fi

if [ -z "$EXT_ID" ]; then
  echo "Fehler: --id fehlt (steht in TradeDeck unter Einstellungen -> Updates)." >&2
  exit 1
fi

if [ -z "$EXT_DIR" ]; then
  TOP="$(CDPATH= cd -- "$HERE/../.." && pwd)"
  if [ -f "$TOP/manifest.json" ]; then
    EXT_DIR="$TOP"
  else
    EXT_DIR="$TOP/src"
  fi
fi

if [ ! -f "$EXT_DIR/manifest.json" ]; then
  echo "Fehler: In $EXT_DIR liegt kein manifest.json. Mit --dir den geladenen Erweiterungsordner angeben." >&2
  exit 1
fi

# Install the helper into Application Support / .local/share so Chrome on macOS
# can execute it even when the extension lives in ~/Documents or ~/Downloads.
mkdir -p "$APP_DIR"
cp "$HERE/tradedeck_updater.py" "$APP_DIR/tradedeck_updater.py"
chmod 755 "$APP_DIR/tradedeck_updater.py"

"$PY" -c 'import json, os, sys; json.dump({"dir": os.path.abspath(sys.argv[1])}, open(sys.argv[2], "w", encoding="utf-8"), indent=2)' \
  "$EXT_DIR" "$APP_DIR/config.json"

LAUNCHER="$APP_DIR/tradedeck_updater.sh"
cat > "$LAUNCHER" <<EOF
#!/bin/sh
exec "$PY" "$APP_DIR/tradedeck_updater.py" "\$@"
EOF
chmod 755 "$LAUNCHER"

if [ "$OS" = "Darwin" ]; then
  xattr -d com.apple.quarantine "$LAUNCHER" "$APP_DIR/tradedeck_updater.py" 2>/dev/null || true
fi

FOUND=0
echo "$BROWSER_DIRS" | while IFS= read -r base; do
  [ -n "$base" ] || continue
  [ -d "$base" ] || continue
  mkdir -p "$base/NativeMessagingHosts"
  "$PY" -c '
import json, sys
host, launcher, ext_id, out = sys.argv[1:5]
json.dump({
  "name": host,
  "description": "PoE TradeDeck Update-Helfer",
  "path": launcher,
  "type": "stdio",
  "allowed_origins": [f"chrome-extension://{ext_id}/"]
}, open(out, "w", encoding="utf-8"), indent=2)
' "$HOST" "$LAUNCHER" "$EXT_ID" "$base/NativeMessagingHosts/$HOST.json"
  echo "✓ $(basename "$base")"
done

echo "Update-Helfer eingerichtet für $EXT_DIR."
echo "Jetzt in TradeDeck auf „↻ Verbindung prüfen“ klicken."
