import type { EquipmentDefinition } from './types.js';

export const prototypeEquipment: EquipmentDefinition[] = [
  {
    id: 'copper-short-sword',
    name: 'Copper Short Sword',
    allowedSlots: ['mainHand'],
    handedness: 'one-handed',
    bonuses: { attack: 2 },
    skillIds: ['stab'],
  },
  {
    id: 'wooden-shield',
    name: 'Wooden Shield',
    allowedSlots: ['offHand'],
    handedness: 'one-handed',
    bonuses: { defense: 2, blockChance: 0.05 },
    skillIds: ['taunt'],
  },
  {
    id: 'wooden-sceptre',
    name: 'Wooden Sceptre',
    allowedSlots: ['mainHand'],
    handedness: 'one-handed',
    bonuses: { magic: 2 },
    skillIds: ['heal'],
  },
  {
    id: 'bone-talisman',
    name: 'Bone Talisman',
    allowedSlots: ['offHand'],
    handedness: 'one-handed',
    bonuses: { magic: 2 },
    skillIds: [],
  },
  {
    id: 'copper-longsword',
    name: 'Copper Longsword',
    allowedSlots: ['mainHand'],
    handedness: 'two-handed',
    bonuses: { attack: 4 },
    skillIds: ['slice'],
  },
];
