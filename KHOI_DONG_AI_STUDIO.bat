@echo off
chcp 65001 >nul
title TRAM AI CUC BO OFFLINE - D:\AI_Models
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

echo ====================================================================
echo   KHOI DONG TRAM AI CUC BO 100%% OFFLINE (KHONG CAN WI-FI)
echo   Luu tru doc lap tai: D:\AI_Models (Khong dung toi o C:)
echo ====================================================================
echo.

tasklist /FI "IMAGENAME eq ollama.exe" 2>NUL | find /I /N "ollama.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo [OK] Dong co AI Ollama da dang chay ngam.
) else (
    echo [1/2] Dang bat dong co AI GPU RTX 5060 ^(Ollama Portable^)...
    start "" /B "%AI_ROOT%\Runtime\ollama\ollama.exe" serve > "%AI_ROOT%\System\Logs\ollama_stdout.log" 2> "%AI_ROOT%\System\Logs\ollama_stderr.log"
    timeout /t 2 /nobreak >nul
)

echo [2/2] Dang mo Giao dien Web AI Studio tai http://127.0.0.1:3080 ...
start "" "http://127.0.0.1:3080"
echo.
echo LUU Y: Giu cua so nay mo trong khi su dung Web AI Studio.
echo Khi dung xong, ban chi can dong cua so nay hoac chay TAT_TAT_CA_AI.bat
echo.
node "%AI_ROOT%\Studio_Web_UI\server.js"
pause
