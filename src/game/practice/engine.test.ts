import { describe, expect, it } from 'vitest';
import { resolvePracticeFight, validatePracticeLoadout, PRACTICE_FIGHT_LIMIT_MS } from './engine.js';
import { choosePracticeBuff, createPracticeRun } from './run.js';
import type { PracticeLoadout } from '../../shared/practice.js';

const loadout: PracticeLoadout[] = [
  { memberId: 'mara', mainHand: 'wooden-short-sword', secondary: 'cask-lid-buckler' },
  { memberId: 'oren', mainHand: 'wooden-longsword', secondary: null },
  { memberId: 'tavi', mainHand: 'gnarled-branch', secondary: 'chicken-bones' },
];

describe('practice auto combat', () => {
  it('uses the main skill before the secondary skill on each action interval', () => {
    const fight = resolvePracticeFight(1, loadout, {}, undefined, 17);
    const maraActions = fight.actions.filter((action) => action.actorId === 'mara');
    expect(maraActions[0]?.label).toBe('Stab');
    expect(maraActions[1]?.label).toBe('Taunt');
    expect(maraActions[0]?.at).toBe(maraActions[1]?.at);
  });

  it('punches with no main hand even when a shield is equipped', () => {
    const fight = resolvePracticeFight(1, [
      { ...loadout[0]!, mainHand: null }, loadout[1]!, loadout[2]!,
    ], {}, undefined, 23);
    expect(fight.actions.some((action) => action.actorId === 'mara' && action.label === 'Punch')).toBe(true);
    expect(fight.actions.some((action) => action.actorId === 'mara' && action.label === 'Taunt')).toBe(true);
  });

  it('randomizes ordinary enemy targets and sends attacks to an active taunter', () => {
    const withoutShield = loadout.map((member) => ({ ...member, secondary: null }));
    const ordinaryTargets = new Set<number>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const fight = resolvePracticeFight(1, withoutShield, {}, undefined, seed);
      const firstEnemyAttack = fight.actions.find((action) => action.actorId.startsWith('wolf'));
      if (firstEnemyAttack) ordinaryTargets.add(['mara', 'oren', 'tavi'].indexOf(firstEnemyAttack.targetId));
    }
    expect(ordinaryTargets.size).toBeGreaterThan(1);

    const withShield = resolvePracticeFight(2, loadout, {}, undefined, 17);
    const firstTaunt = withShield.actions.find((action) => action.label === 'Taunt')!;
    const attacksDuringTaunt = withShield.actions.filter((action) =>
      action.actorId === 'stone-golem' && action.at >= firstTaunt.at && action.at < firstTaunt.at + 3000
    );
    expect(attacksDuringTaunt.length).toBeGreaterThan(0);
    expect(attacksDuringTaunt.every((action) => action.targetId === 'mara')).toBe(true);
  });

  it('rejects a secondary item beside a two-handed weapon', () => {
    expect(() => validatePracticeLoadout([
      loadout[0], { ...loadout[1]!, secondary: 'cask-lid-buckler' }, loadout[2],
    ])).toThrow('both hands');
  });

  it('repeats a buff by increasing its rank and carries health forward', () => {
    const first = createPracticeRun(loadout, 5, 'test-run');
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
    const first = createPracticeRun(loadout, 5, 'downed-check');
    const staged = {
      ...first,
      offers: ['vitality' as const, ...first.offers.filter((id) => id !== 'vitality')].slice(0, 3),
      fight: { ...first.fight, squadHealth: { ...first.fight.squadHealth, mara: 0 } },
    };
    const second = choosePracticeBuff(staged, 'vitality', staged.version, 7);
    expect(second.fight.units.find((unit) => unit.id === 'mara')?.health).toBe(0);
  });

  it('strengthens a repeated effect buff without adding an unrelated stat bonus', () => {
    const first = resolvePracticeFight(2, loadout, { thorns: 1 }, undefined, 19);
    const second = resolvePracticeFight(2, loadout, { thorns: 2 }, undefined, 19);
    expect(first.actions.find((action) => action.label === 'Thorn Guard')?.amount).toBe(2);
    expect(second.actions.find((action) => action.label === 'Thorn Guard')?.amount).toBe(4);
    expect(second.units.find((unit) => unit.id === 'mara')?.maxHealth)
      .toBe(first.units.find((unit) => unit.id === 'mara')?.maxHealth);
  });

  it('caps a fight at three simulated minutes', () => {
    expect(PRACTICE_FIGHT_LIMIT_MS).toBe(180_000);
    const allHealers = loadout.map((member) => ({ ...member, mainHand: 'gnarled-branch' as const, secondary: null }));
    const fight = resolvePracticeFight(2, allHealers, {}, undefined, 1);
    expect(fight.result).toBe('timeout');
    expect(fight.duration).toBe(PRACTICE_FIGHT_LIMIT_MS);
  });

  it('lets the recommended starting squad finish a representative practice run', () => {
    const first = createPracticeRun(loadout, 5, 'balance-check');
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
      const first = createPracticeRun(loadout, seed, `trial-${seed}`);
      if (first.phase !== 'choose') continue;
      const second = choosePracticeBuff(first, first.offers[0]!, first.version, seed + 100);
      if (second.phase !== 'choose') continue;
      const third = choosePracticeBuff(second, second.offers[0]!, second.version, seed + 200);
      if (third.fight.result === 'victory') completed += 1;
    }
    expect(completed).toBeGreaterThanOrEqual(20);
  });
});
