<#
.SYNOPSIS
Install dsh-theme-triptych into a DSH profile with the official plugin CLI.

.DESCRIPTION
Runs `dsh plugin --profile <profile> add <source>`, which installs the package,
adds it to dsh.profile.bundles, and reloads the profile through HMR. The plugin
then appears under Plugins -> Installed plugins and can be toggled or removed
from the UI.

Installing the older 0.1.x manually? Remove the hand-written
`- insert: ... dsh-theme-triptych` block from cordis.patch.yml first, then
`dsh plugin --profile <profile> remove dsh-theme-triptych`, and run this script.

.PARAMETER Profile
Profile directory name under $DSH_HOME/profiles. Defaults to $env:DSH_PROFILE or "web".

.PARAMETER Source
Package source: npm name (default "dsh-theme-triptych"), a local package
directory, a git URL, or a tarball.

.EXAMPLE
dsh-theme-triptych> powershell -ExecutionPolicy Bypass -File install.ps1
dsh-theme-triptych> powershell -ExecutionPolicy Bypass -File install.ps1 -Profile web
dsh-theme-triptych> powershell -ExecutionPolicy Bypass -File install.ps1 -Source .
#>
param(
  [string]$Profile = "",
  [string]$Source = "dsh-theme-triptych"
)
$ErrorActionPreference = "Stop"

if (-not $Profile) { $Profile = if ($env:DSH_PROFILE) { $env:DSH_PROFILE } else { "web" } }

# `dsh plugin` forwards to pnpm in the profile directory, so hand it an absolute
# path when the source is a local package directory.
if (Test-Path -LiteralPath $Source -PathType Container) {
  $Source = (Resolve-Path -LiteralPath $Source).Path
}

$dsh = Get-Command dsh -ErrorAction SilentlyContinue
if (-not $dsh) {
  Write-Host "dsh CLI was not found on PATH."
  Write-Host "Use the Web UI instead: Plugins (插件) -> Add plugin (添加插件) -> enter '$Source'."
  throw "dsh CLI not found; use the Plugins page instead"
}

Write-Host "==> dsh plugin --profile $Profile add $Source"
& $dsh.Source plugin --profile $Profile add $Source
if ($LASTEXITCODE -ne 0) { throw "dsh plugin add failed (exit code $LASTEXITCODE)" }

Write-Host ""
Write-Host "Done. Open Plugins (插件) -> Installed plugins (已安装插件) to see, toggle or remove 'Theme Triptych'."
Write-Host "Switch themes in Settings -> General -> Preferences -> 外观主题 / Theme."
