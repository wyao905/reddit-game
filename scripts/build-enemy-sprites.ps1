Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$outputDirectory = Join-Path $PSScriptRoot '../src/client/assets/auto-combat/enemies'
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null

function Ink([string]$hex) { [System.Drawing.ColorTranslator]::FromHtml($hex) }
function Rect($g, [int]$x, [int]$y, [int]$w, [int]$h, [string]$hex) {
  $brush = [System.Drawing.SolidBrush]::new((Ink $hex))
  try { $g.FillRectangle($brush, $x, $y, $w, $h) } finally { $brush.Dispose() }
}
function Poly($g, [int[]]$coordinates, [string]$hex) {
  $points = for ($index = 0; $index -lt $coordinates.Length; $index += 2) {
    [System.Drawing.Point]::new($coordinates[$index], $coordinates[$index + 1])
  }
  $brush = [System.Drawing.SolidBrush]::new((Ink $hex))
  try { $g.FillPolygon($brush, [System.Drawing.Point[]]$points) } finally { $brush.Dispose() }
}

$edge = '#29333b'
$metal = '#8b9fa3'
$shine = '#d8d5ae'

function Goblin($g, [string]$kind, [int]$frame) {
  $skin = '#7ba353'; $skinLight = '#a3c676'; $skinDark = '#547744'
  $cloth = switch ($kind) {
    'scout' { '#a47349' } 'slinger' { '#9c7149' }
    'trailguard' { '#576e70' } 'trapper' { '#6c8457' }
    'warleader' { '#9b4e42' } default { '#744d55' }
  }
  $hem = if ($kind -in @('warleader','chieftain')) { '#e2b55c' } else { '#d1ba80' }
  $heavy = $kind -in @('warleader','chieftain')
  $y = if ($heavy) { 4 } else { 7 }
  # Boots, uneven cloak, and hands give the small figures a rounded silhouette.
  Rect $g 9 28 14 6 $edge
  Rect $g 10 28 12 5 $cloth
  Rect $g 10 31 5 7 $edge; Rect $g 17 31 5 7 $edge
  Rect $g 11 31 3 5 '#70563f'; Rect $g 18 31 3 5 '#70563f'
  Rect $g 8 36 8 2 '#503e36'; Rect $g 17 36 7 2 '#503e36'
  Poly $g @(11,18, 21,18, 25,22, 24,27, 22,32, 9,32, 7,27, 8,22) $edge
  Poly $g @(11,20, 20,20, 23,23, 22,30, 10,30, 9,24) $cloth
  Rect $g 10 21 12 2 $hem
  Rect $g 9 28 14 2 '#493e3a'
  Rect $g 6 21 4 8 $edge; Rect $g 22 21 4 8 $edge
  Rect $g 7 23 3 5 $skin; Rect $g 22 23 3 5 $skin
  Poly $g @(13,($y+1), 19,($y+1), 22,($y+3), 24,($y+7), 23,($y+12), 20,($y+16), 12,($y+16), 9,($y+12), 8,($y+7), 10,($y+3)) $edge
  Poly $g @(13,($y+3), 19,($y+3), 21,($y+5), 22,($y+11), 19,($y+14), 12,($y+14), 10,($y+10), 11,($y+5)) $skin
  Poly $g @(8,($y+7), 11,($y+8), 10,($y+12), 6,($y+11), 5,($y+8)) $edge
  Poly $g @(24,($y+7), 21,($y+8), 22,($y+12), 26,($y+11), 27,($y+8)) $edge
  Rect $g 6 ($y+8) 3 2 $skin; Rect $g 23 ($y+8) 3 2 $skin
  Rect $g 12 ($y+5) 8 2 $skinLight
  Rect $g 10 ($y+9) 4 2 '#f4e9c3'
  Rect $g 10 ($y+9) 1 2 $edge
  Poly $g @(10,($y+11), 6,($y+12), 5,($y+14), 10,($y+14)) $edge
  Rect $g 7 ($y+12) 4 2 $skin
  Rect $g 9 ($y+15) 5 1 '#53463b'
  Rect $g 18 ($y+11) 2 2 $skinDark
  Rect $g 12 26 2 3 '#d6a96d'; Rect $g 18 26 2 3 '#d6a96d'
  if ($kind -in @('trailguard','warleader','chieftain')) {
    Rect $g 8 ($y+2) 16 4 $metal
    Rect $g 10 ($y+1) 12 2 '#d6d3b4'
    Rect $g 9 ($y+6) 3 2 '#647b80'; Rect $g 20 ($y+6) 3 2 '#647b80'
  }
  if ($kind -eq 'trapper') {
    Rect $g 8 ($y+1) 16 3 '#44654d'; Rect $g 9 ($y+4) 3 5 '#44654d'
    Rect $g 22 17 5 2 '#caa76a'; Rect $g 25 15 2 9 '#caa76a'
  }
  if ($kind -eq 'slinger') {
    Rect $g 5 (17+$frame) 2 9 '#705238'; Rect $g 2 (15+$frame) 4 2 '#b19d6d'
    Rect $g 1 (13+$frame) 2 2 '#777c73'
  }
  if ($kind -eq 'scout') {
    Rect $g 5 (21-$frame) 2 11 '#5d4837'; Rect $g 3 (20-$frame) 5 2 '#bcc2af'
  }
  if ($kind -eq 'trailguard') {
    Rect $g 4 9 2 25 '#5e4a38'; Rect $g 2 8 6 4 '#b3c1b2'
    Rect $g 24 22 5 9 '#546468'; Rect $g 25 23 3 6 '#bac3ac'
  }
  if ($heavy) {
    Rect $g 8 20 5 7 '#60666a'; Rect $g 19 20 5 7 '#60666a'
    Rect $g 12 21 8 3 '#bbaa75'
    Rect $g 4 (15-$frame) 2 21 '#69503a'
    Rect $g 2 (13-$frame) 5 5 '#aab5a4'
  }
  if ($kind -eq 'warleader') {
    Rect $g 13 4 6 3 '#bc664d'; Rect $g 14 2 4 3 '#e1a75d'
  }
  if ($kind -eq 'chieftain') {
    Rect $g 10 2 12 3 '#d3a65c'; Rect $g 11 0 2 3 '#e9d47f'
    Rect $g 15 0 2 3 '#e9d47f'; Rect $g 20 0 2 3 '#e9d47f'
    Rect $g 14 3 4 2 '#69d2bc'
  }
}

