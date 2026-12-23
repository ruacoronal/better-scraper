@echo off
rem Better Scraper: downloads the latest release from github.com/ruacoronal/better-scraper, unzips it to
rem "Chrome Extensions\Better Scraper" in your user folder and helps you add it to Chrome.
rem It needs no administrator rights and changes nothing else. Run it again to update.
chcp 65001 >nul
title Better Scraper
set "KURULUM=%~f0"
powershell -NoProfile -Command "$m = Get-Content -Raw -Encoding UTF8 -LiteralPath $env:KURULUM; Invoke-Expression ($m -split '(?m)^#PS\r?$', 2)[1]"
if not defined KURULUM_DENEME pause
exit /b
#PS
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$tr = (Get-UICulture).TwoLetterISOLanguageName -eq 'tr'
function Say($t, $e) { Write-Host $(if ($tr) { $t } else { $e }) }
$deneme = $env:KURULUM_DENEME  # test folder: uses its paket.zip and does not open Chrome
$kok = if ($deneme) { $deneme } else { $HOME }
$hedef = Join-Path $kok 'Chrome Extensions\Better Scraper'
$gecici = Join-Path ([IO.Path]::GetTempPath()) ('better-scraper-' + [guid]::NewGuid())
try {
  New-Item -ItemType Directory -Force -Path $gecici | Out-Null
  $zip = Join-Path $gecici 'paket.zip'
  Say 'Better Scraper indiriliyor...' 'Downloading Better Scraper...'
  if ($deneme) { Copy-Item -LiteralPath (Join-Path $deneme 'paket.zip') -Destination $zip }
  else { Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/ruacoronal/better-scraper/releases/latest/download/better-scraper.zip' -OutFile $zip }
  $yeni = Join-Path $gecici 'yeni'
  Expand-Archive -LiteralPath $zip -DestinationPath $yeni
  if (-not (Test-Path -LiteralPath (Join-Path $yeni 'manifest.json'))) { throw 'manifest.json?' }
  $guncelleme = Test-Path -LiteralPath (Join-Path $hedef 'manifest.json')
  if ((Test-Path -LiteralPath $hedef) -and -not $guncelleme -and (Get-ChildItem -LiteralPath $hedef -Force)) {
    throw $(if ($tr) { "$hedef klasöründe başka dosyalar var, dokunulmadı." } else { "$hedef holds other files, so it was left alone." })
  }
  New-Item -ItemType Directory -Force -Path $hedef | Out-Null
  if ($guncelleme) { Get-ChildItem -LiteralPath $hedef -Force | Remove-Item -Recurse -Force }
  Get-ChildItem -LiteralPath $yeni -Force | Copy-Item -Destination $hedef -Recurse -Force
} catch {
  Say "Kurulamadı: $($_.Exception.Message)" "Could not install: $($_.Exception.Message)"
  exit 1
} finally { Remove-Item -LiteralPath $gecici -Recurse -Force -ErrorAction SilentlyContinue }

Write-Host ''
if ($guncelleme) {
  Say 'Güncellendi. chrome://extensions sayfasında Better Scraper kartındaki yenile düğmesine bas.' 'Updated. On chrome://extensions, press the reload button on the Better Scraper card.'
  if (-not $deneme) { Set-Clipboard 'chrome://extensions' }
  exit 0
}
Say "Klasör hazır: $hedef" "Folder ready: $hedef"
if ($deneme) { exit 0 }
Set-Clipboard 'chrome://extensions'
try { Start-Process chrome } catch { Say 'Chrome bulunamadı, kendin aç.' 'Chrome was not found. Open it yourself.' }
Write-Host ''
Say '1. Chrome adres çubuğuna yapıştır (Ctrl+V) ve Enter''a bas. Adres kopyalandı: chrome://extensions' '1. Paste into Chrome''s address bar (Ctrl+V) and press Enter. The address is copied: chrome://extensions'
Say '2. Sağ üstten Geliştirici modu''nu aç.' '2. Turn on Developer mode at the top right.'
Write-Host ''
if ($tr) { Read-Host 'Sonra buraya dönüp Enter''a bas' | Out-Null } else { Read-Host 'Then come back here and press Enter' | Out-Null }
Set-Clipboard $hedef
Say '3. Paketlenmemiş öğe yükle''ye bas, Klasör kutusuna yapıştır (Ctrl+V) ve Klasör Seç''e bas. Yol kopyalandı.' '3. Click Load unpacked, paste into the Folder box (Ctrl+V) and click Select Folder. The path is copied.'
Say '4. Araç çubuğundaki Better Scraper simgesine bas.' '4. Click the Better Scraper icon in the toolbar.'
