# PoE TradeDeck update helper for Windows (Chrome native messaging host "de.tradedeck.updater").
# Zero external dependencies - uses built-in Windows PowerShell 5.1+.
$ErrorActionPreference = "Stop"

$VERSION = "1.2"
$HERE = Split-Path -Parent $MyInvocation.MyCommand.Path
$CONFIG = Join-Path $HERE "config.json"
$ZIP_HOSTS = @("github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com")
$ZIP_PREFIX = "/Trashbitgameboy/PoE-TradeDeck/releases/download/"

function Read-NativeMessage {
  $stdin = [Console]::OpenStandardInput()
  $lenBytes = New-Object byte[] 4
  $read = $stdin.Read($lenBytes, 0, 4)
  if ($read -lt 4) { return $null }
  $len = [BitConverter]::ToInt32($lenBytes, 0)
  if ($len -le 0 -or $len -gt 1048576) { throw "Ungueltige Nachrichtenlaenge" }
  $buf = New-Object byte[] $len
  $offset = 0
  while ($offset -lt $len) {
    $n = $stdin.Read($buf, $offset, $len - $offset)
    if ($n -le 0) { break }
    $offset += $n
  }
  $text = [System.Text.Encoding]::UTF8.GetString($buf, 0, $offset)
  return $text | ConvertFrom-Json
}

function Send-NativeMessage($obj) {
  $json = $obj | ConvertTo-Json -Compress -Depth 6
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  $lenBytes = [BitConverter]::GetBytes([int]$bytes.Length)
  $stdout = [Console]::OpenStandardOutput()
  $stdout.Write($lenBytes, 0, 4)
  $stdout.Write($bytes, 0, $bytes.Length)
  $stdout.Flush()
}

function Get-ExtensionDir {
  if (-not (Test-Path $CONFIG)) { throw "config.json fehlt. Bitte install.ps1 ausfuehren." }
  $cfg = Get-Content -Raw -Encoding UTF8 $CONFIG | ConvertFrom-Json
  $target = $cfg.dir
  if (-not (Test-Path (Join-Path $target "manifest.json"))) {
    throw "Kein Erweiterungsordner: $target"
  }
  return $target
}

function Get-GitRoot($path) {
  try {
    $out = & git -C $path rev-parse --show-toplevel 2>$null
    if ($LASTEXITCODE -eq 0 -and $out) { return ($out | Select-Object -First 1).Trim() }
  } catch {}
  return $null
}

function Update-Git($root) {
  $dirty = & git -C $root status --porcelain --untracked-files=no 2>&1
  if ($LASTEXITCODE -ne 0) { throw "git status fehlgeschlagen" }
  if ($dirty) { throw "Der Klon hat eigene Aenderungen. Bitte erst committen oder verwerfen." }
  $pull = & git -C $root pull --ff-only 2>&1
  if ($LASTEXITCODE -ne 0) { throw ($pull | Select-Object -Last 1) }
  return @($pull | ForEach-Object { "$_" } | Where-Object { $_.Trim() } | Select-Object -Last 6)
}

function Update-Zip($target, $url) {
  if (-not $url) { throw "Keine Download-Adresse angegeben." }
  $uri = [Uri]$url
  if ($uri.Scheme -ne "https" -or ($ZIP_HOSTS -notcontains $uri.Host) -or (-not $uri.AbsolutePath.StartsWith($ZIP_PREFIX))) {
    throw "Unerwartete Download-Adresse, Update abgebrochen."
  }
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ("tradedeck-" + [Guid]::NewGuid().ToString("N"))
  $zipFile = Join-Path $tmp "release.zip"
  $extractDir = Join-Path $tmp "unpacked"
  New-Item -ItemType Directory -Path $extractDir -Force | Out-Null
  try {
    Invoke-WebRequest -Uri $url -OutFile $zipFile -UseBasicParsing -Headers @{ "User-Agent" = "PoE-TradeDeck-Updater/$VERSION" }
    Expand-Archive -Path $zipFile -DestinationPath $extractDir -Force
    if (-not (Test-Path (Join-Path $extractDir "manifest.json"))) {
      throw "Die ZIP enthaelt kein manifest.json."
    }
    $files = Get-ChildItem -Path $extractDir -Recurse -File
    foreach ($f in $files) {
      $rel = $f.FullName.Substring($extractDir.Length).TrimStart('\', '/')
      $dest = Join-Path $target $rel
      $destDir = Split-Path -Parent $dest
      if (-not (Test-Path $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }
      Copy-Item -Path $f.FullName -Destination $dest -Force
    }
    $name = Split-Path -Leaf $uri.AbsolutePath
    return @("$($files.Count) Dateien aus $name entpackt")
  } finally {
    if (Test-Path $tmp) { Remove-Item -Path $tmp -Recurse -Force -ErrorAction SilentlyContinue }
  }
}

try {
  $msg = Read-NativeMessage
  if (-not $msg) { exit 0 }
  $target = Get-ExtensionDir
  $root = Get-GitRoot $target
  if ($msg.cmd -eq "ping") {
    Send-NativeMessage @{ ok = $true; version = $VERSION; method = $(if ($root) { "git" } else { "zip" }); dir = $target }
  } elseif ($msg.cmd -eq "update") {
    $log = if ($root) { Update-Git $root } else { Update-Zip $target $msg.zipUrl }
    $logArr = if ($null -eq $log) { @() } else { @($log) }
    Send-NativeMessage @{ ok = $true; log = $logArr }
  } else {
    Send-NativeMessage @{ ok = $false; error = "Unbekannter Befehl: $($msg.cmd)" }
  }
} catch {
  Send-NativeMessage @{ ok = $false; error = $_.Exception.Message }
}
