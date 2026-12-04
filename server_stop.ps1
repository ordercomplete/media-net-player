$ErrorActionPreference = "SilentlyContinue"
$conns = Get-NetTCPConnection -LocalPort 8090 -State Listen
if (-not $conns) { Write-Output "none"; exit 0 }
$killed = 0
foreach ($c in ($conns | Select-Object -ExpandProperty OwningProcess | Sort-Object -Unique)) {
    $p = Get-Process -Id $c
    if ($p -and $p.ProcessName -like "python*") { Stop-Process -Id $c -Force; $killed++ }
    else { Write-Output ("skip|" + $p.ProcessName); exit 0 }
}
Start-Sleep -Seconds 1
Write-Output ("ok|" + $killed)
