import { describe, expect, it } from 'vitest';
import { prototypeCombatEncounterRegistry } from '../combat/encounters/registry.js';
import { BeastModel } from '../combat/enemies/beast-model.js';
import { EnemyModel } from '../combat/enemies/enemy-model.js';
import { GreyWolfModel } from '../combat/enemies/grey-wolf-model.js';
import { prototypeEnemyRegistry } from '../combat/enemies/registry.js';
import { WolfModel } from '../combat/enemies/wolf-model.js';
import { prototypeSquad } from '../combat/fixtures.js';
import { materializeCombatEncounter } from './combat-materializer.js';
import type { PlannedCombatEncounter } from './types.js';

const plannedCombat: PlannedCombatEncounter = {
  kind: 'combat',
  position: 2,
  seed: 1_234,
  combatNumber: 1,
  level: 4,
  difficulty: 'normal',
};

describe('materializeCombatEncounter', () => {
  it('reproduces the same encounter from the same plan and catalog', () => {
    const first = createEncounter(plannedCombat);
    const second = createEncounter(plannedCombat);

    expect(second).toEqual(first);
  });

  it('uses a reusable combat model to create individual enemies', () => {
    const encounter = createEncounter(plannedCombat);

    expect(encounter.combatModelId).toBe('wolf-ambush');
    expect(encounter.enemies.map((enemy) => enemy.id)).toEqual([
      'grey-wolf-1',
      'grey-wolf-2',
      'grey-wolf-3',
    ]);
    expect(encounter.enemies.map((enemy) => enemy.modelId)).toEqual([
      'grey-wolf', 'grey-wolf', 'grey-wolf',
    ]);
    expect(encounter.experienceByEnemyId).toEqual({
      'grey-wolf-1': 7, 'grey-wolf-2': 7, 'grey-wolf-3': 7,
    });
  });

  it('assigns XP by enemy model and level', () => {
    const baseXp = {
      'grey-wolf': 8, 'goblin-scout': 8, 'badland-hyena': 10,
      'gnoll-scout': 12, 'snow-wolf': 10, 'snow-troll-scout': 15,
    } as const;
    for (const [id, xp] of Object.entries(baseXp)) {
      const model = prototypeEnemyRegistry.get(id);
      expect(model.experienceAtLevel(1)).toBe(Math.ceil(xp / 2));
      expect(model.experienceAtLevel(5)).toBe(Math.ceil((xp + 8) / 2));
    }
  });

  it('uses explicit per-level gains for early enemies while preserving level 5 stats', () => {
    const early = createEncounter({ ...plannedCombat, level: 1 });
    const encounter = createEncounter({ ...plannedCombat, level: 5 });

    expect(early.enemies[0]).toMatchObject({
      maxHealth: 12,
      attack: 3,
      defense: 0,
      resistance: 0,
    });
    expect(encounter.enemies[0]).toMatchObject({
      maxHealth: 28,
      attack: 11,
      defense: 3,
      resistance: 3,
    });
  });

  it('keeps every frontier enemy valid from levels 1 to 5', () => {
    const levelFour = [
      ['grey-wolf', 24, 9, 2],
      ['goblin-scout', 20, 9, 2],
      ['badland-hyena', 22, 9, 2],
      ['gnoll-scout', 27, 10, 2],
      ['snow-wolf', 26, 9, 3],
      ['snow-troll-scout', 32, 11, 2],
    ] as const;
    for (const [id, health, attack, resistance] of levelFour) {
      const model = prototypeEnemyRegistry.get(id);
      for (let level = 1; level <= 5; level += 1) {
        const enemy = model.create(id, level);
        expect(enemy.maxHealth).toBeGreaterThan(0);
        expect(enemy.attack).toBeGreaterThanOrEqual(0);
        expect(enemy.defense).toBeGreaterThanOrEqual(0);
        expect(enemy.resistance).toBeGreaterThanOrEqual(0);
      }
      expect(model.create(id, 4)).toMatchObject({ maxHealth: health, attack, resistance });
    }
  });

  it('uses the approved shallow enemy inheritance chain', () => {
    const wolf = new GreyWolfModel();

    expect(wolf).toBeInstanceOf(WolfModel);
    expect(wolf).toBeInstanceOf(BeastModel);
    expect(wolf).toBeInstanceOf(EnemyModel);
  });

  it('reports when no template supports the planned level', () => {
    expect(() =>
      materializeCombatEncounter(
        { ...plannedCombat, level: 8 },
        prototypeSquad,
        prototypeCombatEncounterRegistry,
        prototypeEnemyRegistry
      )
    ).toThrow('No combat encounter models support level 8.');
  });
});

function createEncounter(planned: PlannedCombatEncounter) {
  return materializeCombatEncounter(
    planned,
    prototypeSquad,
    prototypeCombatEncounterRegistry,
    prototypeEnemyRegistry
  );
}
