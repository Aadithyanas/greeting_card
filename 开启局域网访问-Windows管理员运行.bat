@echo off
chcp 65001 >nul
echo ==================================================
echo   Christmas Wonderland · LAN Firewall & Dev Launcher
echo ==================================================
echo.
echo [1/3] Opening Windows Firewall TCP ports 5173 / 4173...
netsh advfirewall firewall delete rule name="ChristmasWonderland-5173" >nul 2>&1
netsh advfirewall firewall delete rule name="ChristmasWonderland-4173" >nul 2>&1
netsh advfirewall firewall add rule name="ChristmasWonderland-5173" dir=in action=allow protocol=TCP localport=5173 >nul 2>&1
netsh advfirewall firewall add rule name="ChristmasWonderland-4173" dir=in action=allow protocol=TCP localport=4173 >nul 2>&1
if %errorlevel%==0 (
  echo [OK] Firewall ports 5173 / 4173 opened!
) else (
  echo [Tip] Right-click this script and choose "Run as administrator" to configure the firewall automatically.
)
echo.
echo [2/3] Local network URL(s):
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do echo       http://%%a:5173/
echo.
echo [3/3] Starting Vite LAN dev server...
if not exist node_modules (
  call npm install
)
call npm run dev
pause
