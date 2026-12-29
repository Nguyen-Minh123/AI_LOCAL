@echo off
chcp 65001 >nul
title CHAT NHANH TRONG TERMINAL - D:\AI_Models
set "AI_ROOT=D:\AI_Models"
set "USERPROFILE=%AI_ROOT%\System\Home"
set "HOMEDRIVE=D:"
set "HOMEPATH=\AI_Models\System\Home"
set "LOCALAPPDATA=%AI_ROOT%\System\Home\AppData\Local"
set "APPDATA=%AI_ROOT%\System\Home\AppData\Roaming"
set "TEMP=%AI_ROOT%\System\Temp"
set "TMP=%AI_ROOT%\System\Temp"
set "OLLAMA_MODELS=%AI_ROOT%\Kho_Du_Lieu_Models"
set "OLLAMA_HOST=127.0.0.1:11434"

tasklist /FI "IMAGENAME eq ollama.exe" 2>NUL | find /I /N "ollama.exe">NUL
if not "%ERRORLEVEL%"=="0" (
    start "" /B "%AI_ROOT%\Runtime\ollama\ollama.exe" serve > "%AI_ROOT%\System\Logs\ollama_stdout.log" 2> "%AI_ROOT%\System\Logs\ollama_stderr.log"
    timeout /t 2 /nobreak >nul
)

:menu
cls
echo ========================================================================
echo   CHON MO HINH AI CHAY TRUC TIEP TRONG TERMINAL (100%% OFFLINE)
echo ========================================================================
echo   [NHOM 1 - CHUYEN LAP TRINH DU AN LON: WEB / APP / GAME 2D-3D]
echo     1. Chuyen gia Code Da nang Toc do cao   (qwen2.5-coder:7b)
echo     2. Chuyen gia Lam Game 2D va 3D         (coder-game-2d3d:7b)
echo     3. Chuyen gia Full-Stack Web va App     (coder-web-app:7b)
echo     4. Kien truc su Du an lon 14B           (qwen2.5-coder:14b)
echo.
echo   [NHOM 2 - PHAN TICH, SUY LUAN SAU VA THUAT TOAN]
echo     5. Chuyen gia Suy luan va Debug kho     (deepseek-r1:8b)
echo.
echo   [NHOM 3 - TRO LY DA NANG TIENG VIET VA LEN Y TUONG]
echo     6. Qwen 3.5 Multimodal 4B               (qwen3.5:4b)
echo     7. Google Gemma 4 E4B                   (gemma4:e4b)
echo.
echo     0. Thoat
echo ========================================================================
echo   (Trong khi chat: go /bye de quay lai menu)
echo.
set /p choice="Nhap so thu tu mo hinh ban muon dung (0-7): "

if "%choice%"=="1" "%AI_ROOT%\Runtime\ollama\ollama.exe" run qwen2.5-coder:7b
if "%choice%"=="2" "%AI_ROOT%\Runtime\ollama\ollama.exe" run coder-game-2d3d:7b
if "%choice%"=="3" "%AI_ROOT%\Runtime\ollama\ollama.exe" run coder-web-app:7b
if "%choice%"=="4" "%AI_ROOT%\Runtime\ollama\ollama.exe" run qwen2.5-coder:14b
if "%choice%"=="5" "%AI_ROOT%\Runtime\ollama\ollama.exe" run deepseek-r1:8b
if "%choice%"=="6" "%AI_ROOT%\Runtime\ollama\ollama.exe" run qwen3.5:4b
if "%choice%"=="7" "%AI_ROOT%\Runtime\ollama\ollama.exe" run gemma4:e4b
if "%choice%"=="0" exit /b 0
goto menu
