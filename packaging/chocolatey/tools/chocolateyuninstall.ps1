$ErrorActionPreference = 'Stop'
$key = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\{8E661E0D-ECE5-43CF-9FF4-A4E8BC06690E}_is1'
$entry = Get-ItemProperty -LiteralPath $key -ErrorAction SilentlyContinue
if ($null -eq $entry) { return }

if ($entry.UninstallString -notmatch '^"(?<exe>[^"]+\\unins\d+\.exe)"(?:\s|$)') {
    throw 'The QuestarrNG installer did not register a recognized uninstall command.'
}
$file = $Matches.exe

# The Inno cleanup stops processes under the application directory. Run its
# own uninstaller from the Chocolatey tools directory so that it can finish.
$stage = Join-Path $PSScriptRoot ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage | Out-Null
$uninstallFiles = @($file, [IO.Path]::ChangeExtension($file, '.dat'), [IO.Path]::ChangeExtension($file, '.msg'))
try {
    foreach ($path in $uninstallFiles) {
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            Copy-Item -LiteralPath $path -Destination $stage
        }
    }
    $stagedExe = Join-Path $stage (Split-Path -Leaf $file)
    Uninstall-ChocolateyPackage -PackageName 'questarrng' -FileType 'exe' -File $stagedExe `
        -SilentArgs '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -ValidExitCodes @(0)
    if (Test-Path -LiteralPath $key) {
        throw 'The QuestarrNG uninstaller did not remove its installation registration.'
    }
    foreach ($path in $uninstallFiles) {
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            Remove-Item -LiteralPath $path -Force
        }
    }
} finally {
    Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
}
