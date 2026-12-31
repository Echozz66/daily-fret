$ws = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$s = $ws.CreateShortcut((Join-Path $desktop 'Daily Fret.lnk'))
$s.TargetPath = 'C:\Users\chen-\Code Project\daily-fret\scripts\start-local.bat'
$s.WorkingDirectory = 'C:\Users\chen-\Code Project\daily-fret'
$s.IconLocation = 'C:\Users\chen-\Code Project\daily-fret\public\apple-icon.png'
$s.Description = 'Daily Fret 练琴'
$s.Save()
Write-Output "created: $(Join-Path $desktop 'Daily Fret.lnk')"
