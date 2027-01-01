@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24 LTS or newer from https://nodejs.org/
  pause
  exit /b 1
)
if "%~1"=="" (
  node tools\recover.cjs
) else (
  node tools\recover.cjs "%~f1"
)
if errorlevel 1 (
  echo See docs/recovery.md for the 7-Zip requirement and offline instructions.
  pause
  exit /b 1
)
start "" "%CD%\recovered"
pause
