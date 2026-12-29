@echo off
chcp 65001 >nul
set "AI_ROOT=D:\AI_Models"
set "TEMP=%AI_ROOT%\System\Temp"
set "TMP=%AI_ROOT%\System\Temp"
echo ====================================================================
echo   CONG CU VE ANH OFFLINE NHANH BANG CARD RTX 5060 (DreamShaper 8)
echo ====================================================================
set /p prompt="Nhap mo ta anh bang tieng Anh (VD: 2d pixel art fantasy sword icon): "
if "%prompt%"=="" set "prompt=fantasy game potion bottle icon, glowing blue crystal, dark background, detailed"
set "outfile=%AI_ROOT%\04_Mo_Hinh_Tao_Hinh_Anh_Game_Web\Output_Images\CLI_%RANDOM%.png"
"%AI_ROOT%\Runtime\sd_vulkan\sd-cli.exe" -m "%AI_ROOT%\04_Mo_Hinh_Tao_Hinh_Anh_Game_Web\DreamShaper_8_pruned.safetensors" -p "%prompt%" -n "blurry, low quality, watermark, text, ugly" -W 512 -H 512 --steps 20 --vae-tiling -o "%outfile%"
echo.
echo Da luu anh tai: %outfile%
start "" "%outfile%"
pause
