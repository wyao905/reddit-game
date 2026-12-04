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

function start(seed: number) {
  const equipment = createStarterEquipmentProfile();
  const squad = createAutoCombatSquadSnapshot(equipment).map((member) => ({
    ...member, maxHealth: 400, attack: 100, magic: 60,
  }));
  return createAutoExpeditionSession(seed, prototypeEventRegistry, squad,
    createDefinitionLoadoutSnapshot(equipment), getArea('argent-frontier') as PlayableArea);
}

describe('auto expedition', () => {
  it('plays the planned fights and events, offers upgrades, and grants rewards once', () => {
    let session = start(19);
    const seenEvents = new Set<string>();
    let fights = 0;
    let choices = 0;
    for (let step = 0; step < 30 && session.phase !== 'complete'; step += 1) {
      if (session.phase === 'encounter' && session.activeEncounter?.kind === 'combat') {
        const fight = session.activeEncounter.fight;
        expect(fight.units.filter((unit) => unit.side === 'enemy').length).toBeGreaterThan(0);
        for (const unit of fight.units.filter((candidate) => candidate.side === 'squad')) {
          expect(unit.health).toBe(Math.min(unit.maxHealth, session.squadHealth[unit.id] ?? unit.maxHealth));
        }
        expect(fight.result).toBe('victory');
        fights += 1;
        session = advanceAutoExpedition(session);
      } else if (session.phase === 'encounter' && session.activeEncounter?.kind === 'event') {
        expect(seenEvents.has(session.activeEncounter.modelId)).toBe(false);
        seenEvents.add(session.activeEncounter.modelId);
        const model = prototypeEventRegistry.get(session.activeEncounter.modelId);
        session = resolveExpeditionEvent(session, model.choices[0]!.id, prototypeEventRegistry);
      } else if (session.phase === 'summary') {
        session = advanceAutoExpedition(session);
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
    expect(choices).toBe(6);
    const first = grantExpeditionRewards(session, createProgressionProfile());
    const second = grantExpeditionRewards(first.expedition, first.progression);
    expect(first.granted).toBe(true);
    expect(second.granted).toBe(false);
    expect(first.progression.resources.crowns).toBeGreaterThanOrEqual(100);
  });

  it('ends a timed-out expedition and grants only reduced Crowns', () => {
    const equipment = createStarterEquipmentProfile();
    const healers = createAutoCombatSquadSnapshot(equipment).map((member) => ({ ...member, mainSkillId: 'heal' }));
    let session = createAutoExpeditionSession(3, prototypeEventRegistry, healers,
      createDefinitionLoadoutSnapshot(equipment), getArea('argent-frontier') as PlayableArea);
    for (let step = 0; step < 8 && session.phase !== 'complete'; step += 1) {
      if (session.phase === 'encounter' && session.activeEncounter?.kind === 'event') {
        session = resolveExpeditionEvent(session,
          prototypeEventRegistry.get(session.activeEncounter.modelId).choices[0]!.id, prototypeEventRegistry);
      } else if (session.phase === 'choose') {
        session = chooseExpeditionBuff(session, session.offers[0]!, prototypeEventRegistry);
      } else {
        session = advanceAutoExpedition(session);
      }
    }
    expect(session.phase).toBe('complete');
    expect(session.status).toBe('failure');
    const granted = grantExpeditionRewards(session, createProgressionProfile());
    expect(granted.progression.resources.crowns).toBe(20);
    expect(granted.expedition.pendingEquipmentRewards).toEqual([]);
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
});
