-- Run with Aseprite --batch --script this-file.lua from the repository root.
-- Every mark is placed on the native 20x28 pixel grid before export.
local output = app.params.out or "src/client/assets/practice/"
local pixel = app.pixelColor

local function color(hex)
  return pixel.rgba(tonumber(hex:sub(1, 2), 16), tonumber(hex:sub(3, 4), 16), tonumber(hex:sub(5, 6), 16), 255)
end

local dark = color("273039")
local light = color("EAD4AC")
local shadow = color("BA9878")

local function rect(image, x, y, w, h, ink)
  for py = y, y + h - 1 do
    for px = x, x + w - 1 do image:drawPixel(px, py, ink) end
  end
end

local function adventurer(image, palette, raised)
  local lift = raised and -1 or 0
  -- Boots and legs.
  rect(image, 5, 20 + lift, 5, 7, dark)
  rect(image, 11, 20 + lift, 5, 7, dark)
  rect(image, 6, 21 + lift, 3, 4, palette.trousers)
  rect(image, 12, 21 + lift, 3, 4, palette.trousers)
  rect(image, 4, 25 + lift, 6, 2, palette.boots)
  rect(image, 11, 25 + lift, 6, 2, palette.boots)
  -- Body and arms.
  rect(image, 4, 11 + lift, 12, 11, dark)
  rect(image, 5, 12 + lift, 10, 8, palette.coat)
  rect(image, 5, 19 + lift, 10, 2, palette.trim)
  rect(image, 2, 12 + lift, 3, 8, dark)
  rect(image, 2, 13 + lift, 2, 5, palette.coat)
  rect(image, 2, 18 + lift, 3, 2, light)
  rect(image, 16, 12 + lift, 3, 8, dark)
  rect(image, 17, 13 + lift, 2, 5, palette.coat)
  rect(image, 16, 18 + lift, 3, 2, light)
  -- Neck and head.
  rect(image, 8, 10 + lift, 5, 3, shadow)
  rect(image, 5, 2 + lift, 11, 10, dark)
  rect(image, 6, 3 + lift, 9, 8, light)
  rect(image, 5, 2 + lift, 11, 4, palette.hair)
  rect(image, 5, 4 + lift, 2, 5, palette.hair)
  rect(image, 14, 4 + lift, 2, 3, palette.hair)
  rect(image, 8, 7 + lift, 1, 1, dark)
  rect(image, 12, 7 + lift, 1, 1, dark)
  rect(image, 9, 10 + lift, 3, 1, shadow)
  rect(image, 9, 13 + lift, 3, 4, palette.trim)
  if raised then
    rect(image, 17, 10, 2, 4, palette.coat)
    rect(image, 17, 9, 2, 2, light)
  end
end

local function wolf(image, raised)
  local lift = raised and -1 or 0
  local fur = color("858E95")
  local furLight = color("B4B9B7")
  local ear = color("D89D9C")
  -- Tail, body, legs, head and pointed ears.
  rect(image, 15, 12 + lift, 4, 3, dark)
  rect(image, 17, 9 + lift, 2, 4, fur)
  rect(image, 5, 12 + lift, 12, 9, dark)
  rect(image, 6, 13 + lift, 10, 6, fur)
  rect(image, 7, 18 + lift, 8, 2, furLight)
  rect(image, 6, 20 + lift, 3, 6, dark)
  rect(image, 13, 20 + lift, 3, 6, dark)
  rect(image, 7, 21 + lift, 2, 4, fur)
  rect(image, 14, 21 + lift, 2, 4, fur)
  rect(image, 2, 8 + lift, 9, 10, dark)
  rect(image, 3, 9 + lift, 7, 8, fur)
  rect(image, 3, 6 + lift, 3, 4, dark)
  rect(image, 8, 5 + lift, 3, 5, dark)
  rect(image, 4, 7 + lift, 1, 2, ear)
  rect(image, 9, 6 + lift, 1, 2, ear)
  rect(image, 1, 13 + lift, 5, 3, dark)
  rect(image, 2, 13 + lift, 4, 2, furLight)
  rect(image, 1, 14 + lift, 1, 1, dark)
  rect(image, 5, 11 + lift, 1, 1, color("F2C66F"))
end

local function golem(image, raised)
  local lift = raised and -1 or 0
  local stone = color("838F85")
  local stoneLight = color("B3BEA9")
  local moss = color("617E59")
  rect(image, 3, 11 + lift, 14, 12, dark)
  rect(image, 4, 12 + lift, 12, 9, stone)
  rect(image, 5, 13 + lift, 9, 3, stoneLight)
  rect(image, 2, 11 + lift, 3, 10, dark)
  rect(image, 2, 12 + lift, 2, 7, stone)
  rect(image, 16, 11 + lift, 3, 10, dark)
  rect(image, 17, 12 + lift, 2, 7, stone)
  rect(image, 5, 21 + lift, 5, 6, dark)
  rect(image, 11, 21 + lift, 5, 6, dark)
  rect(image, 6, 22 + lift, 3, 4, stone)
  rect(image, 12, 22 + lift, 3, 4, stone)
  rect(image, 5, 3 + lift, 11, 9, dark)
  rect(image, 6, 4 + lift, 9, 7, stone)
  rect(image, 7, 4 + lift, 6, 2, stoneLight)
  rect(image, 7, 8 + lift, 2, 1, color("F2C66F"))
  rect(image, 12, 8 + lift, 2, 1, color("F2C66F"))
  rect(image, 12, 15 + lift, 3, 2, moss)
  rect(image, 4, 6 + lift, 2, 2, moss)
end

local sprites = {
  { name = "mara", draw = function(image, raised) adventurer(image, {
    hair = color("8C5346"), coat = color("436E9B"), trim = color("E6BA70"),
    trousers = color("48566A"), boots = color("5A463A") }, raised) end },
  { name = "oren", draw = function(image, raised) adventurer(image, {
    hair = color("4C3B37"), coat = color("69804D"), trim = color("D9B880"),
    trousers = color("4B5946"), boots = color("564237") }, raised) end },
  { name = "tavi", draw = function(image, raised) adventurer(image, {
    hair = color("D1B672"), coat = color("8268A2"), trim = color("E6CCA1"),
    trousers = color("695B78"), boots = color("524453") }, raised) end },
  { name = "wolf", draw = wolf },
  { name = "golem", draw = golem },
}

for _, entry in ipairs(sprites) do
  local sprite = Sprite(20, 28, ColorMode.RGB)
  sprite.layers[1].name = "Pixels"
  local first = Image(20, 28, ColorMode.RGB)
  local second = Image(20, 28, ColorMode.RGB)
  entry.draw(first, false)
  entry.draw(second, true)
  sprite:newCel(sprite.layers[1], sprite.frames[1], first)
  sprite:newFrame()
  sprite:newCel(sprite.layers[1], sprite.frames[2], second)
  sprite:saveCopyAs(output .. entry.name .. ".aseprite")
  local sheet = Image(40, 28, ColorMode.RGB)
  sheet:drawImage(first, Point(0, 0))
  sheet:drawImage(second, Point(20, 0))
  sheet:saveAs(output .. entry.name .. ".png")
  sprite:close()
end