function Bandit($g, [int]$frame) {
  Rect $g 8 32 7 6 $edge; Rect $g 18 32 7 6 $edge
  Rect $g 9 32 5 4 '#5f5647'; Rect $g 19 32 5 4 '#5f5647'
  Poly $g @(11,19, 22,19, 27,24, 24,33, 8,33, 6,27) $edge
  Poly $g @(11,20, 22,20, 25,25, 22,31, 10,31, 8,26) '#506d56'
  Rect $g 6 21 4 8 '#3b5548'; Rect $g 23 21 4 8 '#3b5548'
  Rect $g 7 25 3 4 '#cc9a73'; Rect $g 23 25 3 4 '#cc9a73'
  Poly $g @(12,7, 20,7, 24,11, 23,17, 20,21, 12,21, 9,17, 8,11) $edge
  Poly $g @(12,9, 20,9, 22,12, 21,18, 12,18, 10,15, 10,11) '#d4a77c'
  Poly $g @(11,6, 21,6, 26,12, 22,12, 19,9, 13,9, 9,13, 7,11) '#3c5149'
  Rect $g 11 13 4 2 '#f1e0bd'; Rect $g 11 13 1 2 $edge
  Poly $g @(10,15, 6,16, 5,18, 11,18) $edge
  Rect $g 7 16 4 2 '#c5936d'; Rect $g 10 19 6 1 '#885943'; Rect $g 14 24 6 2 '#c8b378'
  Rect $g 4 (18-$frame) 2 13 '#674b38'; Rect $g 2 (18-$frame) 5 2 '#c3c7b8'
}

