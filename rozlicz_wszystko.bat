@echo off
cd /d "%~dp0"
python rozlicz_wszystko.py
echo.
set /p OK=Zapisac i wyslac na Discord wszystkie powyzsze? (t/n): 
if /i "%OK%"=="t" python rozlicz_wszystko.py --zapisz --wyslij
if /i "%OK%"=="t" python tabela.py --wyslij
pause
