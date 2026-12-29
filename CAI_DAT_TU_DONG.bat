@echo off
chcp 65001 >nul
title CAI DAT TU DONG TRAM AI CUC BO OFFLINE
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0CAI_DAT_TU_DONG.ps1"
pause