function Wolf($g, [int]$frame) {
  Rect $g 14 30 4 8 $edge; Rect $g 24 30 4 8 $edge
  Rect $g 15 31 2 5 '#7e8581'; Rect $g 25 31 2 5 '#7e8581'
  Poly $g @(10,16, 16,18, 23,17, 28,21, 28,29, 25,33, 12,33, 7,28) $edge
  Poly $g @(10,18, 16,20, 23,19, 27,23, 26,29, 13,30, 9,27) '#737c7b'
  Poly $g @(18,24, 24,23, 26,27, 24,30, 20,30) '#a8aea0'
  Poly $g @(25,(18-$frame), 30,(17-$frame), 31,(20-$frame), 27,(23-$frame)) $edge
  Rect $g 28 (18-$frame) 2 2 '#868e85'
  Poly $g @(7,14, 13,15, 16,19, 14,27, 9,29, 4,24, 5,18) $edge
  Poly $g @(7,16, 12,17, 14,20, 12,25, 8,26, 5,22) '#8b948e'
  Rect $g 7 10 4 8 $edge; Rect $g 12 11 4 7 $edge
  Rect $g 8 12 2 5 '#a9aba0'; Rect $g 13 13 2 4 '#a9aba0'
  Poly $g @(3,20, 9,21, 10,26, 3,27, 1,24) $edge
  Poly $g @(3,22, 8,22, 8,25, 2,25) '#b0b29f'
  Rect $g 7 18 3 2 '#e2d28e'; Rect $g 8 18 1 2 $edge
  Rect $g 3 26 5 1 '#c7c6b0'
}

function Boar($g, [string]$kind, [int]$frame) {
  $fur = if ($kind -eq 'mountain-boar') { '#6b5c52' } else { '#895e40' }
  $light = if ($kind -eq 'mountain-boar') { '#a99b83' } else { '#b98b59' }
  Rect $g 11 30 5 8 $edge; Rect $g 24 30 5 8 $edge
  Rect $g 12 31 3 5 $fur; Rect $g 25 31 3 5 $fur
  Poly $g @(9,18, 15,15, 22,17, 28,21, 30,27, 27,33, 10,33, 6,28) $edge
  Poly $g @(10,20, 15,17, 22,19, 27,22, 28,28, 25,31, 10,30, 8,27) $fur
  Rect $g 12 18 10 2 $light
  Poly $g @(26,(19-$frame), 31,(18-$frame), 31,(21-$frame), 28,(23-$frame)) $edge
  Poly $g @(5,18, 12,19, 15,22, 13,28, 9,31, 3,27, 3,22) $edge
  Poly $g @(6,20, 11,21, 13,24, 11,28, 5,27, 4,23) $fur
  Rect $g 7 14 5 7 $edge; Rect $g 8 15 3 5 $light
  Rect $g 1 24 9 5 $edge; Rect $g 2 25 7 3 '#b98c78'
  Rect $g 5 21 3 2 '#f1d681'; Rect $g 6 21 1 2 $edge
  Rect $g 2 29 4 3 '#f0e3b6'
  if ($kind -eq 'thornback-boar') {
    foreach ($x in @(13,18,23)) { Rect $g $x 16 3 4 '#486846'; Rect $g ($x+1) 14 1 3 '#a7b478' }
  } else {
    foreach ($x in @(14,21)) { Rect $g $x 16 3 3 '#bdc1aa' }
  }
}

