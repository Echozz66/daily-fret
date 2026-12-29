$ErrorActionPreference = "SilentlyContinue"
$proj = "C:\Users\chen-\Code Project\daily-fret"
$node = "C:\Users\chen-\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
$url = "http://127.0.0.1:3002/"
$up = $false
try {
  $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 $url
  if ($r.StatusCode -ge 200) { $up = $true }
} catch {}
if (-not $up) {
  Start-Process -FilePath $node -ArgumentList "node_modules\next\dist\bin\next","start","-p","3002" -WorkingDirectory $proj -WindowStyle Hidden
  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    try {
      $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 $url
      if ($r.StatusCode -ge 200) { $up = $true; break }
    } catch {}
  }
}
Start-Process $url
