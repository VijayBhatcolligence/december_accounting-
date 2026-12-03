@echo off
cd /d "%~dp0"
echo Capturing what TallyPrime stored (company loaded in Tally) and comparing with our app...
node tools\tally_capture.mjs "Sahyadri Hydraulics Pvt Ltd"
echo.
pause
