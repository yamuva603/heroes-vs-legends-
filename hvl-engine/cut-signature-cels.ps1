param([Parameter(Mandatory)][string]$Sheets)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
foreach($group in (Import-Csv (Join-Path $PSScriptRoot 'signature-cels.csv') | Group-Object sheet)){
    $sheet=[Drawing.Bitmap]::new((Resolve-Path (Join-Path $Sheets ($group.Name+'.png'))).Path)
    try{
        foreach($pose in $group.Group){
            $rect=[Drawing.Rectangle]::new([int]$pose.x,[int]$pose.y,[int]$pose.w,[int]$pose.h)
            $scale=[double]::Parse($pose.scale,[Globalization.CultureInfo]::InvariantCulture)
            $dest=[Drawing.RectangleF]::new(144+($rect.X-[int]$pose.anchorX)*$scale,236+($rect.Y-[int]$pose.anchorY)*$scale,$rect.Width*$scale,$rect.Height*$scale)
            $cel=[Drawing.Bitmap]::new(320,256,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
            $canvas=[Drawing.Graphics]::FromImage($cel)
            try{
                $canvas.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
                $canvas.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::Half
                $canvas.DrawImage($sheet,$dest,$rect,[Drawing.GraphicsUnit]::Pixel)
                for($x=0;$x -lt $cel.Width;$x++){
                    if($cel.GetPixel($x,0).A -gt 48 -or $cel.GetPixel($x,$cel.Height-1).A -gt 48){throw "Vertical clipping in $($pose.id)"}
                }
                for($y=0;$y -lt $cel.Height;$y++){
                    if($cel.GetPixel(0,$y).A -gt 48 -or $cel.GetPixel($cel.Width-1,$y).A -gt 48){throw "Horizontal clipping in $($pose.id)"}
                }
                $target=Join-Path $PSScriptRoot ('assets/'+$pose.fighter+'/'+$pose.id+'.png')
                $cel.Save($target,[Drawing.Imaging.ImageFormat]::Png)
            }finally{$canvas.Dispose();$cel.Dispose()}
        }
    }finally{$sheet.Dispose()}
}
