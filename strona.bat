@echo off
cd /d "%~dp0"
python strona.py
if exist strona\index.html start "" "strona\index.html"
pause
