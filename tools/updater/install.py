#!/usr/bin/env python3
"""Registers the TradeDeck update helper with Chromium browsers (no admin rights needed).

    python3 tools/updater/install.py --id <extension id> [--dir <extension folder>]
    python3 tools/updater/install.py --uninstall

--id   the ID shown in chrome://extensions (TradeDeck's settings show the full command)
--dir  the folder loaded as unpacked extension; default: found next to this script
       (release ZIP: the folder two levels up; git clone: src/ of the repository)
"""
import argparse
import json
import os
import re
import stat
import subprocess
import sys

# Windows consoles may not speak UTF-8: never let "✓" stop the setup.
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass

HOST = "de.tradedeck.updater"
HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "tradedeck_updater.py")
HOME = os.path.expanduser("~")

# Per-user NativeMessagingHosts folders.
MAC = {
    "Chrome": "Library/Application Support/Google/Chrome",
    "Chromium": "Library/Application Support/Chromium",
    "Brave": "Library/Application Support/BraveSoftware/Brave-Browser",
    "Edge": "Library/Application Support/Microsoft Edge",
    "Vivaldi": "Library/Application Support/Vivaldi",
}
LINUX = {
    "Chrome": ".config/google-chrome",
    "Chromium": ".config/chromium",
    "Brave": ".config/BraveSoftware/Brave-Browser",
    "Edge": ".config/microsoft-edge",
    "Vivaldi": ".config/vivaldi",
}
WIN_KEYS = {
    "Chrome": r"Software\Google\Chrome\NativeMessagingHosts",
    "Chromium": r"Software\Chromium\NativeMessagingHosts",
    "Brave": r"Software\BraveSoftware\Brave-Browser\NativeMessagingHosts",
    "Edge": r"Software\Microsoft\Edge\NativeMessagingHosts",
    "Vivaldi": r"Software\Vivaldi\NativeMessagingHosts",
}


def default_dir():
    """Release ZIP: <extension>/tools/updater/ -> <extension>. Git clone: <repo>/src."""
    top = os.path.normpath(os.path.join(HERE, "..", ".."))
    for candidate in (top, os.path.join(top, "src")):
        if os.path.isfile(os.path.join(candidate, "manifest.json")):
            return candidate
    return os.path.join(top, "src")


def host_manifest(ext_id, path):
    return {
        "name": HOST,
        "description": "PoE TradeDeck Update-Helfer",
        "path": path,
        "type": "stdio",
        "allowed_origins": [f"chrome-extension://{ext_id}/"],
    }


def install(ext_id, ext_dir):
    if not re.fullmatch(r"[a-p]{32}", ext_id):
        sys.exit(f"Das sieht nicht nach einer Erweiterungs-ID aus: {ext_id}")
    if not os.path.isfile(os.path.join(ext_dir, "manifest.json")):
        sys.exit(f"In {ext_dir} liegt kein manifest.json. Mit --dir den Ordner angeben, der in chrome://extensions geladen ist.")

    with open(os.path.join(HERE, "config.json"), "w", encoding="utf-8") as f:
        json.dump({"dir": os.path.abspath(ext_dir)}, f, indent=2)

    if sys.platform == "win32":
        import winreg

        launcher = os.path.join(HERE, "tradedeck_updater.bat")
        with open(launcher, "w", encoding="utf-8") as f:
            f.write(f'@echo off\r\n"{sys.executable}" "{SCRIPT}" %*\r\n')
        manifest_path = os.path.join(HERE, f"{HOST}.json")
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump(host_manifest(ext_id, launcher), f, indent=2)
        for browser, key in WIN_KEYS.items():
            with winreg.CreateKey(winreg.HKEY_CURRENT_USER, f"{key}\\{HOST}") as k:
                winreg.SetValueEx(k, "", 0, winreg.REG_SZ, manifest_path)
            print(f"✓ {browser}")
    else:
        os.chmod(SCRIPT, os.stat(SCRIPT).st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
        if sys.platform == "darwin":
            # Files from a downloaded ZIP carry the quarantine flag; the browser
            # may then refuse to start the helper.
            subprocess.run(["xattr", "-d", "com.apple.quarantine", SCRIPT], capture_output=True)
        browsers = MAC if sys.platform == "darwin" else LINUX
        for browser, base in browsers.items():
            if not os.path.isdir(os.path.join(HOME, base)):
                continue  # browser not installed
            folder = os.path.join(HOME, base, "NativeMessagingHosts")
            os.makedirs(folder, exist_ok=True)
            with open(os.path.join(folder, f"{HOST}.json"), "w", encoding="utf-8") as f:
                json.dump(host_manifest(ext_id, SCRIPT), f, indent=2)
            print(f"✓ {browser}")

    print(f"Update-Helfer eingerichtet für {os.path.abspath(ext_dir)}.")
    print("TradeDeck in den Einstellungen neu öffnen: dort steht dann „Update-Helfer verbunden ✓“.")


def uninstall():
    if sys.platform == "win32":
        import winreg

        for key in WIN_KEYS.values():
            try:
                winreg.DeleteKey(winreg.HKEY_CURRENT_USER, f"{key}\\{HOST}")
            except OSError:
                pass
    else:
        for base in (MAC if sys.platform == "darwin" else LINUX).values():
            try:
                os.remove(os.path.join(HOME, base, "NativeMessagingHosts", f"{HOST}.json"))
            except OSError:
                pass
    print("Update-Helfer entfernt.")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="TradeDeck-Update-Helfer einrichten")
    ap.add_argument("--id", help="Erweiterungs-ID aus chrome://extensions")
    ap.add_argument("--dir", default=default_dir(), help="geladener Erweiterungsordner")
    ap.add_argument("--uninstall", action="store_true")
    args = ap.parse_args()
    if args.uninstall:
        uninstall()
    elif not args.id:
        ap.error("--id fehlt (steht in TradeDeck unter ⚙ → Updates)")
    else:
        install(args.id, os.path.normpath(args.dir))
