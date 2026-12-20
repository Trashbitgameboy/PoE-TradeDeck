#!/usr/bin/env python3
"""PoE TradeDeck update helper (Chrome native messaging host "de.tradedeck.updater").

Chrome starts this script only when TradeDeck asks. It understands two messages:

  {"cmd": "ping"}    -> {"ok": true, "version": "1.0", "method": "git"|"zip", "dir": "..."}
  {"cmd": "update", "version": "0.6.0", "zipUrl": "https://github.com/..."}
                     -> {"ok": true, "log": [...]}  or  {"ok": false, "error": "..."}

The extension folder (the one loaded in chrome://extensions) comes from
config.json next to this script, written by install.py. If that folder is inside
a git clone, an update is `git pull --ff-only`; otherwise the release ZIP is
downloaded from GitHub and unpacked over the folder.

Standard library only, Python 3.8+.
"""
import io
import json
import os
import shutil
import stat
import struct
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from urllib.parse import urlparse

VERSION = "1.1"
HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG = os.path.join(HERE, "config.json")
# Only release downloads from GitHub are accepted.
ZIP_HOSTS = {"github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"}
ZIP_PATH_PREFIX = "/Trashbitgameboy/PoE-TradeDeck/releases/download/"


def read_message():
    raw = sys.stdin.buffer.read(4)
    if len(raw) < 4:
        return None
    (length,) = struct.unpack("<I", raw)
    return json.loads(sys.stdin.buffer.read(length).decode("utf-8"))


def send_message(obj):
    data = json.dumps(obj).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(data)))
    sys.stdout.buffer.write(data)
    sys.stdout.buffer.flush()


def extension_dir():
    with open(CONFIG, encoding="utf-8") as f:
        target = json.load(f)["dir"]
    if not os.path.isfile(os.path.join(target, "manifest.json")):
        raise RuntimeError(f"Kein Erweiterungsordner: {target}")
    return target


def git_root(path):
    try:
        out = subprocess.run(
            ["git", "-C", path, "rev-parse", "--show-toplevel"], capture_output=True, text=True, timeout=20
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    return out.stdout.strip() if out.returncode == 0 else None


def run_git(root, *args):
    out = subprocess.run(["git", "-C", root, *args], capture_output=True, text=True, timeout=120)
    lines = [l for l in (out.stdout + out.stderr).splitlines() if l.strip()]
    if out.returncode != 0:
        raise RuntimeError(lines[-1] if lines else f"git {' '.join(args)} fehlgeschlagen")
    return lines


def update_git(root):
    dirty = run_git(root, "status", "--porcelain", "--untracked-files=no")
    if dirty:
        raise RuntimeError("Der Klon hat eigene Änderungen. Bitte erst committen oder verwerfen.")
    return run_git(root, "pull", "--ff-only")[-6:]


def update_zip(target, url):
    parsed = urlparse(url or "")
    if parsed.scheme != "https" or parsed.hostname not in ZIP_HOSTS or not parsed.path.startswith(ZIP_PATH_PREFIX):
        raise RuntimeError("Unerwartete Download-Adresse, Update abgebrochen.")
    req = urllib.request.Request(url, headers={"User-Agent": f"PoE-TradeDeck-Updater/{VERSION}"})
    with urllib.request.urlopen(req, timeout=60) as res:
        data = res.read()
    with zipfile.ZipFile(io.BytesIO(data)) as zf:
        names = zf.namelist()
        if "manifest.json" not in names:
            raise RuntimeError("Die ZIP enthält kein manifest.json.")
        for name in names:  # no absolute paths or ../ in the archive
            norm = os.path.normpath(name)
            if norm.startswith("..") or os.path.isabs(norm):
                raise RuntimeError(f"Ungültiger Pfad in der ZIP: {name}")
        with tempfile.TemporaryDirectory() as tmp:
            zf.extractall(tmp)
            for name in names:
                src = os.path.join(tmp, name)
                if os.path.isdir(src):
                    continue
                dest = os.path.join(target, name)
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                shutil.copy2(src, dest)
                if name.endswith(("tradedeck_updater.py", "install.py")):
                    os.chmod(dest, os.stat(dest).st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    return [f"{len(names)} Dateien aus {os.path.basename(parsed.path)} entpackt"]


def handle(msg):
    cmd = (msg or {}).get("cmd")
    target = extension_dir()
    root = git_root(target)
    if cmd == "ping":
        return {"ok": True, "version": VERSION, "method": "git" if root else "zip", "dir": target}
    if cmd == "update":
        log = update_git(root) if root else update_zip(target, msg.get("zipUrl"))
        return {"ok": True, "log": log}
    return {"ok": False, "error": f"Unbekannter Befehl: {cmd}"}


def main():
    try:
        msg = read_message()
        send_message(handle(msg))
    except Exception as err:  # report every failure back to the extension
        send_message({"ok": False, "error": str(err)})


if __name__ == "__main__":
    main()
