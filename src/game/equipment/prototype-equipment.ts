import type { EquipmentDefinition } from './types.js';

export const prototypeEquipment: EquipmentDefinition[] = [
  {
    id: 'copper-short-sword',
    name: 'Copper Short Sword',
    allowedSlots: ['mainHand'],
    handUsage: 1,
    bonuses: { attack: 2 },
    skillIds: ['stab'],
  },
  {
    id: 'wooden-shield',
    name: 'Wooden Shield',
    allowedSlots: ['offHand'],
    handUsage: 1,
    bonuses: { defense: 2, blockChance: 0.05 },
    skillIds: ['taunt'],
  },
  {
    id: 'wooden-sceptre',
    name: 'Wooden Sceptre',
    allowedSlots: ['mainHand'],
    handUsage: 1,
    bonuses: { magic: 2 },
    skillIds: ['heal'],
  },
  {
    id: 'bone-talisman',
    name: 'Bone Talisman',
    allowedSlots: ['offHand'],
    handUsage: 1,
    bonuses: { magic: 2 },
    skillIds: [],
  },
  {
    id: 'copper-longsword',
    name: 'Copper Longsword',
    allowedSlots: ['mainHand'],
    handUsage: 2,
    bonuses: { attack: 4 },
    skillIds: ['slice'],
  },
];
