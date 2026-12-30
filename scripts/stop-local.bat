@echo off
rem Daily Fret 本地停止器：优雅关闭 3000 端口上的服务器。
rem 不要用 taskkill /F 强杀，PGlite 需要正常退出才能把数据库日志写完整，
rem 强杀会导致 .pglite 损坏（修复工具见 scripts/pglite-resetwal.mjs）。

set "PID="
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do (
  if not defined PID set "PID=%%a"
)

if not defined PID (
  echo 服务器没有在运行。
  exit /b 0
)

taskkill /PID %PID% /T >nul 2>&1
echo 已发送关闭信号 (PID %PID%)。
