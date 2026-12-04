$ErrorActionPreference = "SilentlyContinue"
$base = Split-Path -Parent $MyInvocation.MyCommand.Path
$c = Get-NetTCPConnection -LocalPort 8090 -State Listen
if ($c) { Write-Output ("already|" + $c[0].OwningProcess); exit 0 }
Start-Process -WindowStyle Hidden -FilePath "wscript.exe" -ArgumentList ('"' + $base + '\run_hidden.vbs"')
Start-Sleep -Seconds 10
$c = Get-NetTCPConnection -LocalPort 8090 -State Listen
if ($c) { Write-Output ("ok|" + $c[0].OwningProcess) } else { Write-Output "fail" }
