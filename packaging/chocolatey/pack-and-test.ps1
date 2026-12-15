param(
    [Parameter(Mandatory)] [string]$ReleaseTag,
    [Parameter(Mandatory)] [string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$repository = 'snapetech-org/QuestarrNG'
$packageId = 'questarrng'
if ($ReleaseTag -notmatch '^v([0-9]+\.[0-9]+\.[0-9]+)$') {
    throw 'QuestarrNG requires a stable vMAJOR.MINOR.PATCH release tag.'
}
$version = $Matches[1]
$assetName = "QuestarrSetup-$version-windows-x64.exe"
$checksumAsset = "$assetName.sha256"

git merge-base --is-ancestor "refs/tags/$ReleaseTag" refs/remotes/origin/main
if ($LASTEXITCODE -ne 0) { throw "$ReleaseTag must point to a commit on main." }

$releaseJson = gh api "repos/$repository/releases/tags/$ReleaseTag"
if ($LASTEXITCODE -ne 0) { throw "Could not load GitHub release $ReleaseTag." }
$release = $releaseJson | ConvertFrom-Json
if ($release.tag_name -cne $ReleaseTag -or $release.draft -or $release.prerelease -or -not $release.published_at) {
    throw 'Chocolatey packaging requires the exact published stable release.'
}
$assets = @($release.assets | Where-Object { $_.name -ceq $assetName -and $_.state -eq 'uploaded' })
if ($assets.Count -ne 1 -or $assets[0].size -le 0 -or $assets[0].size -gt 190000000) {
    throw "Expected exactly one $assetName within the 190000000-byte payload budget."
}
$assetUrl = "https://github.com/$repository/releases/download/$ReleaseTag/$assetName"
$digest = [regex]::Match([string]$assets[0].digest, '^sha256:([0-9a-f]{64})$')
if ($assets[0].browser_download_url -ne $assetUrl -or -not $digest.Success) {
    throw "Missing official download URL or SHA-256 digest for $assetName."
}
$checksum = $digest.Groups[1].Value
if ($checksum -match '^0{64}$') { throw "Invalid SHA-256 digest for $assetName." }
$sums = gh release download $ReleaseTag --repo $repository --pattern $checksumAsset --output -
if ($LASTEXITCODE -ne 0) { throw "Failed to download $checksumAsset." }
$checksumPattern = '^(?<hash>[0-9a-fA-F]{64})\s+\*?' + [regex]::Escape($assetName) + '\s*$'
$checks = @($sums | Select-String -Pattern $checksumPattern)
if ($checks.Count -ne 1 -or $checks[0].Matches[0].Groups['hash'].Value -ne $checksum) {
    throw "The published checksum and GitHub digest disagree for $assetName."
}

$stage = Join-Path $OutputDirectory 'stage'
$tools = Join-Path $stage 'tools'
New-Item -ItemType Directory -Path $tools -Force | Out-Null
$notesUrl = "https://github.com/$repository/releases/tag/$ReleaseTag"
$nuspec = Join-Path $stage "$packageId.nuspec"
$template = Get-Content -LiteralPath (Join-Path $PSScriptRoot "$packageId.nuspec.in") -Raw
Set-Content -LiteralPath $nuspec -Value ($template.Replace('__PACKAGE_VERSION__', $version).Replace('__RELEASE_NOTES__', $notesUrl)) -Encoding utf8NoBOM
$installer = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'tools/chocolateyinstall.ps1.in') -Raw
Set-Content -LiteralPath (Join-Path $tools 'chocolateyinstall.ps1') -Value ($installer.Replace('__ASSET_URL__', $assetUrl).Replace('__ASSET_SHA256__', $checksum)) -Encoding utf8NoBOM
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'tools/chocolateyuninstall.ps1') -Destination $tools

choco pack $nuspec --outputdirectory $OutputDirectory
if ($LASTEXITCODE -ne 0) { throw "Chocolatey failed to pack $packageId." }
$packageFile = Join-Path $OutputDirectory "$packageId.$version.nupkg"
$zip = [IO.Compression.ZipFile]::OpenRead($packageFile)
try {
    $reader = [IO.StreamReader]::new($zip.GetEntry("$packageId.nuspec").Open())
    try { [xml]$packed = $reader.ReadToEnd() } finally { $reader.Dispose() }
    $reader = [IO.StreamReader]::new($zip.GetEntry('tools/chocolateyinstall.ps1').Open())
    try { $install = $reader.ReadToEnd() } finally { $reader.Dispose() }
} finally {
    $zip.Dispose()
}
$metadata = $packed.package.metadata
if ($metadata.id -ne $packageId -or $metadata.version -ne $version -or
    $metadata.releaseNotes -ne $notesUrl -or $metadata.iconUrl -notlike 'https://cdn.jsdelivr.net/*' -or
    $metadata.projectSourceUrl -ne "$($metadata.projectUrl)/tree/main" -or
    -not $install.Contains($assetUrl) -or -not $install.Contains($checksum)) {
    throw 'The packed Chocolatey metadata and installer must match the release.'
}

choco install $packageId --version $version --source $OutputDirectory --yes --no-progress
if ($LASTEXITCODE -ne 0) { throw "Chocolatey failed to install $packageId." }
$service = Get-Service -Name 'Questarr' -ErrorAction Stop
$service.WaitForStatus('Running', [TimeSpan]::FromSeconds(90))
$ready = $false
for ($attempt = 0; $attempt -lt 30; $attempt++) {
    try {
        $response = Invoke-WebRequest -Uri 'http://127.0.0.1:5000/api/health' -TimeoutSec 3
        if ($response.StatusCode -eq 200) { $ready = $true; break }
    } catch { }
    Start-Sleep -Seconds 2
}
if (-not $ready) {
    $log = Join-Path $env:ProgramData 'Questarr/logs/questarr.log'
    $errorCodes = Get-Content -LiteralPath $log -Tail 80 -ErrorAction SilentlyContinue |
        Select-String -Pattern '\b(EACCES|EPERM|EADDRINUSE|ENOENT|MODULE_NOT_FOUND|ERR_[A-Z_]+|SQLITE_[A-Z_]+)\b' -AllMatches |
        ForEach-Object { $_.Matches.Value } | Sort-Object -Unique
    Write-Host "Questarr service status: $((Get-Service -Name 'Questarr').Status); startup error codes: $($errorCodes -join ', ')"
    throw 'The installed Questarr service did not answer its health endpoint.'
}
$serviceKey = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\{8E661E0D-ECE5-43CF-9FF4-A4E8BC06690E}_is1'
$registered = Get-ItemProperty -LiteralPath $serviceKey
$installedExe = Join-Path $registered.InstallLocation 'Questarr.Service.exe'
if (-not (Test-Path -LiteralPath $installedExe -PathType Leaf)) {
    throw 'The registered QuestarrNG installation did not contain the Windows service host.'
}
$marker = Join-Path $env:ProgramData 'Questarr/data/chocolatey-preserve-data.test'
Set-Content -LiteralPath $marker -Value 'preserve'

choco uninstall $packageId --yes --no-progress
if ($LASTEXITCODE -ne 0) { throw "Chocolatey failed to uninstall $packageId." }
if ((Get-Service -Name 'Questarr' -ErrorAction SilentlyContinue) -or
    (Test-Path -LiteralPath $installedExe) -or
    -not (Test-Path -LiteralPath $marker)) {
    throw 'QuestarrNG uninstall must remove the service and preserve application data.'
}
Remove-Item -LiteralPath $marker
