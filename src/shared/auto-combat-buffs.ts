import type { AutoCombatBuffId } from './auto-combat.js';

export interface AutoCombatBuffDefinition {
  id: AutoCombatBuffId;
  name: string;
  description: (rank: number) => string;
}

export const combatBuffs: Record<AutoCombatBuffId, AutoCombatBuffDefinition> = {
  thorns: {
    id: 'thorns', name: 'Thorn Guard',
    description: (rank) => `When an ally is hit, deal ${rank * 2} damage to the attacker.`,
  },
  'echo-strike': {
    id: 'echo-strike', name: 'Echo Strike',
    description: (rank) => `Every fourth squad action deals ${rank * 4} damage to a random enemy.`,
  },
  'healing-pulse': {
    id: 'healing-pulse', name: 'Healing Pulse',
    description: (rank) => `Every fourth squad action heals the weakest ally for ${rank * 4} HP.`,
  },
  fleet: {
    id: 'fleet', name: 'Fleet Steps',
    description: (rank) => `Each squad member gains ${rank * 2} speed.`,
  },
  vitality: {
    id: 'vitality', name: 'Vitality',
    description: (rank) => `Each squad member gains ${rank * 8} maximum HP.`,
  },
  precision: {
    id: 'precision', name: 'Precision',
    description: (rank) => `Each squad member gains ${rank * 5}% critical chance.`,
  },
  'blade-rhythm': {
    id: 'blade-rhythm', name: 'Blade Rhythm',
    description: (rank) => `Every third blade skill makes a follow-up strike at ${rank * 50}% Attack damage.`,
  },
  'shield-riposte': {
    id: 'shield-riposte', name: 'Shield Riposte',
    description: (rank) => `A squad member struck while taunting deals ${rank * 4} damage back.`,
  },
  'restoration-echo': {
    id: 'restoration-echo', name: 'Restoration Echo',
    description: (rank) => `Healing skills also restore ${rank * 40}% of their healing power to another injured ally.`,
  },
};
