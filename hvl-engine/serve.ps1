# Serve the HVL engine from this folder without Node.js.
# Usage: powershell -ExecutionPolicy Bypass -File hvl-engine\serve.ps1   then open http://127.0.0.1:8080
param([ValidateRange(1,65535)][int]$Port=8080,[ValidateSet('Game','Tests')][string]$Open)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath($PSScriptRoot)
$types=@{'.html'='text/html';'.mjs'='text/javascript';'.js'='text/javascript';'.css'='text/css';'.json'='application/json';
    '.png'='image/png';'.jpg'='image/jpeg';'.jpeg'='image/jpeg';'.svg'='image/svg+xml';'.webp'='image/webp';
    '.wav'='audio/wav';'.ogg'='audio/ogg';'.mp3'='audio/mpeg';'.ttf'='font/ttf'}
# A second launcher can run alongside the first one.
for ($attempt=0; $attempt -lt 10; $attempt++) {
    $url="http://127.0.0.1:$Port/"
    $listener=[Net.HttpListener]::new()
    $listener.Prefixes.Add($url)
    try { $listener.Start(); break }
    catch {
        $listener.Close()
        if (-not $Open -or $attempt -eq 9 -or $Port -eq 65535) { throw }
        $Port++
    }
}
Write-Host "Play   $url"
Write-Host "Tests  ${url}tests/web/"
Write-Host "Keep this window open. Press Ctrl+C to stop."
if ($Open -eq 'Game') { Start-Process $url }
if ($Open -eq 'Tests') { Start-Process "${url}tests/web/" }
try {
while($listener.IsListening){
    $ctx=$listener.GetContext()
    try{
        $path=[Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
        if(-not $path -or $path.EndsWith('/')){$path+='index.html'}
        if([IO.Path]::IsPathRooted($path) -or $path.Contains(':')) { $ctx.Response.StatusCode=400; continue }
        $file=[IO.Path]::GetFullPath([IO.Path]::Combine($root,$path))
        if($file.StartsWith($root+'\',[StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $file -PathType Leaf)){
            $bytes=[IO.File]::ReadAllBytes($file);$ext=[IO.Path]::GetExtension($file).ToLower()
            $ctx.Response.ContentType=$(if($types[$ext]){$types[$ext]}else{'application/octet-stream'})
            # Always serve the latest files, so Codex's and Claude's edits show on reload.
            $ctx.Response.Headers.Add('Cache-Control','no-store')
            $ctx.Response.OutputStream.Write($bytes,0,$bytes.Length)
        }else{$ctx.Response.StatusCode=404}
    }catch{ try { $ctx.Response.StatusCode=500 } catch {} }
    # A browser that drops the connection (a reload mid-request) must not stop the server.
    finally { try { $ctx.Response.Close() } catch {} }
}
} finally { $listener.Close() }
