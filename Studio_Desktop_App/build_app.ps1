$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) { throw "Khong tim thay trinh bien dich .NET csc.exe" }

$outExe = Join-Path $root "MinhPhe_Studio.exe"
$srcCs  = Join-Path $PSScriptRoot "Program.cs"
$ico    = Join-Path $root "Studio_Web_UI\minhphe.ico"

& $csc /nologo /optimize+ /target:winexe /win32icon:"$ico" /r:System.Windows.Forms.dll /out:"$outExe" "$srcCs"
if ($LASTEXITCODE -ne 0) { throw "Bien dich that bai voi ma loi $LASTEXITCODE" }
Write-Host "Da bien dich thanh cong: $outExe ($((Get-Item $outExe).Length) bytes)" -ForegroundColor Green
