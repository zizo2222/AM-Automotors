@echo off
cd /d "%~dp0"
py --version >nul 2>&1
if errorlevel 1 (
  echo Python was not found. Install Python from python.org, then run this again.
  pause
  exit /b
)
start "" http://localhost:8117/manage.html
echo Manage running at http://localhost:8117/manage.html - keep this window open.
py -m http.server 8117
