import type { EquipmentDefinition } from './types.js';

export const prototypeEquipment: EquipmentDefinition[] = [
  {
    id: 'copper-short-sword',
    name: 'Copper Short Sword',
    description: 'A bright, dependable blade for explorers taking their first steps beyond the frontier.',
    allowedSlots: ['mainHand'],
    handUsage: 1,
    bonuses: { attack: 2 },
    skillIds: ['stab'],
  },
  {
    id: 'wooden-shield',
    name: 'Wooden Shield',
    description: 'Honey-colored planks and a copper rim turn aside danger with cheerful resolve.',
    allowedSlots: ['secondary'],
    handUsage: 1,
    bonuses: { defense: 2, blockChance: 0.05 },
    skillIds: ['taunt'],
  },
  {
    id: 'wooden-sceptre',
    name: 'Wooden Sceptre',
    description: 'A mint crystal hums softly at its tip, eager to mend the hurts of the road.',
    allowedSlots: ['mainHand'],
    handUsage: 1,
    bonuses: { magic: 2 },
    skillIds: ['heal'],
  },
  {
    id: 'bone-talisman',
    name: 'Bone Talisman',
    description: 'A polished fang and colorful charms carrying the quiet luck of old trail songs.',
    allowedSlots: ['secondary'],
    handUsage: 1,
    bonuses: { magic: 2 },
    skillIds: [],
  },
  {
    id: 'copper-longsword',
    name: 'Copper Longsword',
    description: 'A heroic two-handed blade whose warm gleam promises adventures still to come.',
    allowedSlots: ['mainHand'],
    handUsage: 2,
    bonuses: { attack: 4 },
    skillIds: ['slice'],
  },
];
