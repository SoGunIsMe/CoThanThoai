@echo off
%SystemRoot%\System32\whoami.exe /groups | %SystemRoot%\System32\find.exe "S-1-16-12288" >nul
if not errorlevel 1 goto run
echo Can quyen quan tri, hay bam Yes o cua so sap hien ra.
powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
exit /b

:run
netsh advfirewall firewall delete rule name="Co Than Thoai 7788" >nul 2>nul
echo Da dong cong 7788.
pause
