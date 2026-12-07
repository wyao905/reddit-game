Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$iconDirectory = Join-Path $PSScriptRoot '../src/client/assets/equipment'
$layerDirectory = Join-Path $PSScriptRoot '../src/client/assets/auto-combat/equipment'
New-Item -ItemType Directory -Path $layerDirectory -Force | Out-Null

function Color([string]$hex) { [System.Drawing.ColorTranslator]::FromHtml($hex) }
function Rect($graphics, [int]$x, [int]$y, [int]$width, [int]$height, [string]$hex) {
  $brush = [System.Drawing.SolidBrush]::new((Color $hex))
  try { $graphics.FillRectangle($brush, $x, $y, $width, $height) } finally { $brush.Dispose() }
}
function Line($graphics, [int]$x1, [int]$y1, [int]$x2, [int]$y2, [string]$hex, [int]$width = 1) {
  $pen = [System.Drawing.Pen]::new((Color $hex), $width)
  try { $graphics.DrawLine($pen, $x1, $y1, $x2, $y2) } finally { $pen.Dispose() }
}
function Polygon($graphics, [int[]]$coordinates, [string]$hex) {
  $points = for ($i = 0; $i -lt $coordinates.Length; $i += 2) {
    [System.Drawing.Point]::new($coordinates[$i], $coordinates[$i + 1])
  }
  $brush = [System.Drawing.SolidBrush]::new((Color $hex))
  try { $graphics.FillPolygon($brush, [System.Drawing.Point[]]$points) } finally { $brush.Dispose() }
}

$newIcons = @{
  'yew-bow' = @('bow', '#8b623c', '#d2a86a')
  'copperbound-bow' = @('bow', '#ab673b', '#e2a366')
  'steelbound-bow' = @('bow', '#69889a', '#c7d5ce')
  'mythril-bow' = @('bow', '#3c9e9e', '#b6f1dd')
  'stone-hammer' = @('hammer', '#797d76', '#b2ae91')
  'copper-hammer' = @('hammer', '#af6742', '#f0b176')
  'steel-hammer' = @('hammer', '#748fa2', '#d3dfe0')
  'mythril-hammer' = @('hammer', '#48a7a6', '#c5f1e0')
  'reed-wand' = @('wand', '#8a6a3f', '#a8dc82')
  'copper-rune-wand' = @('wand', '#ad7148', '#e7bd74')
  'steel-rune-wand' = @('wand', '#698a9d', '#94dfe5')
  'mythril-rune-wand' = @('wand', '#508f9d', '#d7a7f0')
  'flint-throwing-knives' = @('knives', '#737a75', '#bbbba7')
  'copper-throwing-knives' = @('knives', '#ad6c46', '#e6ad70')
  'steel-throwing-knives' = @('knives', '#738c9c', '#d2dfd9')
  'mythril-throwing-knives' = @('knives', '#4aa5a8', '#c2f1df')
}

