param([Parameter(Mandatory)][string]$Plate,[Parameter(Mandatory)][string]$Spectators)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$target=Join-Path $PSScriptRoot 'assets/stages'
$background=[Drawing.Bitmap]::new((Resolve-Path $Plate).Path)
$jpeg=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$quality=[Drawing.Imaging.EncoderParameters]::new(1)
$quality.Param[0]=[Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality,[long]90)
try{$background.Save((Join-Path $target 'tokyo-empty.jpg'),$jpeg,$quality)}
finally{$background.Dispose();$quality.Dispose()}
$source=[Drawing.Bitmap]::new((Resolve-Path $Spectators).Path)
$atlas=[Drawing.Bitmap]::new(480,480,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
$canvas=[Drawing.Graphics]::FromImage($atlas)
$canvas.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$canvas.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::Half
$poses=@(
    @(106,9,173,345,190,351), @(438,26,181,327,531,351), @(784,0,211,354,889,351), @(1154,8,183,346,1246,351),
    @(100,367,173,352,185,715), @(439,387,190,332,534,715), @(809,367,160,351,893,715), @(1165,367,183,352,1251,715),
    @(67,724,239,362,187,1085), @(451,723,143,363,526,1085), @(773,724,240,362,884,1085), @(1170,725,153,361,1250,1085)
)
try{
    for($i=0;$i -lt $poses.Count;$i++){
        $x,$y,$w,$h,$anchorX,$anchorY=$poses[$i]
        $originX=120*($i%4)
        $originY=160*[Math]::Floor($i/4)
        $crop=[Drawing.Rectangle]::new($x,$y,$w,$h)
        $scale=.399
        $frame=[Drawing.RectangleF]::new($originX+60+($x-$anchorX)*$scale,$originY+152+($y-$anchorY)*$scale,$w*$scale,$h*$scale)
        $canvas.DrawImage($source,$frame,$crop,[Drawing.GraphicsUnit]::Pixel)
    }
    $atlas.Save((Join-Path $target 'tokyo-audience.png'),[Drawing.Imaging.ImageFormat]::Png)
}finally{$canvas.Dispose();$atlas.Dispose();$source.Dispose()}

