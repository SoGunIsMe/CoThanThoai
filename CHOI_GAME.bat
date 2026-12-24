@echo off
rem File nay chi dung chu khong dau: cmd doc sai chu co dau trong file .bat
chcp 65001 >nul
title Co Than Thoai - giu cua so nay mo
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
rem Mo trinh duyet sau 2 giay, khi server da san sang
start "" /min cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:7788"
node server.js 7788
pause
exit /b 0

:nonode
echo May chua co Node.js. Tai ban LTS tai https://nodejs.org roi chay lai file nay.
pause
exit /b 1
