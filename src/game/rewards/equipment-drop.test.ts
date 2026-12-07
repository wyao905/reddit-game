import { describe, expect, it } from 'vitest';
import { prototypeEquipmentRegistry } from '../equipment/registry.js';
import type { RandomSource } from '../random.js';
import { rollEquipmentDrops } from './equipment-drop.js';

const frontierArea = {
  minimumItemLevel: 1,
  maximumItemLevel: 10,
  themeTags: ['frontier'],
};

describe('equipment drop roller', () => {
  it('awards nothing for a failed expedition without consuming randomness', () => {
    const random = sequence([]);
    expect(rollEquipmentDrops(
      { expeditionSucceeded: false, area: frontierArea },
      random,
      prototypeEquipmentRegistry
    )).toEqual([]);
    expect(random.calls()).toBe(0);
  });

  it('uses independent 50% regular and 10% rare success checks', () => {
    expect(roll([0.5, 0.1])).toEqual([]);
    expect(roll([0.49, 0.1, 0, 0])).toEqual(['leather-helmet']);
    expect(roll([0.5, 0.09, 0, 0])).toEqual(['steel-helmet']);
    expect(roll([0.49, 0.09, 0, 0, 0.85, 0.99])).toEqual([
      'leather-helmet',
      'mythril-buckler',
    ]);
  });

  it('adds one guaranteed rare item after a successful boss expedition', () => {
    const drops = rollEquipmentDrops(
      { expeditionSucceeded: true, bossVictory: true, area: frontierArea },
      sequence([0.5, 0.1, 0.5]),
      prototypeEquipmentRegistry
    );
    expect(drops).toHaveLength(1);
    expect(prototypeEquipmentRegistry.get(drops[0]!).rarity).toBe('rare');
  });

  it.each([
    [0.499, 'leather-helmet'],
    [0.5, 'copper-helmet'],
    [0.849, 'copper-helmet'],
    [0.85, 'steel-helmet'],
    [0.949, 'steel-helmet'],
    [0.95, 'mythril-short-sword'],
  ])('maps a regular rarity roll of %s to the approved tier', (
    rarityRoll,
    expectedDefinitionId
  ) => {
    expect(roll([0, 0.1, rarityRoll, 0])).toEqual([
      expectedDefinitionId,
    ]);
  });

  it.each([
    [0.849, 'steel-helmet'],
    [0.85, 'mythril-short-sword'],
  ])('maps a rare rarity roll of %s to the approved tier', (
    rarityRoll,
    expectedDefinitionId
  ) => {
    expect(roll([0.5, 0, rarityRoll, 0])).toEqual([
      expectedDefinitionId,
    ]);
  });

  it('fails loudly when the area cannot provide every rollable rarity', () => {
    expect(() => rollEquipmentDrops(
      {
        expeditionSucceeded: true,
        area: { ...frontierArea, themeTags: ['haunted'] },
      },
      sequence([0.5, 0.1]),
      prototypeEquipmentRegistry
    )).toThrow(
      "No common equipment is eligible for this area's level and themes."
    );
  });

  it('rejects invalid area configuration before rolling', () => {
    expect(() => rollEquipmentDrops(
      {
        expeditionSucceeded: true,
        area: { ...frontierArea, maximumItemLevel: 0 },
      },
      sequence([]),
      prototypeEquipmentRegistry
    )).toThrow('Equipment drop area level range is invalid.');
  });
});

function roll(values: number[]): string[] {
  return rollEquipmentDrops(
    { expeditionSucceeded: true, area: frontierArea },
    sequence(values),
    prototypeEquipmentRegistry
  );
}

function sequence(values: number[]): RandomSource & { calls(): number } {
  let index = 0;
  return {
    next() {
      const value = values[index];
      if (value === undefined) throw new Error('Test random sequence exhausted.');
      index += 1;
      return value;
    },
    calls() {
      return index;
    },
  };
}
