@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0hvl-engine\serve.ps1" -Open Game
if errorlevel 1 pause