function Hawk($g, [int]$frame) {
  Rect $g 12 31 2 6 '#bd9b55'; Rect $g 20 31 2 6 '#bd9b55'
  Rect $g 10 36 5 2 $edge; Rect $g 19 36 5 2 $edge
  Rect $g 10 14 16 19 $edge; Rect $g 11 16 13 15 '#866f50'
  Rect $g 6 (19-$frame) 8 7 $edge; Rect $g 7 (20-$frame) 7 4 '#b99768'
  Rect $g 22 (18+$frame) 8 7 $edge; Rect $g 22 (19+$frame) 6 4 '#b99768'
  Rect $g 10 10 11 10 $edge; Rect $g 11 11 9 8 '#d3c5a1'
  Rect $g 5 15 7 4 '#d0a65c'; Rect $g 8 14 5 2 $edge
  Rect $g 13 14 2 2 '#f8df8d'; Rect $g 14 14 1 2 $edge
  Rect $g 24 27 5 8 '#655747'
}

function Wisp($g, [int]$frame) {
  Rect $g 9 36 15 2 '#426c69'
  Rect $g 6 18 20 12 '#326c75'
  Rect $g 8 13 16 19 '#41a3a7'
  Rect $g 10 (10-$frame) 12 21 '#7dd8c5'
  Rect $g 13 (8-$frame) 7 20 '#cbf5d9'
  Rect $g 12 18 9 8 '#46aabd'
  Rect $g 15 19 3 5 '#fff6ce'
  Rect $g 5 (9+$frame) 3 3 '#92e5c9'
  Rect $g 24 (12-$frame) 3 4 '#b6f1d8'
  Rect $g 7 30 3 4 '#5bb2ad'
  Rect $g 23 29 2 5 '#5bb2ad'
}

function Golem($g, [string]$kind, [int]$frame) {
  $stone = if ($kind -eq 'moss-golem') { '#687b6a' } else { '#72838b' }
  $light = if ($kind -eq 'moss-golem') { '#a3ad88' } else { '#b6c0b7' }
  $accent = if ($kind -eq 'moss-golem') { '#6da35b' } else { '#64d4cc' }
  Rect $g 8 30 7 8 $edge; Rect $g 18 30 7 8 $edge
  Rect $g 9 31 5 6 $stone; Rect $g 19 31 5 6 $stone
  Rect $g 5 16 22 17 $edge; Rect $g 7 17 18 14 $stone
  Rect $g 3 18 6 14 $edge; Rect $g 24 18 6 14 $edge
  Rect $g 4 (21+$frame) 4 9 $stone; Rect $g 25 (21-$frame) 4 9 $stone
  Rect $g 8 6 16 13 $edge; Rect $g 10 5 12 13 $stone
  Rect $g 11 7 10 3 $light
  Rect $g 12 12 3 2 $accent; Rect $g 19 12 3 2 $accent
  Rect $g 12 13 2 1 '#ecf8d0'; Rect $g 19 13 2 1 '#ecf8d0'
  Rect $g 11 21 9 3 $light; Rect $g 20 26 5 2 '#53666a'
  if ($kind -eq 'moss-golem') {
    Rect $g 9 4 10 3 '#4f8b54'; Rect $g 6 8 5 4 '#5c994d'
    Rect $g 19 5 5 4 '#76aa5e'; Rect $g 4 25 3 3 '#77a55b'
  } else {
    Rect $g 12 22 7 6 '#388e9d'; Rect $g 14 23 3 4 '#b2f2df'
    Rect $g 8 6 3 5 '#c8d3c0'; Rect $g 23 24 3 6 '#a4b4b3'
  }
}

function Troll($g, [int]$frame) {
  Rect $g 9 29 7 9 $edge; Rect $g 19 29 7 9 $edge
  Rect $g 10 30 5 7 '#6c8060'; Rect $g 20 30 5 7 '#6c8060'
  Rect $g 6 17 21 16 $edge; Rect $g 8 18 17 14 '#6b8b67'
  Rect $g 3 20 6 13 $edge; Rect $g 24 20 6 13 $edge
  Rect $g 4 22 4 9 '#7da272'; Rect $g 25 22 4 9 '#7da272'
  Rect $g 8 6 17 14 $edge; Rect $g 10 7 13 12 '#8bae74'
  Rect $g 5 11 5 7 $edge; Rect $g 24 11 5 7 $edge
  Rect $g 6 12 4 5 '#8bae74'; Rect $g 24 12 4 5 '#8bae74'
  Rect $g 12 11 3 2 '#e9d488'; Rect $g 20 11 2 2 '#c4bb87'
  Rect $g 13 11 1 2 $edge; Rect $g 20 11 1 2 $edge
  Rect $g 7 15 4 3 '#77936a'; Rect $g 11 18 7 2 '#4d4d41'
  Rect $g 12 19 2 2 '#e9e1bd'; Rect $g 17 19 2 2 '#e9e1bd'
  Rect $g 2 (9-$frame) 3 25 '#6d5540'; Rect $g 0 (7-$frame) 7 7 '#7d7c68'
}

