@echo off
rem Starts the Tally maker on this PC: installs packages the first time, starts its PostgreSQL, migrates, runs server + screens.
cd /d "%~dp0"
if not exist node_modules (
  echo Installing packages, first time only...
  call npm install || goto :fail
)
call npm run db:local init || goto :fail
call npm run db:migrate || goto :fail
echo.
echo Screens: http://localhost:5180   Server: http://localhost:4100   (close this window to stop)
call npm run dev
goto :eof
:fail
echo.
echo Something failed above. Keep this window open and tell Claude what it says.
pause
