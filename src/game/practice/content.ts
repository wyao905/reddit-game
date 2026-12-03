import { golemEncounter, prototypeSquad } from '../combat/fixtures.js';
import { prototypeEnemyRegistry } from '../combat/enemies/registry.js';
import type { CombatantDefinition } from '../combat/types.js';

export const practiceMemberNames = Object.fromEntries(
  prototypeSquad.map((member) => [member.id, member.name])
);

export const practiceBaseStats = {
  maxHealth: 48,
  attack: 9,
  defense: 4,
  magic: 9,
  resistance: 4,
  speed: 10,
  criticalChance: 0.05,
  criticalDamage: 1.5,
  blockChance: 0,
} as const;

type PracticeEnemy = 'wolf' | 'golem';

const enemyFactories: Record<PracticeEnemy, (instanceId: string) => CombatantDefinition> = {
  wolf: (instanceId) => prototypeEnemyRegistry.get('grey-wolf').create(instanceId, 4),
  golem: (instanceId) => ({ ...golemEncounter.enemies[0]!, id: instanceId }),
};

const practiceFights = [
  { name: 'Wolf Ambush', enemies: [['wolf-1', 'wolf'], ['wolf-2', 'wolf']] },
  { name: 'Stone Golem', enemies: [['stone-golem', 'golem']] },
  { name: 'Guardians of the Pass', enemies: [['wolf-3', 'wolf'], ['stone-golem', 'golem']] },
] as const;

export function getPracticeFight(number: number): { name: string; enemies: CombatantDefinition[] } {
  const fight = practiceFights[number - 1];
  if (!fight) throw new Error('Unknown practice fight.');
  return {
    name: fight.name,
    enemies: fight.enemies.map(([instanceId, enemyId]) => enemyFactories[enemyId](instanceId)),
  };
}
