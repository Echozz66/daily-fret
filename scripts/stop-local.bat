@echo off
rem Stop the local Daily Fret server gracefully (sends Ctrl+C, never force-kill).
rem See scripts/stop-local.ps1 for details.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-local.ps1"
