import type { EquipmentLoadout } from './types.js';

export const prototypeLoadouts: Record<string, EquipmentLoadout> = {
  mara: {
    mainHand: 'copper-short-sword',
    secondary: 'copper-buckler',
  },
  tavi: {
    mainHand: 'gnarled-branch',
    secondary: 'raven-claw-talisman',
  },
  oren: {
    mainHand: 'copper-longsword',
  },
};
