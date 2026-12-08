import type { VisualEquipment } from '../shared/auto-combat.js';

const files = import.meta.glob<string>('./assets/auto-combat/equipment/*.png', {
  eager: true, query: '?url', import: 'default',
});

export const equipmentLayerUrls: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.split('/').at(-1)!.replace(/\.png$/, ''), url])
);

const layerOrder: Array<keyof VisualEquipment> = [
  'leggings', 'chest', 'head', 'mainHand', 'secondary', 'accessory',
];

export function visualEquipmentLayers(equipment?: VisualEquipment): string[] {
  return layerOrder.flatMap((slot) => {
    const id = equipment?.[slot]?.replace(/^vendor-/, '');
    return id && equipmentLayerUrls[id] ? [id] : [];
  });
}
