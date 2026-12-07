Add-Type -AssemblyName System.Drawing

$assetDirectory = Join-Path $PSScriptRoot '../src/client/assets/ui'
New-Item -ItemType Directory -Path $assetDirectory -Force | Out-Null

function Color([string]$hex) { [System.Drawing.ColorTranslator]::FromHtml($hex) }
function Rectangle($graphics, [int]$x, [int]$y, [int]$width, [int]$height, [string]$hex) {
  $brush = [System.Drawing.SolidBrush]::new((Color $hex))
  try { $graphics.FillRectangle($brush, $x, $y, $width, $height) } finally { $brush.Dispose() }
}
function Polygon($graphics, [int[]]$coordinates, [string]$hex) {
  $points = for ($index = 0; $index -lt $coordinates.Length; $index += 2) {
    [System.Drawing.Point]::new($coordinates[$index], $coordinates[$index + 1])
  }
  $brush = [System.Drawing.SolidBrush]::new((Color $hex))
  try { $graphics.FillPolygon($brush, [System.Drawing.Point[]]$points) } finally { $brush.Dispose() }
}
function Canvas([int]$width, [int]$height) {
  $bitmap = [System.Drawing.Bitmap]::new($width, $height)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::None
  return @{ Bitmap = $bitmap; Graphics = $graphics }
}
function Save-Canvas($canvas, [string]$name) {
  $path = Join-Path $assetDirectory $name
  $canvas.Bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $canvas.Graphics.Dispose()
  $canvas.Bitmap.Dispose()
  Write-Output $path
}

# A tileable nine-slice frame. The center stays transparent so CSS can supply a
# different surface color for cards, menus, and modal panels.
$frame = Canvas 48 48
$g = $frame.Graphics
Rectangle $g 0 0 48 48 '#293a36'
Rectangle $g 2 2 44 44 '#8c917d'
Rectangle $g 4 4 40 40 '#c9c5a9'
for ($x = 0; $x -lt 48; $x += 8) {
  $stone = if (($x / 8) % 2 -eq 0) { '#c2bfaa' } else { '#a7aa95' }
  Rectangle $g ($x + 1) 2 7 7 $stone
  Rectangle $g ($x + 1) 39 7 7 $stone
  Rectangle $g ($x + 2) 3 3 1 '#e6ddc2'
}
for ($y = 8; $y -lt 40; $y += 8) {
  $stone = if (($y / 8) % 2 -eq 0) { '#a7aa95' } else { '#c2bfaa' }
  Rectangle $g 2 ($y + 1) 7 7 $stone
  Rectangle $g 39 ($y + 1) 7 7 $stone
}
for ($x = 5; $x -lt 44; $x += 11) {
  Rectangle $g $x 6 2 1 '#eee4cd'
  Rectangle $g ($x + 4) 42 2 1 '#777e71'
}
Rectangle $g 4 10 2 3 '#436b48'
Rectangle $g 5 7 3 2 '#5f9359'
Rectangle $g 8 5 2 3 '#7da968'
Rectangle $g 39 7 3 2 '#5f9359'
Rectangle $g 37 5 2 3 '#7da968'
Rectangle $g 9 9 30 2 '#755b36'
Rectangle $g 9 37 30 2 '#755b36'
Rectangle $g 9 9 2 30 '#755b36'
Rectangle $g 37 9 2 30 '#755b36'
for ($y = 11; $y -lt 37; $y++) {
  for ($x = 11; $x -lt 37; $x++) {
    $frame.Bitmap.SetPixel($x, $y, [System.Drawing.Color]::Transparent)
  }
}
foreach ($corner in @(@(2,2), @(39,2), @(2,39), @(39,39))) {
  Rectangle $g $corner[0] $corner[1] 7 7 '#b7883f'
  Rectangle $g ($corner[0] + 2) ($corner[1] + 2) 3 3 '#efd48a'
}
Save-Canvas $frame 'stone-frame.png'

