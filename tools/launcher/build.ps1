# Mengompilasi DUA peluncur 1-klik di folder project (compiler C# bawaan Windows, .NET Framework 4):
#   "L'Incorruptible.exe"        → aplikasi jendela Electron + splash   (Launcher.cs)
#   "L'Incorruptible (Edge).exe" → jendela Microsoft Edge mode --app    (LauncherEdge.cs)
# Jalankan:  powershell -ExecutionPolicy Bypass -File tools/launcher/build.ps1
# Catatan: .exe yang sedang berjalan tidak bisa ditimpa — tutup dulu.
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Resolve-Path (Join-Path $here "..\..")
$csc = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR "Microsoft.NET\Framework\v4.0.30319\csc.exe" }
$icon = Join-Path $root "public\favicon.ico"

$targets = @(
  @{ out = "L'Incorruptible.exe"; src = "Launcher.cs"; refs = @("System.Windows.Forms.dll") },
  @{ out = "L'Incorruptible (Edge).exe"; src = "LauncherEdge.cs"; refs = @("System.Windows.Forms.dll", "System.Management.dll") }
)
foreach ($t in $targets) {
  $out = Join-Path $root $t.out
  $args = @("/nologo", "/target:winexe", "/optimize+", "/out:$out", "/win32icon:$icon") + ($t.refs | ForEach-Object { "/reference:$_" }) + (Join-Path $here $t.src)
  & $csc @args
  if ($LASTEXITCODE -ne 0) { throw "Kompilasi gagal: $($t.out)" }
  Write-Output "OK: $out"
}
