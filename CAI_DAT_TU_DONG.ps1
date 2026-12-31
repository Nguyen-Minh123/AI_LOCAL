$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$ide  = Join-Path $root "Antigravity_IDE"

Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "  CAI DAT TU DONG MINHPHE STUDIO (100% PORTABLE - KHONG DUNG O C)" -ForegroundColor Cyan
Write-Host "  Thu muc cai dat: $root" -ForegroundColor Cyan
Write-Host "====================================================================" -ForegroundColor Cyan

$dirs = @(
  "$root\Projects\Generated_Images",
  "$root\Kho_Du_Lieu_Models",
  "$root\Runtime\ollama",
  "$root\Runtime\sd_vulkan",
  "$root\System\Home\AppData\Local",
  "$root\System\Home\AppData\Roaming",
  "$root\System\Temp",
  "$root\System\Logs",
  "$root\System\npm_cache",
  "$root\System\electron_cache",
  "$root\System\ElectronData\screenshots"
)
foreach ($d in $dirs) { New-Item -ItemType Directory -Force -Path $d | Out-Null }

$env:USERPROFILE = "$root\System\Home"
$env:LOCALAPPDATA = "$root\System\Home\AppData\Local"
$env:APPDATA = "$root\System\Home\AppData\Roaming"
$env:TEMP = "$root\System\Temp"
$env:TMP = "$root\System\Temp"
$env:NPM_CONFIG_CACHE = "$root\System\npm_cache"
$env:ELECTRON_CACHE = "$root\System\electron_cache"
$env:OLLAMA_MODELS = "$root\Kho_Du_Lieu_Models"
$env:OLLAMA_HOST = "127.0.0.1:11434"
$env:OLLAMA_NUM_PARALLEL = "2"
$env:OLLAMA_MAX_LOADED_MODELS = "2"
$env:OLLAMA_CONTEXT_LENGTH = "16384"

# 1. Portable stable-diffusion.cpp (Vulkan)
if (-not (Test-Path "$root\Runtime\sd_vulkan\sd-cli.exe")) {
  Write-Host "`n[1/5] Dang tai dong co tao anh stable-diffusion.cpp (Vulkan GPU)..." -ForegroundColor Yellow
  $sdRel = Invoke-RestMethod -Uri "https://api.github.com/repos/leejet/stable-diffusion.cpp/releases/latest"
  $sdUrl = ($sdRel.assets | Where-Object { $_.name -match "win-vulkan-x64\.zip$" } | Select-Object -First 1).browser_download_url
  $sdZip = "$root\System\Temp\sd_vulkan.zip"
  curl.exe -L --fail --retry 5 -o $sdZip $sdUrl
  tar.exe -xf $sdZip -C "$root\Runtime\sd_vulkan"
  Remove-Item $sdZip -Force
} else {
  Write-Host "`n[1/5] Da co stable-diffusion.cpp Vulkan." -ForegroundColor Green
}

# 2. Portable Ollama (CUDA GPU)
$ollamaExe = "$root\Runtime\ollama\ollama.exe"
if (-not (Test-Path $ollamaExe)) {
  Write-Host "`n[2/5] Dang tai dong co Ollama Portable (Windows AMD64 CUDA)..." -ForegroundColor Yellow
  $olRel = Invoke-RestMethod -Uri "https://api.github.com/repos/ollama/ollama/releases/latest"
  $olUrl = ($olRel.assets | Where-Object { $_.name -eq "ollama-windows-amd64.zip" } | Select-Object -First 1).browser_download_url
  $olZip = "$root\System\Temp\ollama-windows-amd64.zip"
  curl.exe -L --fail --retry 5 -o $olZip $olUrl
  tar.exe -xf $olZip -C "$root\Runtime\ollama"
  Remove-Item $olZip -Force
} else {
  Write-Host "`n[2/5] Da co Ollama Portable." -ForegroundColor Green
}

# 3. Pull categorized open-source LLMs
Write-Host "`n[3/5] Dang khoi dong Ollama cuc bo va tai cac mo hinh AI ma nguon mo..." -ForegroundColor Yellow
$proc = Start-Process -FilePath $ollamaExe -ArgumentList "serve" -WindowStyle Hidden -PassThru
Start-Sleep -Seconds 3

$models = @(
  "qwen2.5-coder:7b",
  "qwen2.5-coder:1.5b",
  "nomic-embed-text",
  "deepseek-r1:8b",
  "qwen3.5:4b",
  "gemma4:e4b",
  "qwen2.5-coder:14b"
)

try {
  foreach ($m in $models) {
    Write-Host ">>> Dang tai $m ..." -ForegroundColor Cyan
    & $ollamaExe pull $m
  }
  Write-Host ">>> Tao cau hinh chuyen sau cho Game 2D/3D va Full-Stack Web/App..." -ForegroundColor Cyan
  & $ollamaExe create coder-game-2d3d:7b -f "$ide\config\Modelfile.GameDev"
  & $ollamaExe create coder-web-app:7b -f "$ide\config\Modelfile.WebApp"
} finally {
  if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
}

# 4. Download DreamShaper 8 offline image model
$sdModel = "$root\Kho_Du_Lieu_Models\DreamShaper_8_pruned.safetensors"
if (-not (Test-Path $sdModel)) {
  Write-Host "`n[4/5] Dang tai mo hinh tao hinh anh DreamShaper 8 (~2.1 GB)..." -ForegroundColor Yellow
  curl.exe -L --fail --retry 5 --retry-delay 3 -C - -o $sdModel "https://huggingface.co/Lykon/DreamShaper/resolve/main/DreamShaper_8_pruned.safetensors"
} else {
  Write-Host "`n[4/5] Da co DreamShaper_8_pruned.safetensors." -ForegroundColor Green
}

# 5. Build Antigravity App (Electron + React + Vite) and native launcher
if (-not (Test-Path "$ide\node_modules\electron\dist\electron.exe")) {
  Write-Host "`n[5/5] Dang cai dat dependencies va build Antigravity_IDE..." -ForegroundColor Yellow
  Push-Location $ide
  npm.cmd install --no-audit --no-fund
  node node_modules/electron/install.js
  node node_modules/esbuild/install.js
  npm.cmd run build
  Pop-Location
} elseif (-not (Test-Path "$ide\dist\index.html")) {
  Push-Location $ide
  npm.cmd run build
  Pop-Location
}

if (Test-Path "$ide\launcher\build_app.ps1") {
  & "$ide\launcher\build_app.ps1"
}

Write-Host "`n[HOAN TAT] Hay mo MinhPhe_Studio.exe de bat dau su dung 100% Offline!" -ForegroundColor Green
