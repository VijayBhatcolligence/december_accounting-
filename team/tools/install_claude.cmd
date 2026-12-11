@echo off
rem Copies the team's Claude Code files from _claude\ into .claude\ (Claude Code reads only .claude\).
rem Run once from Explorer (double-click) or a terminal, and again after any change in _claude\. Safe to run twice.
cd /d "%~dp0..\.."
if not exist .claude mkdir .claude
xcopy /E /I /Y "_claude\agents" ".claude\agents" >nul
xcopy /E /I /Y "_claude\skills" ".claude\skills" >nul
xcopy /E /I /Y "_claude\hooks"  ".claude\hooks"  >nul
rem _claude\settings.json is the source: it replaces .claude\settings.json (the old one is kept as settings.json.bak)
if exist ".claude\settings.json" copy /Y ".claude\settings.json" ".claude\settings.json.bak" >nul
copy /Y "_claude\settings.json" ".claude\settings.json" >nul
echo Installed into %CD%\.claude :
dir /B ".claude\agents"
echo.
echo Next: start the board with  node team\board\serve.js  and Claude Code with  claude  (see team\README.md).
pause
