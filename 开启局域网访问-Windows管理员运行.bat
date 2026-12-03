@echo off
chcp 65001 >nul
echo ==================================================
echo   圣诞奇境 · 局域网一键放行防火墙并启动 (纯 HTTP)
echo ==================================================
echo.
echo [1/3] 正在放行 Windows 防火墙 TCP 5173 / 4173 端口...
netsh advfirewall firewall delete rule name="ChristmasWonderland-5173" >nul 2>&1
netsh advfirewall firewall delete rule name="ChristmasWonderland-4173" >nul 2>&1
netsh advfirewall firewall add rule name="ChristmasWonderland-5173" dir=in action=allow protocol=TCP localport=5173 >nul 2>&1
netsh advfirewall firewall add rule name="ChristmasWonderland-4173" dir=in action=allow protocol=TCP localport=4173 >nul 2>&1
if %errorlevel%==0 (
  echo [OK] 防火墙端口 5173 / 4173 已放行！
) else (
  echo [提示] 请右键此脚本选择「以管理员身份运行」以自动放行防火墙端口。
)
echo.
echo [2/3] 本机局域网访问地址：
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do echo       http://%%a:5173/
echo.
echo [3/3] 正在启动 Vite 局域网服务...
if not exist node_modules (
  call npm install
)
call npm run dev
pause
