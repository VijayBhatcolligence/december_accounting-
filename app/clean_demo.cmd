@echo off
cd /d "%~dp0"
echo Removing the demo runs (databases tally_maker_a1, tally_maker_a2; main database reset to empty)...
call npm run db:clean-demo
echo.
pause
