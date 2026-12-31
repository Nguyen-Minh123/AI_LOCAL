$ErrorActionPreference = "Stop"
$ideDir = Split-Path -Parent $PSScriptRoot
$root   = Split-Path -Parent $ideDir
$csc    = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) { throw "Khong tim thay trinh bien dich .NET csc.exe" }

$outExe = Join-Path $root "MinhPhe_Studio.exe"
$srcCs  = Join-Path $PSScriptRoot "Program.cs"
$ico    = Join-Path $ideDir "public\minhphe.ico"

# If the current launcher binary is locked by a running window, move it aside to System\Temp
if (Test-Path $outExe) {
    try {
        [System.IO.File]::OpenWrite($outExe).Close()
    } catch {
        $tmpDir = Join-Path $root "System\Temp"
        New-Item -ItemType Directory -Force -Path $tmpDir | Out-Null
        $oldExe = Join-Path $tmpDir "MinhPhe_Studio_old_$(Get-Date -Format 'yyyyMMdd_HHmmss').exe"
        Move-Item -Force $outExe $oldExe
    }
}

& $csc /nologo /optimize+ /target:winexe /win32icon:"$ico" /r:System.Windows.Forms.dll /out:"$outExe" "$srcCs"
if ($LASTEXITCODE -ne 0) { throw "Bien dich that bai voi ma loi $LASTEXITCODE" }
Write-Host "Da bien dich thanh cong: $outExe ($((Get-Item $outExe).Length) bytes)" -ForegroundColor Green
