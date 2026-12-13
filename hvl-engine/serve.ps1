# Serve the HVL engine from this folder without Node.js.
# Usage: powershell -ExecutionPolicy Bypass -File hvl-engine\serve.ps1   then open http://127.0.0.1:8080
param([int]$Port=8080)
$root=[IO.Path]::GetFullPath($PSScriptRoot)
$types=@{'.html'='text/html';'.mjs'='text/javascript';'.js'='text/javascript';'.css'='text/css';'.json'='application/json';
    '.png'='image/png';'.jpg'='image/jpeg';'.jpeg'='image/jpeg';'.svg'='image/svg+xml';'.webp'='image/webp';
    '.wav'='audio/wav';'.ogg'='audio/ogg';'.mp3'='audio/mpeg'}
$listener=[Net.HttpListener]::new();$listener.Prefixes.Add("http://127.0.0.1:$Port/");$listener.Start()
Write-Host "HVL running at http://127.0.0.1:$Port  (Ctrl+C to stop)"
while($listener.IsListening){
    $ctx=$listener.GetContext()
    $path=[Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if(-not $path){$path='index.html'}
    $file=[IO.Path]::GetFullPath((Join-Path $root $path))
    try{
        if($file.StartsWith($root) -and (Test-Path -LiteralPath $file -PathType Leaf)){
            $bytes=[IO.File]::ReadAllBytes($file);$ext=[IO.Path]::GetExtension($file).ToLower()
            $ctx.Response.ContentType=$(if($types[$ext]){$types[$ext]}else{'application/octet-stream'})
            # Always serve the latest files, so Codex's and Claude's edits show on reload.
            $ctx.Response.Headers.Add('Cache-Control','no-store')
            $ctx.Response.OutputStream.Write($bytes,0,$bytes.Length)
        }else{$ctx.Response.StatusCode=404}
    }catch{}
    $ctx.Response.Close()
}
