import { describe, expect, it } from 'vitest';
import { resolvePracticeFight, PRACTICE_FIGHT_LIMIT_MS } from './engine.js';
import { choosePracticeBuff, createPracticeRun } from './run.js';
import { createPracticeSquadSnapshot } from './squad.js';
import { createStarterEquipmentProfile, type EquipmentProfile } from '../equipment/profile.js';

function equippedProfile(): EquipmentProfile {
  const profile = createStarterEquipmentProfile();
  profile.inventory.push(
    { instanceId: 'test-longsword', definitionId: 'wooden-longsword' },
    { instanceId: 'test-chicken-bones', definitionId: 'chicken-bones' }
  );
  profile.loadouts = {
    mara: { mainHand: 'starter-short-sword-1', secondary: 'starter-cask-lid-buckler' },
    oren: { mainHand: 'test-longsword' },
    tavi: { mainHand: 'starter-gnarled-branch', secondary: 'test-chicken-bones' },
  };
  return profile;
}

const squad = createPracticeSquadSnapshot(equippedProfile());

describe('practice auto combat', () => {
  it('uses the main skill before the secondary skill on each action interval', () => {
    const fight = resolvePracticeFight(1, squad, {}, undefined, 17);
    const maraActions = fight.actions.filter((action) => action.actorId === 'mara');
    expect(maraActions[0]?.label).toBe('Stab');
    expect(maraActions[1]?.label).toBe('Taunt');
    expect(maraActions[0]?.at).toBe(maraActions[1]?.at);
  });

  it('punches with no main hand even when a shield is equipped', () => {
    const profile = equippedProfile();
    delete profile.loadouts.mara?.mainHand;
    const fight = resolvePracticeFight(1, createPracticeSquadSnapshot(profile), {}, undefined, 23);
    expect(fight.actions.some((action) => action.actorId === 'mara' && action.label === 'Punch')).toBe(true);
    expect(fight.actions.some((action) => action.actorId === 'mara' && action.label === 'Taunt')).toBe(true);
  });

  it('randomizes ordinary enemy targets and sends attacks to an active taunter', () => {
    const profile = equippedProfile();
    delete profile.loadouts.mara?.secondary;
    const withoutShield = createPracticeSquadSnapshot(profile);
    const ordinaryTargets = new Set<number>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const fight = resolvePracticeFight(1, withoutShield, {}, undefined, seed);
      const firstEnemyAttack = fight.actions.find((action) => action.actorId.startsWith('wolf'));
      if (firstEnemyAttack) ordinaryTargets.add(['mara', 'oren', 'tavi'].indexOf(firstEnemyAttack.targetId));
    }
    expect(ordinaryTargets.size).toBeGreaterThan(1);

    const withShield = resolvePracticeFight(2, squad, {}, undefined, 17);
    const firstTaunt = withShield.actions.find((action) => action.label === 'Taunt')!;
    const attacksDuringTaunt = withShield.actions.filter((action) =>
      action.actorId === 'stone-golem' && action.at >= firstTaunt.at && action.at < firstTaunt.at + 3000
    );
    expect(attacksDuringTaunt.length).toBeGreaterThan(0);
    expect(attacksDuringTaunt.every((action) => action.targetId === 'mara')).toBe(true);
  });

  it('uses saved armor stats and keeps a snapshot when equipment later changes', () => {
    const profile = equippedProfile();
    profile.inventory.push(
      { instanceId: 'test-helmet', definitionId: 'leather-helmet' },
      { instanceId: 'test-tunic', definitionId: 'leather-tunic' },
      { instanceId: 'test-leggings', definitionId: 'leather-leggings' }
    );
    profile.loadouts.mara!.head = 'test-helmet';
    profile.loadouts.mara!.chest = 'test-tunic';
    profile.loadouts.mara!.leggings = 'test-leggings';
    const snapshot = createPracticeSquadSnapshot(profile);
    expect(snapshot[0]?.maxHealth).toBe(squad[0]!.maxHealth + 8);
    expect(snapshot[0]?.defense).toBe(squad[0]!.defense + 4);
    expect(snapshot[0]?.mainSkillId).toBe('stab');
    expect(snapshot[0]?.secondarySkillId).toBe('taunt');
    delete profile.loadouts.mara!.head;
    expect(snapshot[0]?.maxHealth).toBe(squad[0]!.maxHealth + 8);
  });

  it('repeats a buff by increasing its rank and carries health forward', () => {
    const first = createPracticeRun(squad, 5, 'test-run');
    expect(first.phase).toBe('choose');
    const chosen = first.offers[0]!;
    const second = choosePracticeBuff(first, chosen, first.version, 7);
    expect(second.buffs[chosen]).toBe(1);
    expect(second.fight.units.find((unit) => unit.id === 'mara')?.health)
      .toBe(first.fight.squadHealth.mara! + (chosen === 'vitality' && first.fight.squadHealth.mara! > 0 ? 8 : 0));
    expect(() => choosePracticeBuff(first, 'not-offered' as typeof chosen, first.version, 7)).toThrow('offered');
    if (second.phase === 'choose') {
      const repeated = { ...second, offers: [chosen, ...second.offers.filter((id) => id !== chosen)].slice(0, 3) };
      const third = choosePracticeBuff(repeated, chosen, repeated.version, 11);
      expect(third.buffs[chosen]).toBe(2);
      expect(third.fight.number).toBe(3);
    }
  });

  it('does not revive a downed member when Vitality raises maximum HP', () => {
    const first = createPracticeRun(squad, 5, 'downed-check');
    const staged = {
      ...first,
      offers: ['vitality' as const, ...first.offers.filter((id) => id !== 'vitality')].slice(0, 3),
      fight: { ...first.fight, squadHealth: { ...first.fight.squadHealth, mara: 0 } },
    };
    const second = choosePracticeBuff(staged, 'vitality', staged.version, 7);
    expect(second.fight.units.find((unit) => unit.id === 'mara')?.health).toBe(0);
  });

  it('strengthens a repeated effect buff without adding an unrelated stat bonus', () => {
    const first = resolvePracticeFight(2, squad, { thorns: 1 }, undefined, 19);
    const second = resolvePracticeFight(2, squad, { thorns: 2 }, undefined, 19);
    expect(first.actions.find((action) => action.label === 'Thorn Guard')?.amount).toBe(2);
    expect(second.actions.find((action) => action.label === 'Thorn Guard')?.amount).toBe(4);
    expect(second.units.find((unit) => unit.id === 'mara')?.maxHealth)
      .toBe(first.units.find((unit) => unit.id === 'mara')?.maxHealth);
  });

  it('caps a fight at three simulated minutes', () => {
    expect(PRACTICE_FIGHT_LIMIT_MS).toBe(180_000);
    const allHealers = squad.map(({ secondarySkillId: _skill, ...member }) => ({ ...member, mainSkillId: 'heal' }));
    const fight = resolvePracticeFight(2, allHealers, {}, undefined, 1);
    expect(fight.result).toBe('timeout');
    expect(fight.duration).toBe(PRACTICE_FIGHT_LIMIT_MS);
  });

  it('lets the recommended starting squad finish a representative practice run', () => {
    const first = createPracticeRun(squad, 5, 'balance-check');
    const second = choosePracticeBuff(first, first.offers[0]!, first.version, 7);
    const third = second.phase === 'choose'
      ? choosePracticeBuff(second, second.offers[0]!, second.version, 11)
      : undefined;
    expect(first.fight.result).toBe('victory');
    expect(second.fight.result).toBe('victory');
    expect(third?.fight.result).toBe('victory');
    expect(third?.phase).toBe('complete');
  });

  it('keeps the recommended loadout playable across random fight seeds', () => {
    let completed = 0;
    for (let seed = 0; seed < 40; seed += 1) {
      const first = createPracticeRun(squad, seed, `trial-${seed}`);
      if (first.phase !== 'choose') continue;
      const second = choosePracticeBuff(first, first.offers[0]!, first.version, seed + 100);
      if (second.phase !== 'choose') continue;
      const third = choosePracticeBuff(second, second.offers[0]!, second.version, seed + 200);
      if (third.fight.result === 'victory') completed += 1;
    }
    expect(completed).toBeGreaterThanOrEqual(20);
  });
});
