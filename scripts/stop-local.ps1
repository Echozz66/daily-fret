# Stop the local Daily Fret server gracefully by sending Ctrl+C to the
# process listening on port 3000. Never force-kill: PGlite must flush its
# WAL on exit, a hard kill can corrupt .pglite (repair: scripts/pglite-resetwal.mjs).
$ErrorActionPreference = 'Stop'

$line = netstat -ano | Select-String ':3000\s' | Select-String 'LISTENING' | Select-Object -First 1
if (-not $line) {
  Write-Host 'Server is not running.'
  exit 0
}
$serverPid = [int](($line -split '\s+')[-1])

Add-Type -Namespace Win32 -Name ConsoleCtrl -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("kernel32.dll")] public static extern bool FreeConsole();
[System.Runtime.InteropServices.DllImport("kernel32.dll")] public static extern bool AttachConsole(uint pid);
[System.Runtime.InteropServices.DllImport("kernel32.dll")] public static extern bool GenerateConsoleCtrlEvent(uint evt, uint group);
[System.Runtime.InteropServices.DllImport("kernel32.dll")] public static extern bool SetConsoleCtrlHandler(System.IntPtr h, bool add);
'@

# Ignore the event in this PowerShell process, then deliver Ctrl+C to the
# console that owns the server process.
[Win32.ConsoleCtrl]::SetConsoleCtrlHandler([IntPtr]::Zero, $true) | Out-Null
[Win32.ConsoleCtrl]::FreeConsole() | Out-Null
[Win32.ConsoleCtrl]::AttachConsole([uint32]$serverPid) | Out-Null
[Win32.ConsoleCtrl]::GenerateConsoleCtrlEvent(0, 0) | Out-Null

Write-Host "Sent Ctrl+C to PID $serverPid, waiting..."
for ($i = 0; $i -lt 15; $i++) {
  Start-Sleep -Seconds 1
  $still = netstat -ano | Select-String ':3000\s' | Select-String 'LISTENING'
  if (-not $still) {
    Write-Host 'Server stopped.'
    exit 0
  }
}
Write-Host 'Not stopped within 15s; close the "Daily Fret Server" console window manually.'
exit 1
