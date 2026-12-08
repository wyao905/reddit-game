import { describe, expect, it } from 'vitest';
import { prototypeSquad } from '../combat/fixtures.js';
import { equipCombatant, equipSquad, resolveLoadout } from './loadout.js';
import { prototypeLoadouts } from './prototype-loadouts.js';
import { EquipmentRegistry, prototypeEquipmentRegistry } from './registry.js';
import type { EquipmentDefinition } from './types.js';
import { prototypeSkillRegistry } from '../skills/registry.js';

describe('equipment loadouts', () => {
  it('derives starter stats and reusable skill IDs from equipment', () => {
    const squad = equipSquad(
      prototypeSquad,
      prototypeLoadouts,
      prototypeEquipmentRegistry
    );
    const mara = squad.find((member) => member.id === 'member-1');
    const tavi = squad.find((member) => member.id === 'member-3');
    const oren = squad.find((member) => member.id === 'member-2');

    expect(mara).toMatchObject({
      attack: 11,
      defense: 6,
      blockChance: 0.05,
      availableSkillIds: ['stab', 'taunt'],
    });
    expect(tavi).toMatchObject({
      magic: 12,
      availableSkillIds: ['heal'],
    });
    expect(oren).toMatchObject({
      attack: 13,
      availableSkillIds: ['slice'],
    });
  });

  it('allows the three armor slots and accessory slot to remain empty', () => {
    const mara = prototypeSquad[0];
    if (!mara) throw new Error('Missing Mara fixture.');

    expect(
      equipCombatant(mara, prototypeLoadouts['member-1'] ?? {}, prototypeEquipmentRegistry)
    ).toBeDefined();
  });

  it('rejects an off-hand item beside a two-handed weapon', () => {
    expect(() =>
      resolveLoadout(
        {
          mainHand: 'copper-longsword',
          secondary: 'copper-buckler',
        },
        prototypeEquipmentRegistry
      )
    ).toThrow('Copper Longsword requires both hands and blocks Secondary.');
  });

  it('rejects equipment placed in an unsupported slot', () => {
    expect(() =>
      resolveLoadout(
        { head: 'copper-short-sword' },
        prototypeEquipmentRegistry
      )
    ).toThrow('Copper Short Sword cannot be equipped in head.');
  });

  it('rejects equipment that references an unknown skill', () => {
    const invalid: EquipmentDefinition = {
      baseSellPrice: 1,
      id: 'invalid-item',
      name: 'Invalid Item',
      description: 'Invalid test equipment.',
      rarity: 'common',
      itemLevel: 1,
      themeTags: ['test'],
      allowedSlots: ['accessory'],
      bonuses: {},
      skillIds: ['missing-skill'],
      classifications: [],
    };

    expect(
      () => new EquipmentRegistry([invalid], prototypeSkillRegistry)
    ).toThrow('Unknown skill model "missing-skill".');
  });

  it('supports equipment that increases speed', () => {
    const swiftAccessory: EquipmentDefinition = {
      baseSellPrice: 1,
      id: 'swift-accessory',
      name: 'Swift Accessory',
      description: 'Swift test equipment.',
      rarity: 'common',
      itemLevel: 1,
      themeTags: ['test'],
      allowedSlots: ['accessory'],
      bonuses: { speed: 2 },
      skillIds: [],
      classifications: [],
    };
    const registry = new EquipmentRegistry(
      [swiftAccessory],
      prototypeSkillRegistry
    );
    const mara = prototypeSquad[0];
    if (!mara) throw new Error('Missing Mara fixture.');

    expect(
      equipCombatant(mara, { accessory: swiftAccessory.id }, registry).speed
    ).toBe(mara.speed + 2);
  });
});
