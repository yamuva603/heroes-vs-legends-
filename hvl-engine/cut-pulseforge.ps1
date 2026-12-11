param([Parameter(Mandatory)][string]$Sheets)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$target=Join-Path $PSScriptRoot 'assets/pulseforge-reactor'
foreach($group in (Import-Csv (Join-Path $target 'crops.csv') | Group-Object sheet)){
    $source=[Drawing.Bitmap]::new((Resolve-Path (Join-Path $Sheets ($group.Name+'.png'))).Path)
    try{
        foreach($pose in $group.Group){
            $rect=[Drawing.Rectangle]::new([int]$pose.x,[int]$pose.y,[int]$pose.w,[int]$pose.h)
            $scale=[double]::Parse($pose.scale,[Globalization.CultureInfo]::InvariantCulture)
            $dest=[Drawing.RectangleF]::new(144+($rect.X-[int]$pose.anchorX)*$scale,236+($rect.Y-[int]$pose.anchorY)*$scale,$rect.Width*$scale,$rect.Height*$scale)
            $sprite=[Drawing.Bitmap]::new(320,256,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
            $canvas=[Drawing.Graphics]::FromImage($sprite)
            try{
                $canvas.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
                $canvas.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::Half
                $canvas.DrawImage($source,$dest,$rect,[Drawing.GraphicsUnit]::Pixel)
                for($x=0;$x -lt $sprite.Width;$x++){
                    if($sprite.GetPixel($x,0).A -gt 50 -or $sprite.GetPixel($x,$sprite.Height-1).A -gt 50){throw "Vertical clipping in $($pose.id)"}
                }
                for($y=0;$y -lt $sprite.Height;$y++){
                    if($sprite.GetPixel(0,$y).A -gt 50 -or $sprite.GetPixel($sprite.Width-1,$y).A -gt 50){throw "Horizontal clipping in $($pose.id)"}
                }
                $sprite.Save((Join-Path $target ($pose.id+'.png')),[Drawing.Imaging.ImageFormat]::Png)
            }finally{$canvas.Dispose();$sprite.Dispose()}
        }
    }finally{$source.Dispose()}
}

