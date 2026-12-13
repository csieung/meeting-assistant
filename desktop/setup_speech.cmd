@echo off
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
where python >nul 2>&1
if errorlevel 1 (
  py -3 setup_speech.py
) else (
  python setup_speech.py
)
pause
