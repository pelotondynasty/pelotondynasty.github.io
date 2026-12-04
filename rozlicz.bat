@echo off
cd /d "%~dp0"
set /p W=Podaj wyscig (np. tour-de-pologne-2026): 
python rozlicz.py %W%
echo.
set /p OK=Wszystko sie zgadza? Zapisac i wyslac na Discord? (t/n): 
if /i "%OK%"=="t" python rozlicz.py %W% --zapisz --wyslij
if /i "%OK%"=="t" python tabela.py --wyslij
pause
