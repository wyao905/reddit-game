import type { EquipmentLoadout } from './types.js';

export const prototypeLoadouts: Record<string, EquipmentLoadout> = {
  mara: {
    mainHand: 'copper-short-sword',
    secondary: 'wooden-shield',
  },
  tavi: {
    mainHand: 'wooden-sceptre',
    secondary: 'bone-talisman',
  },
  oren: {
    mainHand: 'copper-longsword',
  },
};
