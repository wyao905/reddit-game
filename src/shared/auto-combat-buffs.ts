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
  'heavy-hit': { id: 'heavy-hit', name: 'Heavy Hit',
    description: (rank) => `Physical skills deal ${rank * 20}% more damage to enemies above 70% HP.` },
  executioner: { id: 'executioner', name: 'Executioner',
    description: (rank) => `Physical skills deal ${rank * 20}% more damage to enemies below 30% HP.` },
  'arcane-echo': { id: 'arcane-echo', name: 'Arcane Echo',
    description: (rank) => `Every third magic skill repeats at ${rank * 25}% power.` },
  'spell-surge': { id: 'spell-surge', name: 'Spell Surge',
    description: (rank) => `Every third magic skill gains ${rank * 25}% power.` },
  'leeching-strike': { id: 'leeching-strike', name: 'Leeching Strike',
    description: (rank) => `Melee skills heal their user for ${rank * 10}% of damage dealt.` },
  cleave: { id: 'cleave', name: 'Cleave',
    description: (rank) => `Melee skills hit other enemies for ${rank * 20}% Attack damage.` },
  deadeye: { id: 'deadeye', name: 'Deadeye',
    description: (rank) => `Ranged skills gain ${rank * 5}% critical chance.` },
  'opening-volley': { id: 'opening-volley', name: 'Opening Volley',
    description: (rank) => `Each member's first ranged skill in a fight gains ${rank * 30}% power.` },
  pierce: { id: 'pierce', name: 'Pierce',
    description: (rank) => `Projectile skills ignore up to ${Math.min(100, rank * 20)}% of enemy Defense or Resistance.` },
  ricochet: { id: 'ricochet', name: 'Ricochet',
    description: (rank) => `Projectile skills hit another enemy for ${rank * 30}% damage.` },
  'shield-slam': { id: 'shield-slam', name: 'Shield Slam',
    description: (rank) => `Defensive skills also deal ${rank * 30}% Attack damage to a random enemy.` },
  bulwark: { id: 'bulwark', name: 'Bulwark',
    description: (rank) => `Defensive skills also heal their user for ${rank * 2} HP.` },
  might: { id: 'might', name: 'Might',
    description: (rank) => `Each squad member gains ${rank * 2} Attack.` },
  spellcraft: { id: 'spellcraft', name: 'Spellcraft',
    description: (rank) => `Each squad member gains ${rank * 2} Magic.` },
  'iron-skin': { id: 'iron-skin', name: 'Iron Skin',
    description: (rank) => `Each squad member gains ${rank * 2} Defense.` },
  warding: { id: 'warding', name: 'Warding',
    description: (rank) => `Each squad member gains ${rank * 2} Resistance.` },
  ferocity: { id: 'ferocity', name: 'Ferocity',
    description: (rank) => `Each squad member gains ${rank * 15}% critical damage.` },
  steadfast: { id: 'steadfast', name: 'Steadfast',
    description: (rank) => `Each squad member gains up to ${Math.min(75, rank * 5)}% block chance.` },
  aftercare: { id: 'aftercare', name: 'Aftercare',
    description: (rank) => `After a victory, heal each living member for ${rank * 5} HP.` },
  'second-wind': { id: 'second-wind', name: 'Second Wind',
    description: (rank) => `When an enemy falls, heal the weakest living member for ${rank * 3} HP.` },
  'death-defiance': { id: 'death-defiance', name: 'Death Defiance',
    description: (rank) => `Once per fight, a fatal hit leaves a squad member with up to ${rank * 5} HP.` },
};
