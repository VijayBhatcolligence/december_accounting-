@echo off
rem Starts the Tally maker on this PC: screens + our thin server. No database of ours: everything is read from and written to
rem Aryan's engine (with the P&C routes it carries). Set ENGINE_URL in app\.env (for example http://localhost:8000);
rem without it, the engine's TEST DOUBLE is used (ENGINE_STANDIN=on): fine for the screens, not the real engine.
cd /d "%~dp0"
if not exist node_modules (
  echo Installing packages, first time only...
  call npm install || goto :fail
)
findstr /b "ENGINE_URL=" .env >nul 2>&1 || set ENGINE_STANDIN=on
echo.
echo Screens: http://localhost:5180   Server: http://localhost:4100   (close this window to stop)
call npm run dev
goto :eof
:fail
echo.
echo Something failed above. Keep this window open and tell Claude what it says.
pause
