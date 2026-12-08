import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile, createDefinitionLoadoutSnapshot } from '../equipment/profile.js';
import { createAutoCombatSquadSnapshot } from '../auto-combat/squad.js';
import { createProgressionProfile } from '../progression/profile.js';
import { grantExpeditionRewards } from '../rewards/expedition-grant.js';
import { getArea, type PlayableArea } from '../world/areas.js';
import { prototypeEventRegistry } from './events/registry.js';
import {
  advanceAutoExpedition, chooseExpeditionBuff, createAutoExpeditionSession,
  migrateAutoExpeditionSession, resolveExpeditionEvent,
} from './session.js';

function start(seed: number, successfulNormalRuns = 0) {
  const equipment = createStarterEquipmentProfile();
  const squad = createAutoCombatSquadSnapshot(equipment).map((member) => ({
    ...member, maxHealth: 400, attack: 100, magic: 60,
  }));
  return createAutoExpeditionSession(seed, prototypeEventRegistry, squad,
    createDefinitionLoadoutSnapshot(equipment), getArea('argent-frontier') as PlayableArea,
    'normal', successfulNormalRuns);
}

describe('auto expedition', () => {
  it('plays the planned fights and events, offers upgrades, and grants rewards once', () => {
    let session = start(19);
    const seenEvents = new Set<string>();
    let fights = 0;
    let choices = 0;
    let victoriesWithOffers = 0;
    let expectedExperience = 0;
    for (let step = 0; step < 30 && session.phase !== 'complete'; step += 1) {
      if (session.phase === 'encounter' && session.activeEncounter?.kind === 'combat') {
        const fight = session.activeEncounter.fight;
        const enemies = fight.units.filter((unit) => unit.side === 'enemy');
        expect(enemies.length).toBeGreaterThan(0);
        expect(enemies.every((unit) => typeof unit.modelId === 'string')).toBe(true);
        for (const unit of fight.units.filter((candidate) => candidate.side === 'squad')) {
          expect(unit.health).toBe(Math.min(unit.maxHealth, session.squadHealth[unit.id] ?? unit.maxHealth));
        }
        expect(fight.result).toBe('victory');
        expectedExperience += (fight.defeatedEnemyIds ?? []).reduce((total, id) =>
          total + (session.activeEncounter?.kind === 'combat'
            ? session.activeEncounter.experienceByEnemyId?.[id] ?? 0 : 0), 0);
        fights += 1;
        const shouldOffer = session.currentIndex < session.plan.encounters.length - 1;
        session = advanceAutoExpedition(session, prototypeEventRegistry);
        if (shouldOffer) {
          victoriesWithOffers += 1;
          expect(session.phase).toBe('choose');
          expect(session.summary?.title).toBe('Encounter Cleared');
        } else {
          expect(session.phase).toBe('complete');
        }
      } else if (session.phase === 'encounter' && session.activeEncounter?.kind === 'event') {
        const experienceBeforeEvent = session.experienceEarned;
        expect(seenEvents.has(session.activeEncounter.modelId)).toBe(false);
        seenEvents.add(session.activeEncounter.modelId);
        const model = prototypeEventRegistry.get(session.activeEncounter.modelId);
        session = resolveExpeditionEvent(session, model.choices[0]!.id, prototypeEventRegistry);
        expect(session.experienceEarned).toBe(experienceBeforeEvent);
      } else if (session.phase === 'summary') {
        const afterEvent = session.activeEncounter?.kind === 'event';
        session = advanceAutoExpedition(session, prototypeEventRegistry);
        if (afterEvent) expect(session.phase).not.toBe('choose');
      } else if (session.phase === 'choose') {
        expect(session.offers).toHaveLength(3);
        choices += 1;
        session = chooseExpeditionBuff(session, session.offers[0]!, prototypeEventRegistry);
      }
    }
    expect(session.phase).toBe('complete');
    expect(session.status).toBe('success');
    expect(session.plan.encounters).toHaveLength(7);
    expect(fights).toBeGreaterThanOrEqual(4);
    expect(choices).toBe(victoriesWithOffers);
    expect(session.experienceEarned).toBe(expectedExperience);
    const first = grantExpeditionRewards(session, createProgressionProfile(), '2026-12-07');
    const second = grantExpeditionRewards(first.expedition, first.progression, '2026-12-07');
    expect(first.granted).toBe(true);
    expect(second.granted).toBe(false);
    expect(first.progression.resources.crowns).toBeGreaterThanOrEqual(120);
    expect(first.progression.dailyExpeditions.successes).toBe(1);
    expect(first.progression.areaSuccesses['argent-frontier']).toBe(1);
    expect(second.progression.areaSuccesses['argent-frontier']).toBe(1);
    expect(second.progression.dailyExpeditions.successes).toBe(1);
    expect(first.expedition.experienceResult?.earned).toBe(expectedExperience);
    expect(first.expedition.experienceResult?.experienceBefore).toBe(0);
    expect(second.progression.experienceIntoLevel).toBe(first.progression.experienceIntoLevel);
  });

  it('discards XP and Crowns from a failed fight', () => {
    let session = start(19);
    for (let step = 0; step < 6 && session.activeEncounter?.kind !== 'combat'; step += 1) {
      if (session.phase === 'encounter' && session.activeEncounter?.kind === 'event') {
        const model = prototypeEventRegistry.get(session.activeEncounter.modelId);
        session = resolveExpeditionEvent(session, model.choices[0]!.id, prototypeEventRegistry);
      } else if (session.phase === 'summary') {
        session = advanceAutoExpedition(session, prototypeEventRegistry);
      }
    }
    if (session.activeEncounter?.kind !== 'combat') throw new Error('Expected combat');
    const enemyId = session.activeEncounter.fight.units.find((unit) => unit.side === 'enemy')!.id;
    const xp = session.activeEncounter.experienceByEnemyId![enemyId]!;
    session.activeEncounter.fight.result = 'defeat';
    session.activeEncounter.fight.defeatedEnemyIds = [enemyId];
    session = advanceAutoExpedition(session, prototypeEventRegistry);
    expect(session).toMatchObject({ phase: 'complete', status: 'failure', experienceEarned: xp });
    const granted = grantExpeditionRewards(session, createProgressionProfile(), '2026-12-07');
    expect(granted.expedition.experienceResult?.earned).toBe(0);
    expect(granted.expedition.experienceResult?.experienceBefore).toBe(0);
    expect(granted.progression.experienceIntoLevel).toBe(0);
    expect(granted.progression.resources.crowns).toBe(0);
    expect(granted.progression.dailyExpeditions.successes).toBe(0);
    expect(granted.progression.areaSuccesses['argent-frontier']).toBeUndefined();
  });

  it.each([
    ['argent-frontier', 'Goblin Chieftain'],
    ['hollowroot-pass', 'Rootbound Sentinel'],
  ])('forces the %s boss into the finale and saves its clear once', (areaId, bossName) => {
    const equipment = createStarterEquipmentProfile();
    const squad = createAutoCombatSquadSnapshot(equipment).map((member) => ({
      ...member, maxHealth: 400, attack: 100, magic: 60,
    }));
    let session = createAutoExpeditionSession(19, prototypeEventRegistry, squad,
      createDefinitionLoadoutSnapshot(equipment), getArea(areaId) as PlayableArea, 'boss');
    while (session.phase !== 'complete') {
      if (session.phase === 'encounter' && session.activeEncounter?.kind === 'event') {
        const model = prototypeEventRegistry.get(session.activeEncounter.modelId);
        session = resolveExpeditionEvent(session, model.choices[0]!.id, prototypeEventRegistry);
      } else if (session.phase === 'choose') {
        session = chooseExpeditionBuff(session, session.offers[0]!, prototypeEventRegistry);
      } else session = advanceAutoExpedition(session, prototypeEventRegistry);
    }
    expect(session.status).toBe('success');
    expect(session.activeEncounter?.kind).toBe('combat');
    if (session.activeEncounter?.kind !== 'combat') throw new Error('Boss fight missing.');
    expect(session.activeEncounter.fight.name).toBe(bossName);
    const first = grantExpeditionRewards(session, createProgressionProfile(), '2026-12-07');
    const second = grantExpeditionRewards(first.expedition, first.progression, '2026-12-07');
    expect(first.progression.bossClears['argent-vanguard']).toEqual([areaId]);
    expect(first.progression.resources.crowns).toBe(180 + session.bonusCrowns);
    expect(second.progression.resources.crowns).toBe(first.progression.resources.crowns);
    expect(first.progression.areaSuccesses[areaId]).toBeUndefined();
    expect(second.progression.bossClears['argent-vanguard']).toEqual([areaId]);
  });

  it('suppresses the old final rare roll even when a saved plan gives it 100% chance', () => {
    const equipment = createStarterEquipmentProfile();
    const area = getArea('argent-frontier') as PlayableArea;
    const shortArea: PlayableArea = { ...area, planConfig: { ...area.planConfig,
      normalCombatCount: 1, normalEventPools: [], rareEventChance: 1 } };
    const squad = createAutoCombatSquadSnapshot(equipment).map((member) => ({
      ...member, maxHealth: 500, attack: 100,
    }));
    let session = createAutoExpeditionSession(19, prototypeEventRegistry, squad,
      createDefinitionLoadoutSnapshot(equipment), shortArea);
    session = advanceAutoExpedition(session, prototypeEventRegistry);
    if (session.phase !== 'choose') throw new Error('Expected a victory upgrade.');
    session = chooseExpeditionBuff(session, session.offers[0]!, prototypeEventRegistry);
    expect(session.currentIndex).toBe(1);
    expect(session.activeEncounter?.kind).toBe('combat');
  });

  it('runs Hollowroot with level 3–6 enemies and its own equipment pool', () => {
    const equipment = createStarterEquipmentProfile();
    const area = getArea('hollowroot-pass') as PlayableArea;
    expect(area.levelRange).toEqual({ minimum: 3, maximum: 6 });
    expect(area.equipmentDrops.themeTags).toContain('hollowroot');
    const squad = createAutoCombatSquadSnapshot(equipment).map((member) => ({
      ...member, maxHealth: 500, attack: 100, magic: 60,
    }));
    let session = createAutoExpeditionSession(24, prototypeEventRegistry, squad,
      createDefinitionLoadoutSnapshot(equipment), area);
    const enemyNames = new Set<string>();
    const eventIds = new Set<string>();
    for (let step = 0; step < 30 && session.phase !== 'complete'; step += 1) {
      if (session.phase === 'encounter' && session.activeEncounter?.kind === 'combat') {
        for (const enemy of session.activeEncounter.fight.units.filter((unit) => unit.side === 'enemy')) {
          enemyNames.add(enemy.name);
          expect(['Goblin Trailguard', 'Mountain Boar', 'Goblin Trapper', 'Ridge Hawk',
            'Gorge Wisp', 'Stone Golem', 'Bridge Troll']).toContain(enemy.name);
        }
        session = advanceAutoExpedition(session, prototypeEventRegistry);
      } else if (session.phase === 'encounter' && session.activeEncounter?.kind === 'event') {
        expect(eventIds.has(session.activeEncounter.modelId)).toBe(false);
        eventIds.add(session.activeEncounter.modelId);
        const model = prototypeEventRegistry.get(session.activeEncounter.modelId);
        session = resolveExpeditionEvent(session, model.choices[0]!.id, prototypeEventRegistry);
      } else if (session.phase === 'choose') {
        session = chooseExpeditionBuff(session, session.offers[0]!, prototypeEventRegistry);
      } else session = advanceAutoExpedition(session, prototypeEventRegistry);
    }
    expect(session.status).toBe('success');
    expect(enemyNames.size).toBeGreaterThan(0);
    expect(eventIds.size).toBeGreaterThanOrEqual(2);
  });

  it('ends a timed-out expedition without granting Crowns or XP', () => {
    const equipment = createStarterEquipmentProfile();
    const healers = createAutoCombatSquadSnapshot(equipment).map((member) => ({ ...member, mainSkillId: 'heal' }));
    const area = getArea('argent-frontier') as PlayableArea;
    const shortArea: PlayableArea = { ...area, planConfig: {
      ...area.planConfig, normalCombatCount: 1, normalEventPools: [], rareEventChance: 0,
    } };
    let session = createAutoExpeditionSession(3, prototypeEventRegistry, healers,
      createDefinitionLoadoutSnapshot(equipment), shortArea);
    session = advanceAutoExpedition(session, prototypeEventRegistry);
    expect(session.phase).toBe('complete');
    expect(session.status).toBe('failure');
    const granted = grantExpeditionRewards(session, createProgressionProfile(), '2026-12-07');
    expect(granted.progression.resources.crowns).toBe(0);
    expect(granted.expedition.pendingEquipmentRewards).toEqual([]);
  });

  it.each([
    ['argent-frontier', 8, 'frontier-boss-discovery'],
    ['hollowroot-pass', 13, 'hollowroot-boss-discovery'],
  ])('ends the milestone %s run with a boss discovery event', (areaId, successes, discoveryId) => {
    const equipment = createStarterEquipmentProfile();
    const squad = createAutoCombatSquadSnapshot(equipment).map((member) => ({
      ...member, maxHealth: 500, attack: 100, magic: 60,
    }));
    let session = createAutoExpeditionSession(19, prototypeEventRegistry, squad,
      createDefinitionLoadoutSnapshot(equipment), getArea(areaId) as PlayableArea, 'normal', successes);
    expect(session.plan.encounters.at(-1)?.kind).toBe('event');
    for (let step = 0; step < 30 && session.phase !== 'complete'; step += 1) {
      if (session.phase === 'encounter' && session.activeEncounter?.kind === 'event') {
        const model = prototypeEventRegistry.get(session.activeEncounter.modelId);
        session = resolveExpeditionEvent(session, model.choices[0]!.id, prototypeEventRegistry);
      } else if (session.phase === 'choose') {
        session = chooseExpeditionBuff(session, session.offers[0]!, prototypeEventRegistry);
      } else session = advanceAutoExpedition(session, prototypeEventRegistry);
    }
    expect(session.phase).toBe('complete');
    expect(session.status).toBe('success');
    expect(session.activeEncounter).toMatchObject({ kind: 'event', modelId: discoveryId });
    const profile = createProgressionProfile();
    profile.areaSuccesses[areaId] = successes;
    const granted = grantExpeditionRewards(session, profile, '2026-12-07');
    expect(granted.progression.areaSuccesses[areaId]).toBe(successes + 1);
  });

  it('retires unfinished old runs but preserves pending completed results', () => {
    expect(migrateAutoExpeditionSession({ schemaVersion: 5, phase: 'encounter' })).toBeUndefined();
    const old = {
      schemaVersion: 5, phase: 'complete', status: 'success', seed: 17,
      plan: { seed: 17, encounters: [] }, currentIndex: 0,
      loadouts: {}, squadHealth: {}, rewardsGranted: true, resultsAcknowledged: false,
      pendingEquipmentRewards: [{ instanceId: 'reward-1', definitionId: 'wooden-short-sword' }],
    };
    const migrated = migrateAutoExpeditionSession(old);
    expect(migrated?.pendingEquipmentRewards).toEqual(old.pendingEquipmentRewards);
    expect(migrated?.rewardsGranted).toBe(true);
  });

  it('keeps active fight health and actions when migrating old member IDs', () => {
    let current = start(19);
    for (let step = 0; step < 6 && current.activeEncounter?.kind !== 'combat'; step += 1) {
      if (current.phase === 'encounter' && current.activeEncounter?.kind === 'event') {
        const model = prototypeEventRegistry.get(current.activeEncounter.modelId);
        current = resolveExpeditionEvent(current, model.choices[0]!.id, prototypeEventRegistry);
      } else if (current.phase === 'summary') current = advanceAutoExpedition(current, prototypeEventRegistry);
      else if (current.phase === 'choose') current = chooseExpeditionBuff(current, current.offers[0]!, prototypeEventRegistry);
    }
    expect(current.activeEncounter?.kind).toBe('combat');
    if (current.activeEncounter?.kind !== 'combat') throw new Error('Expected combat');
    const old = { ...current, schemaVersion: 6,
      squad: current.squad.map((member) => ({ ...member,
        id: member.id === 'member-1' ? 'mara' : member.id === 'member-2' ? 'oren' : 'tavi',
        name: member.id === 'member-1' ? 'Mara' : member.id === 'member-2' ? 'Oren' : 'Tavi',
      })),
      squadHealth: { mara: 9, oren: 18, tavi: 27 },
      loadouts: { mara: { mainHand: 'wooden-short-sword' }, oren: {}, tavi: {} },
      activeEncounter: { kind: 'combat', fight: { ...current.activeEncounter.fight,
        units: current.activeEncounter.fight.units.map((unit) => ({ ...unit,
          id: unit.id === 'member-1' ? 'mara' : unit.id === 'member-2' ? 'oren' : unit.id === 'member-3' ? 'tavi' : unit.id,
        })),
        actions: [{ at: 1, actorId: 'mara', targetId: 'oren', label: 'Heal', effect: 'heal', amount: 4, targetHealthAfter: 18 }],
        squadHealth: { mara: 9, oren: 18, tavi: 27 },
      } },
    };
    const migrated = migrateAutoExpeditionSession(old);
    expect(migrated?.squad.map((member) => [member.id, member.name])).toEqual([
      ['member-1', 'Mara'], ['member-2', 'Oren'], ['member-3', 'Tavi'],
    ]);
    expect(migrated?.squadHealth).toEqual({ 'member-1': 9, 'member-2': 18, 'member-3': 27 });
    expect(migrated?.loadouts['member-1']).toEqual({ mainHand: 'wooden-short-sword' });
    if (migrated?.activeEncounter?.kind !== 'combat') throw new Error('Expected migrated combat');
    expect(migrated.activeEncounter.fight.actions[0]).toMatchObject({ actorId: 'member-1', targetId: 'member-2' });
    expect(migrated.activeEncounter.fight.squadHealth).toEqual(migrated.squadHealth);
  });
});
