import { describe, expect, it } from 'vitest';
import { prototypeSquad } from './fixtures.js';
import {
  applyBasicAttack,
  createTurnCombat,
  type TurnCombatState,
} from './turn-engine.js';
import type { CombatantDefinition, EncounterDefinition } from './types.js';

describe('turn combat engine', () => {
  it('waits for the fastest squad member and advances one player decision', () => {
    const started = createTurnCombat(createEncounter(), 123);
    const advanced = attackFirstLivingEnemy(started);

    expect(started.currentActorId).toBe('oren');
    expect(advanced.currentActorId).toBe('mara');
    expect(advanced.version).toBe(1);
    expect(advanced.enemies[0]?.health).toBeLessThan(
      advanced.enemies[0]?.maxHealth ?? 0
    );
  });

  it('gives a player character priority over an enemy on a speed tie', () => {
    const member = { ...prototypeSquad[0], speed: 11 } as CombatantDefinition;
    const state = createTurnCombat(
      createEncounter([member], [createWolf('wolf-1', 11)]),
      9
    );

    expect(state.currentActorId).toBe(member.id);
    expect(state.recentActions).toHaveLength(0);
  });

  it('uses fixed lineup order when lowest health percentages are tied', () => {
    let state = createTurnCombat(createEncounter(), 44);
    state = attackFirstLivingEnemy(state); // Oren
    state = attackFirstLivingEnemy(state); // Mara, then all wolves act

    const enemyTargets = state.recentActions
      .filter((entry) => entry.actorId.startsWith('wolf-'))
      .map((entry) => entry.targetIds[0]);
    expect(enemyTargets.length).toBeGreaterThan(0);
    expect(enemyTargets.every((targetId) => targetId === 'mara')).toBe(true);
    expect(state.currentActorId).toBe('tavi');
  });

  it('starts a new round after every living combatant had one turn', () => {
    let state = createTurnCombat(createEncounter(), 12);
    state = attackFirstLivingEnemy(state);
    state = attackFirstLivingEnemy(state);
    state = attackFirstLivingEnemy(state);

    expect(state.round).toBe(2);
    expect(state.currentActorId).toBe('oren');
  });

  it('rejects stale or duplicate player actions', () => {
    const state = createTurnCombat(createEncounter(), 82);
    const target = state.enemies[0];
    if (!target || !state.currentActorId) throw new Error('Missing combat turn.');
    const action = {
      kind: 'basic-attack' as const,
      actorId: state.currentActorId,
      targetId: target.id,
      version: state.version,
    };
    const advanced = applyBasicAttack(state, action);

    expect(() => applyBasicAttack(advanced, action)).toThrow(
      'Combat has already advanced.'
    );
  });

  it('plays through multiple enemies to a server-calculated victory', () => {
    let state = createTurnCombat(createEncounter(), 55);

    for (let decisions = 0; state.result === 'active' && decisions < 100; decisions += 1) {
      state = attackFirstLivingEnemy(state);
    }

    expect(state.result).toBe('victory');
    expect(state.enemies.every((enemy) => enemy.health === 0)).toBe(true);
  });
});

function attackFirstLivingEnemy(state: TurnCombatState): TurnCombatState {
  const target = state.enemies.find((enemy) => enemy.health > 0);
  if (!target || !state.currentActorId) throw new Error('Missing combat turn.');
  return applyBasicAttack(state, {
    kind: 'basic-attack',
    actorId: state.currentActorId,
    targetId: target.id,
    version: state.version,
  });
}

function createEncounter(
  squad: CombatantDefinition[] = prototypeSquad.map((member) => ({ ...member })),
  enemies: CombatantDefinition[] = [
    createWolf('wolf-1', 11),
    createWolf('wolf-2', 11),
    createWolf('wolf-3', 11),
  ]
): EncounterDefinition {
  return {
    id: 'turn-test',
    name: 'Turn test',
    squad,
    enemies,
  };
}

function createWolf(id: string, speed: number): CombatantDefinition {
  return {
    id,
    name: 'Grey Wolf',
    side: 'enemy',
    maxHealth: 24,
    attack: 9,
    defense: 2,
    magic: 0,
    resistance: 2,
    speed,
    criticalChance: 0,
    criticalDamage: 1.5,
    basicAttackType: 'physical',
  };
}
