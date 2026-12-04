import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from '../equipment/profile.js';
import { prototypeEnemyRegistry } from '../combat/enemies/registry.js';
import { createAutoCombatSquadSnapshot } from './squad.js';
import { AUTO_COMBAT_FIGHT_LIMIT_MS, resolveAutoCombatFight } from './engine.js';

function squadWithWeapons() {
  const profile = createStarterEquipmentProfile();
  profile.loadouts.mara = { mainHand: 'starter-short-sword-1', secondary: 'starter-cask-lid-buckler' };
  profile.loadouts.tavi = { mainHand: 'starter-gnarled-branch' };
  return createAutoCombatSquadSnapshot(profile);
}

const enemies = {
  name: 'Wolf Encounter',
  enemies: [
    prototypeEnemyRegistry.get('grey-wolf').create('wolf-1', 1),
    prototypeEnemyRegistry.get('grey-wolf').create('wolf-2', 1),
  ],
};

describe('expedition auto combat', () => {
  it('uses the equipped main skill, then secondary skill, and punches without a main weapon', () => {
    const fight = resolveAutoCombatFight(1, enemies, squadWithWeapons(), {}, undefined, 17);
    const mara = fight.actions.filter((action) => action.actorId === 'mara');
    expect(mara[0]?.label).toBe('Stab');
    expect(mara[1]?.label).toBe('Taunt');
    expect(mara[0]?.at).toBe(mara[1]?.at);
    expect(fight.actions.some((action) => action.actorId === 'oren' && action.label === 'Punch')).toBe(true);
  });

  it('does not revive a downed member when entering the next fight', () => {
    const fight = resolveAutoCombatFight(2, enemies, squadWithWeapons(), { vitality: 1 },
      { mara: 0, oren: 12, tavi: 12 }, 19);
    expect(fight.units.find((unit) => unit.id === 'mara')?.health).toBe(0);
    expect(fight.actions.some((action) => action.actorId === 'mara')).toBe(false);
  });

  it('ends a fight after three simulated minutes', () => {
    const healers = squadWithWeapons().map(({ secondarySkillId: _skill, ...member }) => ({ ...member, mainSkillId: 'heal' }));
    const fight = resolveAutoCombatFight(1, enemies, healers, {}, undefined, 3);
    expect(fight.result).toBe('timeout');
    expect(fight.duration).toBe(AUTO_COMBAT_FIGHT_LIMIT_MS);
  });
});
