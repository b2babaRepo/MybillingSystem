# Builds the portal helper and packs it with Velopack: a per-user installer (no admin rights) and the files the
# helper checks for updates at <app address>/helper/updates. Needs the vpk tool once: dotnet tool install -g vpk
param(
    [Parameter(Mandatory = $true)][string]$Version,   # for example 0.1.0; each release must be higher than the last
    [string]$Out = "$PSScriptRoot\releases"
)
$ErrorActionPreference = 'Stop'
$publish = "$PSScriptRoot\publish"
if (Test-Path $publish) { Remove-Item -Recurse -Force $publish }
dotnet publish "$PSScriptRoot\src\GroceryKhata.Helper\GroceryKhata.Helper.csproj" -c Release -r win-x64 --self-contained -p:Version=$Version -o $publish
if ($LASTEXITCODE -ne 0) { throw 'Publish failed.' }
$sign = @()
if ($AzureSignFile) { $sign = @('--azureTrustedSignFile', $AzureSignFile) }
elseif ($SignParams) { $sign = @('--signParams', $SignParams) }
else { Write-Warning 'Not signed: Windows will show "unrecognised app" and some antivirus may block it. Do not give this build to dealers.' }
vpk pack --packId GroceryKhata.PortalHelper --packVersion $Version --packDir $publish --mainExe PortalHelper.exe --packTitle 'Portal helper' --outputDir $Out @sign
if ($LASTEXITCODE -ne 0) { throw 'Pack failed.' }
Write-Host "Done. Upload everything in $Out to the server's /helper/updates folder; give dealers GroceryKhata.PortalHelper-win-Setup.exe."
