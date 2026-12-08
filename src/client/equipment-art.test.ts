import { expect, it } from 'vitest';
import { equipmentLayerUrls, visualEquipmentLayers } from './equipment-art.js';

const icons = import.meta.glob('./assets/equipment/*.png');

it('has item icons and combat layers for every equipment definition', () => {
  const iconIds = Object.keys(icons).map((path) => path.split('/').at(-1)!.replace(/\.png$/, '')).sort();
  expect(iconIds).toHaveLength(54);
  expect(Object.keys(equipmentLayerUrls).sort()).toEqual(iconIds);
});

it('uses the same layer for Vanguard shop copies of an item', () => {
  expect(visualEquipmentLayers({ mainHand: 'vendor-wooden-short-sword' }))
    .toEqual(['wooden-short-sword']);
});
