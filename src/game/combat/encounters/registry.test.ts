import { describe, expect, it } from 'vitest';
import type { RandomSource } from '../../random.js';
import type { CombatEncounterModel } from './combat-encounter-model.js';
import { CombatEncounterRegistry } from './registry.js';

function model(id: string, weight: number, minimumLevel: number): CombatEncounterModel {
  return {
    id, pools: ['test'], weight,
    supportsLevel: (level) => level >= minimumLevel,
    create: () => ({ name: id, enemies: [{ modelId: id, count: 1 }] }),
  };
}

function roll(value: number): RandomSource { return { next: () => value }; }

describe('weighted combat encounter selection', () => {
  const registry = new CombatEncounterRegistry([model('basic', 3, 1), model('elite', 1, 4)]);

  it('excludes elites below their minimum level', () => {
    expect(registry.select(3, roll(0.99), 'test').id).toBe('basic');
  });

  it('reserves one quarter of this example pool for the elite', () => {
    expect(registry.select(4, roll(0.74), 'test').id).toBe('basic');
    expect(registry.select(4, roll(0.75), 'test').id).toBe('elite');
  });
});
