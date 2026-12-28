# Midnight VJ launcher: serves this folder on http://localhost and opens it in Chrome/Edge app mode.
# Close this window to stop the server.
param([switch]$NoBrowser, [int]$Port = 8777)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
if (-not $root.EndsWith('\')) { $root += '\' }
$port = $Port
$url = "http://localhost:$port/"

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
$serving = $true
try { $listener.Start() } catch {
  Write-Host "Port $port is already in use (Midnight VJ may already be running). Opening the browser anyway."
  $serving = $false
}

# Find a browser: Chrome first, then Edge (Edge ships with Windows 11).
$candidates = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

# A separate browser profile so these performance flags always apply and permissions are remembered.
$profileDir = Join-Path $env:LOCALAPPDATA 'MidnightVJ\browser-profile'
$browserArgs = @(
  "--app=$url",
  "--user-data-dir=`"$profileDir`"",
  "--autoplay-policy=no-user-gesture-required",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
  "--start-maximized"
)
if (-not $NoBrowser) {
  if ($browser) { Start-Process -FilePath $browser -ArgumentList $browserArgs }
  else { Start-Process $url }
}

if (-not $serving) { Start-Sleep -Seconds 3; exit }

Write-Host ""
Write-Host "  MIDNIGHT VJ is running at $url"
Write-Host "  Keep this window open while you play. Close it to stop."
Write-Host ""

$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript'; '.css'='text/css'; '.png'='image/png';
            '.jpg'='image/jpeg'; '.svg'='image/svg+xml'; '.json'='application/json'; '.woff2'='font/woff2' }
while ($listener.IsListening) {
  try {
    $ctx = $listener.GetContext()
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    # Saving: the app PUTs profiles.json and mapping.json (projection mapping), written next to index.html so
    # they survive restarts and travel with the folder. Only these two files can be written, they must be
    # valid JSON under 1 MB, and the request must carry the app's own header (blocks other websites).
    if ($ctx.Request.HttpMethod -eq 'PUT') {
      $ok = $false
      if (($rel -ceq 'profiles.json' -or $rel -ceq 'mapping.json') -and $ctx.Request.Headers['X-MidnightVJ'] -eq '1' -and $ctx.Request.ContentLength64 -gt 0 -and $ctx.Request.ContentLength64 -lt 1MB) {
        $reader = New-Object IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8)
        $body = $reader.ReadToEnd(); $reader.Close()
        try { $null = $body | ConvertFrom-Json; $ok = $true } catch { $ok = $false }
        if ($ok) {
          $dest = Join-Path $root $rel
          if (Test-Path -LiteralPath $dest) { Copy-Item -LiteralPath $dest -Destination ($dest + '.bak') -Force }
          $tmp = $dest + '.tmp'
          [IO.File]::WriteAllText($tmp, $body, (New-Object Text.UTF8Encoding($false)))
          Move-Item -LiteralPath $tmp -Destination $dest -Force
        }
      }
      $ctx.Response.StatusCode = if ($ok) { 204 } else { 400 }
      $ctx.Response.Close()
      continue
    }
    if ($rel -eq '') { $rel = 'index.html' }
    $full = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if ($full.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $full -PathType Leaf)) {
      $bytes = [IO.File]::ReadAllBytes($full)
      $ext = [IO.Path]::GetExtension($full).ToLower()
      $ctx.Response.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
      $ctx.Response.Headers.Add('Cache-Control', 'no-cache')
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
      $ctx.Response.StatusCode = 404
    }
    $ctx.Response.Close()
  } catch {
    Write-Host "Request error: $($_.Exception.Message)"
  }
}
