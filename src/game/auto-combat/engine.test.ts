import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from '../equipment/profile.js';
import { prototypeEnemyRegistry } from '../combat/enemies/registry.js';
import { createAutoCombatSquadSnapshot } from './squad.js';
import { AUTO_COMBAT_FIGHT_LIMIT_MS, resolveAutoCombatFight } from './engine.js';

function squadWithWeapons() {
  const profile = createStarterEquipmentProfile();
  profile.loadouts['member-1'] = { mainHand: 'starter-short-sword-1', secondary: 'starter-cask-lid-buckler' };
  profile.loadouts['member-3'] = { mainHand: 'starter-gnarled-branch' };
  return createAutoCombatSquadSnapshot(profile);
}

const enemies = {
  name: 'Wolf Encounter',
  enemies: [
    prototypeEnemyRegistry.get('grey-wolf').create('wolf-1', 1),
    prototypeEnemyRegistry.get('grey-wolf').create('wolf-2', 1),
  ],
};
const durableEnemy = {
  name: 'Training Enemy',
  enemies: [{ ...enemies.enemies[0]!, maxHealth: 300, attack: 3, defense: 1 }],
};

describe('expedition auto combat', () => {
  it('uses the equipped main skill, then secondary skill, and punches without a main weapon', () => {
    const fight = resolveAutoCombatFight(1, enemies, squadWithWeapons(), {}, undefined, 17);
    const mara = fight.actions.filter((action) => action.actorId === 'member-1');
    expect(mara[0]?.label).toBe('Stab');
    expect(mara[1]?.label).toBe('Taunt');
    expect(mara[0]?.at).toBe(mara[1]?.at);
    expect(fight.units.find((unit) => unit.id === 'member-1')?.visualEquipment)
      .toMatchObject({ mainHand: 'wooden-short-sword', secondary: 'cask-lid-buckler' });
    expect(fight.actions.some((action) => action.actorId === 'member-2' && action.label === 'Punch')).toBe(true);
  });

  it('uses Volley on every enemy and Flurry for two hits per action', () => {
    const { secondarySkillId: _secondary, ...base } = squadWithWeapons()[0]!;
    const squad = [{ ...base, attack: 10, maxHealth: 400 }];
    const targets = { ...enemies, enemies: enemies.enemies.map((enemy) =>
      ({ ...enemy, maxHealth: 300, attack: 1 })) };
    const volley = resolveAutoCombatFight(1, targets,
      squad.map((member) => ({ ...member, mainSkillId: 'volley' })), {}, undefined, 17);
    const volleyHits = volley.actions.filter((action) => action.label === 'Volley');
    expect(volleyHits.slice(0, 2).map((action) => action.targetId).sort()).toEqual(['wolf-1', 'wolf-2']);
    expect(volleyHits[0]?.at).toBe(volleyHits[1]?.at);

    const flurry = resolveAutoCombatFight(1, targets,
      squad.map((member) => ({ ...member, mainSkillId: 'flurry' })), {}, undefined, 17);
    const flurryHits = flurry.actions.filter((action) => action.label === 'Flurry');
    expect(flurryHits[0]?.at).toBe(flurryHits[1]?.at);
    expect(flurryHits.length).toBeGreaterThanOrEqual(2);
  });

  it('does not revive a downed member when entering the next fight', () => {
    const fight = resolveAutoCombatFight(2, enemies, squadWithWeapons(), { vitality: 1 },
      { 'member-1': 0, 'member-2': 12, 'member-3': 12 }, 19);
    expect(fight.units.find((unit) => unit.id === 'member-1')?.health).toBe(0);
    expect(fight.actions.some((action) => action.actorId === 'member-1')).toBe(false);
  });

  it('ends a fight after three simulated minutes', () => {
    const healers = squadWithWeapons().map(({ secondarySkillId: _skill, ...member }) => ({ ...member, mainSkillId: 'heal' }));
    const fight = resolveAutoCombatFight(1, enemies, healers, {}, undefined, 3);
    expect(fight.result).toBe('timeout');
    expect(fight.duration).toBe(AUTO_COMBAT_FIGHT_LIMIT_MS);
  });

  it('uses the chieftain area attack on every third action even against a taunter', () => {
    const boss = prototypeEnemyRegistry.get('goblin-chieftain').create('boss-1', 5);
    const fight = resolveAutoCombatFight(1,
      { name: 'Boss', enemies: [{ ...boss, maxHealth: 500, attack: 2 }] },
      squadWithWeapons().map((member) => ({ ...member, attack: 1, magic: 1, maxHealth: 200 })),
      {}, undefined, 7);
    const bossActions = fight.actions.filter((action) => action.actorId === 'boss-1');
    expect(bossActions.slice(0, 2).every((action) => action.label === 'Attack')).toBe(true);
    const cry = bossActions.filter((action) => action.label === 'Battle Cry');
    expect(cry.slice(0, 3).map((action) => action.targetId).sort())
      .toEqual(['member-1', 'member-2', 'member-3']);
    expect(new Set(cry.slice(0, 3).map((action) => action.at)).size).toBe(1);
  });

  it('adds a stronger follow-up after every third blade skill when ranked up', () => {
    const squad = squadWithWeapons();
    const first = resolveAutoCombatFight(1, durableEnemy, squad, { 'blade-rhythm': 1 }, undefined, 13);
    const second = resolveAutoCombatFight(1, durableEnemy, squad, { 'blade-rhythm': 2 }, undefined, 13);
    const bladeActions = first.actions.filter((action) => action.label === 'Stab' || action.label === 'Slice');
    const followUps = first.actions.filter((action) => action.label === 'Blade Rhythm');
    expect(bladeActions.length).toBeGreaterThanOrEqual(3);
    expect(followUps.length).toBeGreaterThan(0);
    expect(followUps[0]!.at).toBe(bladeActions[2]!.at);
    expect(second.actions.find((action) => action.label === 'Blade Rhythm')!.amount)
      .toBeGreaterThan(followUps[0]!.amount);
  });

  it('retaliates only when an enemy hits an active taunter', () => {
    const squad = squadWithWeapons();
    const guarded = resolveAutoCombatFight(1, durableEnemy, squad, { 'shield-riposte': 1 }, undefined, 21);
    const ripostes = guarded.actions.filter((action) => action.label === 'Shield Riposte');
    expect(ripostes.length).toBeGreaterThan(0);
    expect(ripostes[0]!.targetId).toBe(durableEnemy.enemies[0]!.id);
    const unguarded = squad.map(({ secondarySkillId: _skill, ...member }) => member);
    const withoutTaunt = resolveAutoCombatFight(1, durableEnemy, unguarded, { 'shield-riposte': 1 }, undefined, 21);
    expect(withoutTaunt.actions.some((action) => action.label === 'Shield Riposte')).toBe(false);
  });

  it('splashes healing onto another injured living member, scaling with rank', () => {
    const squad = squadWithWeapons();
    const health = { 'member-1': 10, 'member-2': 12, 'member-3': 14 };
    const first = resolveAutoCombatFight(1, durableEnemy, squad, { 'restoration-echo': 1 }, health, 7);
    const second = resolveAutoCombatFight(1, durableEnemy, squad, { 'restoration-echo': 2 }, health, 7);
    const primary = first.actions.find((action) => action.label === 'Heal')!;
    const echo = first.actions.find((action) => action.label === 'Restoration Echo')!;
    expect(echo.targetId).not.toBe(primary.targetId);
    expect(second.actions.find((action) => action.label === 'Restoration Echo')!.amount)
      .toBeGreaterThan(echo.amount);
  });

  it('applies ranged and projectile buffs only to the equipped weapon skill', () => {
    const { secondarySkillId: _secondary, ...base } = squadWithWeapons()[0]!;
    const bow = { ...base, mainSkillId: 'volley',
      visualEquipment: { mainHand: 'yew-bow' }, attack: 10, maxHealth: 500 };
    const target = { ...durableEnemy, enemies: [{ ...durableEnemy.enemies[0]!,
      maxHealth: 2000, defense: 8, attack: 1 }] };
    const plain = resolveAutoCombatFight(1, target, [bow], {}, undefined, 4);
    const boosted = resolveAutoCombatFight(1, target, [bow],
      { 'opening-volley': 1, pierce: 1 }, undefined, 4);
    expect(boosted.actions.find((action) => action.label === 'Volley')!.amount)
      .toBeGreaterThan(plain.actions.find((action) => action.label === 'Volley')!.amount);
    const sword = { ...bow, mainSkillId: 'stab', visualEquipment: { mainHand: 'wooden-short-sword' } };
    const swordPlain = resolveAutoCombatFight(1, target, [sword], {}, undefined, 4);
    const swordBuffed = resolveAutoCombatFight(1, target, [sword],
      { 'opening-volley': 1, pierce: 1 }, undefined, 4);
    expect(swordBuffed.actions.find((action) => action.label === 'Stab')?.amount)
      .toBe(swordPlain.actions.find((action) => action.label === 'Stab')?.amount);
  });

  it('triggers defensive buffs from the secondary weapon and heals after victory', () => {
    const squad = squadWithWeapons();
    const fight = resolveAutoCombatFight(1, enemies, squad,
      { 'shield-slam': 1, bulwark: 1, aftercare: 1 },
      { 'member-1': 10, 'member-2': 10, 'member-3': 10 }, 17);
    expect(fight.actions.some((action) => action.label === 'Shield Slam')).toBe(true);
    expect(fight.actions.some((action) => action.label === 'Bulwark')).toBe(true);
    expect(fight.result).toBe('victory');
    expect(fight.actions.filter((action) => action.label === 'Aftercare')).toHaveLength(3);
  });

  it('prevents one fatal hit per fight without adding a timed status', () => {
    const { secondarySkillId: _secondary, ...base } = squadWithWeapons()[0]!;
    const member = { ...base,
      maxHealth: 40, attack: 1 };
    const target = { ...durableEnemy, enemies: [{ ...durableEnemy.enemies[0]!, attack: 100 }] };
    const fight = resolveAutoCombatFight(1, target, [member], { 'death-defiance': 1 }, undefined, 17);
    const enemyHits = fight.actions.filter((action) => action.actorId === target.enemies[0]!.id);
    expect(enemyHits[0]?.targetHealthAfter).toBe(5);
    expect(enemyHits[1]?.targetHealthAfter).toBe(0);
  });

  it('repeats a classified healing skill every third use without repeating weapon hooks', () => {
    const healer = { ...squadWithWeapons()[2]!, maxHealth: 1000, magic: 8 };
    const fight = resolveAutoCombatFight(1,
      { ...durableEnemy, enemies: [{ ...durableEnemy.enemies[0]!, maxHealth: 1000, attack: 30 }] },
      [healer], { 'arcane-echo': 1, 'spell-surge': 1 }, { 'member-3': 100 }, 3);
    const heals = fight.actions.filter((action) => action.label === 'Heal');
    const echoes = fight.actions.filter((action) => action.label === 'Arcane Echo');
    expect(heals.length).toBeGreaterThanOrEqual(3);
    expect(echoes[0]?.at).toBe(heals[2]?.at);
    expect(echoes.length).toBeLessThan(heals.length);
    expect(heals[2]!.amount).toBeGreaterThan(heals[1]!.amount);
  });

  it('applies physical and melee buffs to a sword while leaving a punch unclassified', () => {
    const base = squadWithWeapons()[0]!;
    const sword = { ...base, maxHealth: 400, attack: 12, secondarySkillId: 'taunt' };
    const target = { ...durableEnemy, enemies: [{ ...durableEnemy.enemies[0]!, maxHealth: 800,
      defense: 2, attack: 1 }] };
    const plain = resolveAutoCombatFight(1, target, [sword], {}, { 'member-1': 100 }, 9);
    const buffed = resolveAutoCombatFight(1, target, [sword],
      { 'heavy-hit': 1, 'leeching-strike': 1 }, { 'member-1': 100 }, 9);
    expect(buffed.actions.find((action) => action.label === 'Stab')!.amount)
      .toBeGreaterThan(plain.actions.find((action) => action.label === 'Stab')!.amount);
    expect(buffed.actions.some((action) => action.label === 'Leeching Strike' && action.amount > 0))
      .toBe(true);
    const { mainSkillId: _main, ...unarmed } = sword;
    const punch = resolveAutoCombatFight(1, target, [{ ...unarmed, visualEquipment: {} }],
      { 'heavy-hit': 1, 'leeching-strike': 1 }, { 'member-1': 100 }, 9);
    expect(punch.actions.some((action) => action.label === 'Leeching Strike')).toBe(false);
  });

  it('heals the weakest living member when an enemy falls', () => {
    const squad = squadWithWeapons();
    const fight = resolveAutoCombatFight(1, enemies, squad, { 'second-wind': 1 },
      { 'member-1': 10, 'member-2': 20, 'member-3': 20 }, 17);
    expect(fight.result).toBe('victory');
    expect(fight.actions.filter((action) => action.label === 'Second Wind')).toHaveLength(2);
  });
});