function Sentinel($g, [int]$frame) {
  Rect $g 8 27 7 11 '#334d43'; Rect $g 18 27 7 11 '#334d43'
  Rect $g 7 35 9 3 '#45694a'; Rect $g 17 35 9 3 '#45694a'
  Rect $g 5 15 22 18 $edge; Rect $g 7 16 18 16 '#665d48'
  Rect $g 3 19 5 14 '#384b3b'; Rect $g 25 19 5 14 '#384b3b'
  Rect $g 4 (20+$frame) 3 12 '#6e7853'; Rect $g 26 (20-$frame) 3 12 '#6e7853'
  Rect $g 9 7 15 12 $edge; Rect $g 11 8 11 10 '#816c4e'
  Rect $g 8 3 4 9 '#5d754b'; Rect $g 21 3 4 9 '#5d754b'
  Rect $g 6 1 5 4 '#6e9d57'; Rect $g 22 0 5 4 '#6e9d57'
  Rect $g 11 12 3 2 '#b2edce'; Rect $g 19 12 3 2 '#b2edce'
  Rect $g 12 13 2 1 '#e8f8d0'; Rect $g 19 13 2 1 '#e8f8d0'
  Rect $g 12 22 9 7 '#267d79'; Rect $g 14 22 5 6 '#79dac5'
  Rect $g 15 23 2 4 '#e6f6ce'
  Rect $g 7 25 4 3 '#71a658'; Rect $g 23 21 4 4 '#71a658'
}

$sprites = @{
  'grey-wolf' = 'wolf'
  'goblin-scout' = 'scout'
  'goblin-slinger' = 'slinger'
  'forest-bandit' = 'bandit'
  'thornback-boar' = 'thornback-boar'
  'moss-golem' = 'moss-golem'
  'goblin-warleader' = 'warleader'
  'goblin-chieftain' = 'chieftain'
  'goblin-trailguard' = 'trailguard'
  'mountain-boar' = 'mountain-boar'
  'goblin-trapper' = 'trapper'
  'ridge-hawk' = 'hawk'
  'gorge-wisp' = 'wisp'
  'stone-golem' = 'stone-golem'
  'bridge-troll' = 'troll'
  'rootbound-sentinel' = 'sentinel'
}

foreach ($id in ($sprites.Keys | Sort-Object)) {
  $bitmap = [System.Drawing.Bitmap]::new(64, 40)
  $g = [System.Drawing.Graphics]::FromImage($bitmap)
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
  for ($frame = 0; $frame -lt 2; $frame++) {
    $g.TranslateTransform(32 * $frame, 0)
    switch ($sprites[$id]) {
      'wolf' { Wolf $g $frame }
      'bandit' { Bandit $g $frame }
      'thornback-boar' { Boar $g 'thornback-boar' $frame }
      'mountain-boar' { Boar $g 'mountain-boar' $frame }
      'hawk' { Hawk $g $frame }
      'wisp' { Wisp $g $frame }
      'moss-golem' { Golem $g 'moss-golem' $frame }
      'stone-golem' { Golem $g 'stone-golem' $frame }
      'troll' { Troll $g $frame }
      'sentinel' { Sentinel $g $frame }
      default { Goblin $g $sprites[$id] $frame }
    }
    $g.ResetTransform()
  }
  $path = Join-Path $outputDirectory "$id.png"
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bitmap.Dispose()
  Write-Output $path
}
