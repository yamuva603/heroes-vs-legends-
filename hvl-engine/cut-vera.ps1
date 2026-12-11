param([string]$Atlas,[string]$Manifest)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$source=[Drawing.Bitmap]::new((Resolve-Path $Atlas).Path)
try{
 foreach($pose in (Import-Csv $Manifest)){
    $rect=[Drawing.Rectangle]::new([int]$pose.x,[int]$pose.y,[Math]::Min([int]$pose.w,$source.Width-[int]$pose.x),[Math]::Min([int]$pose.h,$source.Height-[int]$pose.y))
    $cut=$source.Clone($rect,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    for($y=0;$y -lt $cut.Height;$y++){
        for($x=0;$x -lt $cut.Width;$x++){
            if($cut.GetPixel($x,$y).A -lt 52){$cut.SetPixel($x,$y,[Drawing.Color]::Transparent)}
        }
    }
    $scale=[double]::Parse($pose.scale,[Globalization.CultureInfo]::InvariantCulture)
    $frame=[Drawing.Bitmap]::new(320,256,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $canvas=[Drawing.Graphics]::FromImage($frame)
    try{
      $canvas.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
      $canvas.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::Half
      $dest=[Drawing.RectangleF]::new(144+($rect.X-[int]$pose.ax)*$scale,236+($rect.Y-[int]$pose.ay)*$scale,$rect.Width*$scale,$rect.Height*$scale)
      $canvas.DrawImage($cut,$dest)
      $frame.Save((Join-Path $PSScriptRoot ('assets/vera-strike/'+$pose.id+'.png')),[Drawing.Imaging.ImageFormat]::Png)
    }finally{$canvas.Dispose();$frame.Dispose();$cut.Dispose()}
 }
}finally{$source.Dispose()}
