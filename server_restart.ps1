$ErrorActionPreference = "SilentlyContinue"
$base = Split-Path -Parent $MyInvocation.MyCommand.Path
$r1 = & (Join-Path $base "server_stop.ps1")
$r2 = & (Join-Path $base "server_start.ps1")
Write-Output ("restart|" + $r1 + "|" + $r2)
