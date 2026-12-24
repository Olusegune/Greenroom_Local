# Checks a finished `npx tauri build` before anything is handed over (see docs/HANDOVER.md section 3a).
# Usage:  powershell -ExecutionPolicy Bypass -File scripts\verify_build.ps1
# It checks the file sizes (a build made while dist was empty is about 4 MB too small), then opens the portable exe,
# saves a picture of its window, and closes only the copy it opened. LOOK AT THE PICTURE: you should see the Projects screen.
param(
  [string]$Picture = (Join-Path $env:TEMP "greenroom-window.png"),
  [int]$WaitSeconds = 15
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$release = Join-Path $root "app\src-tauri\target\release"
$version = (Get-Content (Join-Path $root "app\src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json).version
$exe = Join-Path $release "greenroom-local.exe"

$failed = $false
$wanted = @(
  @{ Path = $exe; MinMB = 28 },
  @{ Path = (Join-Path $release "bundle\nsis\Greenroom Local_${version}_x64-setup.exe"); MinMB = 14 },
  @{ Path = (Join-Path $release "bundle\msi\Greenroom Local_${version}_x64_en-US.msi"); MinMB = 16 }
)
foreach ($w in $wanted) {
  if (-not (Test-Path $w.Path)) { Write-Host "FAIL missing: $($w.Path)"; $failed = $true; continue }
  $mb = [math]::Round((Get-Item $w.Path).Length / 1MB, 1)
  if ($mb -lt $w.MinMB) { Write-Host "FAIL too small ($mb MB, expected over $($w.MinMB)): $($w.Path)"; $failed = $true }
  else { Write-Host "ok   $mb MB  $(Split-Path -Leaf $w.Path)" }
}
if ($failed) { exit 1 }

if (Get-Process -Name "greenroom-local" -ErrorAction SilentlyContinue) {
  Write-Host "FAIL Greenroom is already open. Close it first, so the picture is of this build."; exit 1
}

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public struct GrRect { public int Left, Top, Right, Bottom; }
public static class GrWin {
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out GrRect r);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
[void][GrWin]::SetProcessDPIAware()
$p = Start-Process $exe -PassThru
try {
  Start-Sleep -Seconds $WaitSeconds
  $p.Refresh()
  if ($p.HasExited) { Write-Host "FAIL the app closed by itself."; exit 1 }
  $h = $p.MainWindowHandle
  if ($h -eq [IntPtr]::Zero) { Write-Host "FAIL the app opened no window."; exit 1 }
  [void][GrWin]::SetForegroundWindow($h)
  Start-Sleep -Seconds 1
  $r = New-Object GrRect
  [void][GrWin]::GetWindowRect($h, [ref]$r)
  $bmp = New-Object System.Drawing.Bitmap ($r.Right - $r.Left), ($r.Bottom - $r.Top)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($r.Left, $r.Top, 0, 0, $bmp.Size)
  $bmp.Save($Picture, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  Write-Host "ok   window picture saved: $Picture  (look at it)"
} finally {
  if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force -Confirm:$false }
}
