@echo off
chcp 65001 >nul
title TAT TAT CA AI & GIAI PHONG RAM / GPU RTX 5060
echo Dang tat toan bo tien trinh AI cuc bo de giai phong 100%% RAM va VRAM RTX 5060...
taskkill /F /IM ollama.exe >nul 2>&1
taskkill /F /IM ollama_llama_server.exe >nul 2>&1
taskkill /F /IM sd-cli.exe >nul 2>&1
taskkill /F /IM sd-server.exe >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr "127.0.0.1:3080" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
echo.
echo [HOAN TAT] Da tat toan bo AI chay ngam va giai phong bo nho card RTX 5060!
timeout /t 3
