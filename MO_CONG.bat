@echo off
%SystemRoot%\System32\whoami.exe /groups | %SystemRoot%\System32\find.exe "S-1-16-12288" >nul
if not errorlevel 1 goto run
echo Can quyen quan tri, hay bam Yes o cua so sap hien ra.
powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
exit /b

:run
netsh advfirewall firewall delete rule name="Co Than Thoai 7788" >nul 2>nul
rem Chi cho may cung mang LAN/VPN vao dung cong 7788, khong mo ra internet
netsh advfirewall firewall add rule name="Co Than Thoai 7788" dir=in action=allow protocol=TCP localport=7788 remoteip=localsubnet,26.0.0.0/8,25.0.0.0/8,100.64.0.0/10 profile=any
if errorlevel 1 echo Khong mo duoc cong.
if not errorlevel 1 echo Da mo cong 7788 cho mang LAN va VPN.
pause
