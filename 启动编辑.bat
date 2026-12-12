@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
node -e "process.exit(Number(process.versions.node.split('.')[0]) < 22 ? 1 : 0)" >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22 or newer, then open this launcher again.
  popd
  pause
  exit /b 1
)
node tools\launch.mjs
set "result=%errorlevel%"
popd
if not "%result%"=="0" pause
exit /b %result%
