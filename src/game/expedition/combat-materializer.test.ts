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
  });

  it('scales enemy stats from the template base level', () => {
    const encounter = createEncounter({ ...plannedCombat, level: 5 });

    expect(encounter.enemies[0]).toMatchObject({
      maxHealth: 28,
      attack: 11,
      defense: 3,
      resistance: 3,
    });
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
