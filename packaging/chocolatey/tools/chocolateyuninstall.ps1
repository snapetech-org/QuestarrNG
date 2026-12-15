$ErrorActionPreference = 'Stop'
$key = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\{8E661E0D-ECE5-43CF-9FF4-A4E8BC06690E}_is1'
$entry = Get-ItemProperty -LiteralPath $key -ErrorAction SilentlyContinue
if ($null -eq $entry) { return }

if ($entry.UninstallString -notmatch '^"(?<exe>[^"]+\\unins\d+\.exe)"(?:\s|$)') {
    throw 'The QuestarrNG installer did not register a recognized uninstall command.'
}
$file = $Matches.exe
Uninstall-ChocolateyPackage -PackageName 'questarrng' -FileType 'exe' -File $file `
    -SilentArgs '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -ValidExitCodes @(0)