$crest = Canvas 24 28
$g = $crest.Graphics
Polygon $g @(12,0, 20,7, 20,17, 12,27, 4,17, 4,7) '#2b453d'
Polygon $g @(12,2, 18,8, 18,16, 12,24, 6,16, 6,8) '#d9aa52'
Polygon $g @(12,5, 16,9, 16,15, 12,21, 8,15, 8,9) '#3e897e'
Polygon $g @(12,7, 14,10, 14,14, 12,18, 10,14, 10,10) '#77e6d4'
Rectangle $g 11 8 1 7 '#d8fff1'
Save-Canvas $crest 'crystal-crest.png'

$ivy = Canvas 44 56
$g = $ivy.Graphics
Rectangle $g 0 0 5 4 '#37583e'
Rectangle $g 3 2 4 13 '#3c6244'
Rectangle $g 6 11 4 14 '#3c6244'
Rectangle $g 9 23 3 15 '#3c6244'
Rectangle $g 12 36 2 13 '#3c6244'
foreach ($leaf in @(@(4,8), @(9,17), @(13,28), @(16,40), @(23,5), @(27,14), @(21,32))) {
  Rectangle $g $leaf[0] $leaf[1] 9 5 '#2f7150'
  Rectangle $g ($leaf[0] + 2) ($leaf[1] - 3) 6 4 '#63a865'
  Rectangle $g ($leaf[0] + 3) ($leaf[1] - 1) 2 2 '#96bf71'
}
Save-Canvas $ivy 'ivy-corner.png'

function Cloud($g, [int]$x, [int]$y) {
  Rectangle $g $x ($y + 4) 30 5 '#f9f5df'
  Rectangle $g ($x + 5) $y 15 5 '#f9f5df'
  Rectangle $g ($x + 1) ($y + 9) 25 2 '#d8eee7'
}
function Broadleaf($g, [int]$x, [int]$y) {
  Rectangle $g ($x + 8) ($y + 13) 4 28 '#624b36'
  Rectangle $g ($x + 4) ($y + 32) 12 2 '#4b3b30'
  Rectangle $g ($x + 1) ($y + 7) 18 19 '#3b7454'
  Rectangle $g ($x + 4) ($y + 3) 16 16 '#579463'
  Rectangle $g ($x + 7) $y 12 14 '#75a970'
  Rectangle $g ($x + 2) ($y + 11) 6 6 '#72a86d'
  Rectangle $g ($x + 13) ($y + 5) 5 4 '#a9c777'
  Rectangle $g ($x + 16) ($y + 15) 5 5 '#326a50'
}
function Pine($g, [int]$x, [int]$y) {
  Rectangle $g ($x + 6) ($y + 12) 3 23 '#574b3c'
  Polygon $g @(($x+7),$y, ($x+16),($y+25), $x,($y+25)) '#2e6555'
  Polygon $g @(($x+7),($y+5), ($x+13),($y+18), ($x+2),($y+18)) '#458575'
  Rectangle $g ($x + 5) ($y + 6) 3 2 '#79a789'
}
function Ground($g, [string]$soil, [string]$highlight) {
  Rectangle $g 0 123 340 42 '#5d945d'
  Rectangle $g 0 127 340 38 $soil
  Rectangle $g 0 126 340 2 $highlight
  Rectangle $g 0 132 340 3 $highlight
  Rectangle $g 0 158 340 7 '#5d945d'
  for ($x = 5; $x -lt 340; $x += 19) {
    Rectangle $g $x 129 7 1 '#e7ce8d'
    Rectangle $g ($x + 6) 149 5 1 '#7d6a4b'
    Rectangle $g ($x + 10) 161 2 3 '#376c4d'
    Rectangle $g ($x + 9) 159 3 2 '#f3e7ac'
  }
}

