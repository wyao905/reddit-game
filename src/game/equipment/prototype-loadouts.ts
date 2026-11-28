import type { EquipmentLoadout } from './types.js';

export const prototypeLoadouts: Record<string, EquipmentLoadout> = {
  mara: {
    mainHand: 'copper-short-sword',
    offHand: 'wooden-shield',
  },
  tavi: {
    mainHand: 'wooden-sceptre',
    offHand: 'bone-talisman',
  },
  oren: {
    mainHand: 'copper-longsword',
  },
};
