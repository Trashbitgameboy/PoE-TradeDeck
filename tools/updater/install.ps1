# Registers the PoE TradeDeck update helper on Windows without Python or admin rights.
# Usage:
#   powershell -ExecutionPolicy Bypass -File tools\updater\install.ps1 -Id <extension-id>
#   powershell -ExecutionPolicy Bypass -File tools\updater\install.ps1 -Uninstall
param(
  [string]$Id,
  [string]$Dir,
  [switch]$Uninstall
)

$ErrorActionPreference = "Stop"
$HOST_NAME = "de.tradedeck.updater"
$HERE = Split-Path -Parent $MyInvocation.MyCommand.Path
$SCRIPT = Join-Path $HERE "tradedeck_updater.ps1"

$WIN_KEYS = [ordered]@{
  "Chrome"   = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HOST_NAME"
  "Chromium" = "HKCU:\Software\Chromium\NativeMessagingHosts\$HOST_NAME"
  "Brave"    = "HKCU:\Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\$HOST_NAME"
  "Edge"     = "HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\$HOST_NAME"
  "Vivaldi"  = "HKCU:\Software\Vivaldi\NativeMessagingHosts\$HOST_NAME"
}

if ($Uninstall) {
  foreach ($key in $WIN_KEYS.Values) {
    if (Test-Path $key) { Remove-Item -Path $key -Recurse -Force -ErrorAction SilentlyContinue }
  }
  Write-Host "Update-Helfer entfernt."
  exit 0
}

if (-not $Id) {
  Write-Error "Parameter -Id fehlt (steht in TradeDeck unter Einstellungen -> Updates)."
  exit 1
}
if ($Id -notmatch '^[a-p]{32}$') {
  Write-Error "Das sieht nicht nach einer Erweiterungs-ID aus: $Id"
  exit 1
}

if (-not $Dir) {
  $top = Split-Path -Parent (Split-Path -Parent $HERE)
  if (Test-Path (Join-Path $top "manifest.json")) {
    $Dir = $top
  } else {
    $Dir = Join-Path $top "src"
  }
}
$Dir = (Resolve-Path $Dir).Path
if (-not (Test-Path (Join-Path $Dir "manifest.json"))) {
  Write-Error "In $Dir liegt kein manifest.json. Mit -Dir den geladenen Erweiterungsordner angeben."
  exit 1
}

# Save extension directory for the updater
@{ dir = $Dir } | ConvertTo-Json | Set-Content -Path (Join-Path $HERE "config.json") -Encoding UTF8

# Write .bat launcher so Chrome can invoke PowerShell cleanly
$launcher = Join-Path $HERE "tradedeck_updater.bat"
"@echo off`r`npowershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$SCRIPT`"`r`n" | Set-Content -Path $launcher -Encoding ASCII

# Write Native Messaging Host manifest
$manifestPath = Join-Path $HERE "$HOST_NAME.json"
@{
  name = $HOST_NAME
  description = "PoE TradeDeck Update-Helfer"
  path = $launcher
  type = "stdio"
  allowed_origins = @("chrome-extension://$Id/")
} | ConvertTo-Json | Set-Content -Path $manifestPath -Encoding UTF8

foreach ($browser in $WIN_KEYS.Keys) {
  $key = $WIN_KEYS[$browser]
  New-Item -Path $key -Force | Out-Null
  Set-ItemProperty -Path $key -Name "(default)" -Value $manifestPath
  Write-Host "OK: $browser"
}

Write-Host "Update-Helfer eingerichtet fuer $Dir."
Write-Host "In TradeDeck auf 'Verbindung pruefen' klicken - dort steht dann 'Update-Helfer verbunden'."
