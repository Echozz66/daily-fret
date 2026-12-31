@echo off
rem Daily Fret 本地启动器：服务器没在跑就先启动，然后打开页面。
rem 桌面快捷方式指向本脚本，作为日常练琴的唯一入口。
cd /d "%~dp0\.."

netstat -ano | findstr ":3000" | findstr "LISTENING" >nul
if errorlevel 1 (
  start "Daily Fret Server" /min cmd /c "npx next start -p 3000"
  :wait
  timeout /t 2 /nobreak >nul
  netstat -ano | findstr ":3000" | findstr "LISTENING" >nul
  if errorlevel 1 goto wait
)

start "" "http://localhost:3000"
