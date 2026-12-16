@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo   正在启动恋爱记录网页（本地服务器 + 云端隧道）...
echo   保持这个窗口开着，链接才有效；关闭窗口即停止分享。
echo.
node launch.js
echo.
pause
