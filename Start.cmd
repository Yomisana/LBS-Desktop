@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 goto :missing
where pnpm >nul 2>&1
if errorlevel 1 goto :missing
if not exist "node_modules\.bin\electron.cmd" (
  call pnpm install --frozen-lockfile
  if errorlevel 1 goto :failed
)
call pnpm start
if errorlevel 1 goto :failed
exit /b 0
:missing
echo Please install Node.js 24 LTS or newer and pnpm. See README.md.
:failed
pause
exit /b 1