$frontier = Canvas 340 165
$g = $frontier.Graphics
Rectangle $g 0 0 340 116 '#a9dbd6'
Rectangle $g 0 0 340 42 '#91cfda'
Cloud $g 32 20
Cloud $g 157 12
Cloud $g 271 25
Polygon $g @(0,97, 46,70, 78,83, 113,55, 155,91, 207,49, 261,94, 309,69, 340,90, 340,123, 0,123) '#90b5a6'
Polygon $g @(0,112, 45,91, 89,101, 142,82, 197,110, 250,86, 340,105, 340,130, 0,130) '#6f9f84'
Rectangle $g 0 112 340 19 '#72a96c'
# A broad tree frames the left edge without obscuring the squad.
Rectangle $g 4 62 9 63 '#5d4835'
Rectangle $g 0 47 30 34 '#32714e'
Rectangle $g 0 41 42 26 '#4b9059'
Rectangle $g 3 35 35 22 '#6eab68'
Rectangle $g 7 39 6 3 '#a4c67a'
Rectangle $g 28 46 7 3 '#8ebe72'
foreach ($tree in @(@(11,75), @(51,83), @(96,78), @(245,77), @(287,72), @(319,81))) { Broadleaf $g $tree[0] $tree[1] }
# Ruined stone arch at the edge of the old road.
Rectangle $g 187 75 8 43 '#aeb5a2'
Rectangle $g 217 75 8 43 '#899b8e'
Rectangle $g 190 70 30 7 '#c5c3ad'
Rectangle $g 195 76 22 5 '#9ea995'
Rectangle $g 187 73 4 3 '#e4d6b1'
Rectangle $g 221 77 4 5 '#5f8a64'
for ($y = 83; $y -lt 115; $y += 9) {
  Rectangle $g 188 $y 6 1 '#e0d5b4'
  Rectangle $g 218 ($y + 3) 6 1 '#c6c5ad'
}
Rectangle $g 201 68 5 3 '#5b8c60'
Rectangle $g 205 66 7 3 '#84b06d'
Ground $g '#b99565' '#dec48b'
# Tiny roadside flora and crystalline waymarkers keep the frontier whimsical.
foreach ($x in @(17,76,119,207,269,321)) {
  Rectangle $g $x 155 1 7 '#3c784f'
  Rectangle $g ($x - 2) 153 5 2 '#f7efbd'
  Rectangle $g $x 152 1 1 '#efb963'
}
Polygon $g @(310,126, 315,118, 320,126, 315,133) '#318d87'
Polygon $g @(313,125, 315,120, 317,125, 315,130) '#96f5db'
Save-Canvas $frontier 'frontier-battlefield.png'

$pass = Canvas 340 165
$g = $pass.Graphics
Rectangle $g 0 0 340 119 '#b8dbd7'
Rectangle $g 0 0 340 38 '#8fbecb'
Cloud $g 30 24
Cloud $g 264 17
Polygon $g @(0,104, 52,37, 92,94, 151,22, 209,105, 270,36, 340,99, 340,125, 0,125) '#778f91'
Polygon $g @(0,107, 52,37, 72,68, 54,62, 31,87, 0,122) '#cad5c7'
Polygon $g @(105,82, 151,22, 183,70, 153,58, 138,70) '#d7d9c8'
Polygon $g @(220,89, 270,36, 302,81, 267,70, 250,83) '#c0d1c4'
Polygon $g @(0,112, 42,85, 91,107, 150,87, 222,112, 289,84, 340,109, 340,137, 0,137) '#597e72'
Rectangle $g 0 118 340 45 '#476e62'
foreach ($tree in @(@(5,77), @(38,83), @(70,79), @(251,76), @(288,80), @(320,75))) { Pine $g $tree[0] $tree[1] }
# Stone bridge over the gorge, with a continuous walkable upper surface.
Rectangle $g 0 134 340 31 '#384f4d'
Rectangle $g 0 126 340 28 '#a6a794'
Rectangle $g 0 125 340 3 '#d4c9a5'
for ($x = 0; $x -lt 340; $x += 24) {
  Rectangle $g $x 139 22 2 '#6d796e'
  Rectangle $g ($x + 12) 143 2 11 '#6d796e'
  Rectangle $g ($x + 2) 130 12 1 '#e1d5af'
}
Rectangle $g 0 154 340 3 '#6b776d'
foreach ($x in @(19,138,301)) {
  Rectangle $g ($x - 1) 110 7 15 '#8b998f'
  Polygon $g @($x,111, ($x+3),103, ($x+7),111, ($x+3),119) '#2a8d8d'
  Rectangle $g ($x + 2) 109 2 5 '#a3f4e0'
}
Save-Canvas $pass 'hollowroot-battlefield.png'
