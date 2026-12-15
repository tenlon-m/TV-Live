# SECTION: sync-assets
# Sync the shared web core into both host asset locations:
#   Windows -> build/windows/wwwroot
#   Android -> build/android/app/src/main/assets/www
# Notes: comments/strings stay ASCII because Windows PowerShell 5.1
#        mis-parses BOM-less UTF-8 files containing CJK text.
param(
    [string]$Root = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = 'Stop'

$winDst = Join-Path $Root 'build\windows\wwwroot'
$andDst = Join-Path $Root 'build\android\app\src\main\assets\www'

function Sync-To($dst) {
    if (Test-Path -LiteralPath $dst) { Remove-Item -LiteralPath $dst -Recurse -Force }
    New-Item -ItemType Directory -Force -Path $dst | Out-Null
    New-Item -ItemType Directory -Force -Path (Join-Path $dst 'assets') | Out-Null

    # entry html = the only *.html at project root
    Get-ChildItem -LiteralPath $Root -Filter '*.html' -File | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination $dst -Force
    }
    # runtime assets, copied one by one (no wildcards with -LiteralPath)
    Get-ChildItem -LiteralPath (Join-Path $Root 'assets') -File | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $dst 'assets') -Force
    }

    $html = (Get-ChildItem -LiteralPath $dst -Filter '*.html' -File | Select-Object -First 1)
    if (-not $html) { throw "entry html not found under $Root" }
    $files = Get-ChildItem -LiteralPath (Join-Path $dst 'assets') -File
    $bytes = ($files | Measure-Object -Sum Length).Sum
    Write-Host ("synced -> {0}" -f $dst)
    Write-Host ("  entry : {0} ({1:N0} B)" -f $html.Name, $html.Length)
    Write-Host ("  assets: {0} files ({1:N0} B)" -f $files.Count, $bytes)
    $files | ForEach-Object { Write-Host ("    - {0} ({1:N0} B)" -f $_.Name, $_.Length) }
}

Sync-To $winDst
Sync-To $andDst
