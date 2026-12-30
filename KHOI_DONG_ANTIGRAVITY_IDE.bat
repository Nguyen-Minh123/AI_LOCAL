@echo off
chcp 65001 >nul
set ROOT=D:\AI_Models
set USERPROFILE=%ROOT%\System\Home
set LOCALAPPDATA=%ROOT%\System\Home\AppData\Local
set APPDATA=%ROOT%\System\Home\AppData\Roaming
set TEMP=%ROOT%\System\Temp
set TMP=%ROOT%\System\Temp
set OLLAMA_MODELS=%ROOT%\Kho_Du_Lieu_Models
set OLLAMA_HOST=127.0.0.1:11434

if not exist "%ROOT%\Antigravity_IDE\dist\index.html" (
    echo [MinhPhe studio] Building Antigravity IDE...
    pushd "%ROOT%\Antigravity_IDE"
    call npm.cmd run build
    popd
)

start "" "%ROOT%\Antigravity_IDE\node_modules\electron\dist\electron.exe" "%ROOT%\Antigravity_IDE"