foreach ($id in ($newIcons.Keys | Sort-Object)) {
  $kind, $material, $highlight = $newIcons[$id]
  $bitmap = [System.Drawing.Bitmap]::new(32, 32)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
  $graphics.Clear([System.Drawing.Color]::Transparent)
  switch ($kind) {
    'bow' {
      Line $graphics 12 3 7 9 '#26313b' 3; Line $graphics 7 9 7 21 '#26313b' 3
      Line $graphics 7 21 12 29 '#26313b' 3
      Line $graphics 12 3 8 9 $material 2; Line $graphics 8 9 8 21 $material 2
      Line $graphics 8 21 12 28 $material 2
      Line $graphics 12 4 20 16 '#d9d2a9'; Line $graphics 12 28 20 16 '#d9d2a9'
      Line $graphics 3 16 27 16 '#374248' 2; Line $graphics 9 16 25 16 $highlight
      Polygon $graphics @(27,16, 22,13, 22,19) $material
      Rect $graphics 6 12 3 7 $highlight
    }
    'hammer' {
      Line $graphics 8 29 23 7 '#27313a' 5; Line $graphics 8 28 22 8 '#80593e' 3
      Rect $graphics 16 3 14 9 '#26313b'; Rect $graphics 18 4 10 7 $material
      Rect $graphics 19 4 7 2 $highlight; Rect $graphics 16 9 14 2 '#40505a'
      Rect $graphics 8 25 4 3 $highlight
    }
    'wand' {
      Line $graphics 6 29 21 7 '#26313b' 4; Line $graphics 7 28 21 8 $material 2
      Polygon $graphics @(22,2, 27,5, 25,10, 20,10, 18,6) '#26313b'
      Polygon $graphics @(22,3, 26,5, 24,9, 21,9, 19,6) $highlight
      Rect $graphics 10 20 3 2 $highlight; Rect $graphics 14 15 3 2 $highlight
    }
    'knives' {
      Line $graphics 8 28 24 8 '#26313b' 4; Line $graphics 8 27 22 10 $material 2
      Polygon $graphics @(23,4, 27,5, 26,11, 21,12) $highlight
      Line $graphics 25 28 9 8 '#26313b' 4; Line $graphics 24 27 10 10 $material 2
      Polygon $graphics @(8,4, 4,5, 5,11, 10,12) $highlight
      Rect $graphics 7 24 5 2 '#9d724b'; Rect $graphics 21 24 5 2 '#9d724b'
    }
  }
  $graphics.Dispose()
  $bitmap.Save((Join-Path $iconDirectory "$id.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $bitmap.Dispose()
}

function ItemSlot([string]$id) {
  if ($id -match 'buckler|talisman|chicken-bones') { return 'secondary' }
  if ($id -match 'helmet|hood') { return 'head' }
  if ($id -match 'tunic|chestplate|robe') { return 'chest' }
  if ($id -match 'leggings|pants') { return 'leggings' }
  return 'mainHand'
}
function TargetRectangle([string]$id, [string]$slot, [int]$frame) {
  switch ($slot) {
    'secondary' { return [System.Drawing.Rectangle]::new(23, 13 + $frame, 9, 11) }
    default {
      if ($id -match 'longsword|bow|hammer') {
        return [System.Drawing.Rectangle]::new(0, 6 + $frame, 11, 22)
      }
      return [System.Drawing.Rectangle]::new(0, 10 + $frame, 9, 18)
    }
  }
}
function ArmorPalette([string]$id) {
  if ($id -match '^leather-') { return @('#3c2b27', '#98683e', '#ca9258') }
  if ($id -match '^copper-') { return @('#593528', '#ae603d', '#e6a269') }
  if ($id -match '^steel-') { return @('#303d50', '#75879d', '#c4d2d5') }
  if ($id -match '^cloth-') { return @('#4f5770', '#c6c8ca', '#f3eee2') }
  if ($id -match '^silk-') { return @('#39766a', '#bbd7b7', '#f1df96') }
  return @('#29214f', '#644da0', '#ad8ddd')
}
function DrawWornArmor($graphics, [string]$id, [string]$slot, [int]$frame) {
  $edge, $main, $light = ArmorPalette $id
  $x = 32 * $frame
  $shift = $frame
  $cloth = $id -match 'hood|robe|pants'
  switch ($slot) {
    'head' {
      if ($cloth) {
        # A worn hood frames the face instead of covering it with the complete item icon.
        Rect $graphics ($x+10+$shift) 5 13 2 $edge
        Rect $graphics ($x+9+$shift) 7 15 4 $main
        Rect $graphics ($x+10+$shift) 7 12 2 $light
        Rect $graphics ($x+9+$shift) 10 3 8 $edge
        Rect $graphics ($x+10+$shift) 11 2 6 $main
        Rect $graphics ($x+22+$shift) 10 3 8 $edge
        Rect $graphics ($x+22+$shift) 11 2 6 $main
        Rect $graphics ($x+10+$shift) 17 4 2 $main
        Rect $graphics ($x+20+$shift) 17 4 2 $main
      } else {
        # Helmets and caps sit above the eyes; the face remains visible.
        Rect $graphics ($x+10+$shift) 5 13 2 $edge
        Rect $graphics ($x+9+$shift) 7 15 4 $main
        Rect $graphics ($x+11+$shift) 7 10 2 $light
        Rect $graphics ($x+9+$shift) 10 15 2 $edge
        Rect $graphics ($x+12+$shift) 10 9 1 $main
      }
    }
    'chest' {
      Rect $graphics ($x+10+$shift) 14 13 3 $edge
      Rect $graphics ($x+9+$shift) 17 15 7 $edge
      Rect $graphics ($x+10+$shift) 16 13 7 $main
      Rect $graphics ($x+7+$shift) 17 4 5 $edge
      Rect $graphics ($x+8+$shift) 18 3 3 $main
      Rect $graphics ($x+22+$shift) 17 4 5 $edge
      Rect $graphics ($x+22+$shift) 18 3 3 $main
      Rect $graphics ($x+12+$shift) 16 9 2 $light
      if ($cloth) {
        Rect $graphics ($x+10+$shift) 22 13 4 $main
        Rect $graphics ($x+10+$shift) 25 13 1 $edge
        Rect $graphics ($x+15+$shift) 17 3 8 $light
      } else {
        Rect $graphics ($x+12+$shift) 22 9 2 $light
        Rect $graphics ($x+15+$shift) 17 3 4 $edge
      }
    }
    'leggings' {
      Rect $graphics ($x+10+$shift) 22 13 2 $edge
      Rect $graphics ($x+11+$shift) 23 11 2 $light
      Rect $graphics ($x+10+$shift) 25 6 6 $edge
      Rect $graphics ($x+11+$shift) 25 4 5 $main
      Rect $graphics ($x+18+$shift) 25 6 6 $edge
      Rect $graphics ($x+19+$shift) 25 4 5 $main
      Rect $graphics ($x+11+$shift) 27 2 2 $light
      Rect $graphics ($x+19+$shift) 27 2 2 $light
    }
  }
}
function AlphaBounds($bitmap) {
  $left = $bitmap.Width; $top = $bitmap.Height; $right = -1; $bottom = -1
  for ($y = 0; $y -lt $bitmap.Height; $y++) {
    for ($x = 0; $x -lt $bitmap.Width; $x++) {
      if ($bitmap.GetPixel($x, $y).A -eq 0) { continue }
      $left = [Math]::Min($left, $x); $right = [Math]::Max($right, $x)
      $top = [Math]::Min($top, $y); $bottom = [Math]::Max($bottom, $y)
    }
  }
  if ($right -lt $left) { throw 'Equipment icon is empty.' }
  return [System.Drawing.Rectangle]::new($left, $top, $right - $left + 1, $bottom - $top + 1)
}

foreach ($file in (Get-ChildItem -LiteralPath $iconDirectory -Filter '*.png')) {
  $source = [System.Drawing.Bitmap]::new($file.FullName)
  $slot = ItemSlot $file.BaseName
  if ($slot -in @('mainHand', 'secondary')) {
    # The item tile faces right; the equipped pose is mirrored for the character's right hand.
    $source.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipX)
  }
  $bounds = if ($slot -in @('mainHand', 'secondary')) { AlphaBounds $source } else { $null }
  $layer = [System.Drawing.Bitmap]::new(64, 32)
  $graphics = [System.Drawing.Graphics]::FromImage($layer)
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
  $graphics.Clear([System.Drawing.Color]::Transparent)
  for ($frame = 0; $frame -lt 2; $frame++) {
    if ($slot -in @('head', 'chest', 'leggings')) {
      DrawWornArmor $graphics $file.BaseName $slot $frame
    } else {
      $target = TargetRectangle $file.BaseName $slot $frame
      $target.X += 32 * $frame
      $graphics.DrawImage($source, $target, $bounds, [System.Drawing.GraphicsUnit]::Pixel)
    }
  }
  $graphics.Dispose()
  $source.Dispose()
  $layer.Save((Join-Path $layerDirectory "$($file.BaseName).png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $layer.Dispose()
}
