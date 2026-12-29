@echo off
chcp 65001 >nul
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
echo Dang mo Chuyen gia Lam Game 2D va 3D (Unity / Godot / Unreal / Shader)... Go /bye de thoat.
"%AI_ROOT%\Runtime\ollama\ollama.exe" run coder-game-2d3d:7b
