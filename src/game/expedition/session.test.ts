import { describe, expect, it } from 'vitest';
import {
  createDefinitionLoadoutSnapshot,
  createStarterEquipmentProfile,
} from '../equipment/profile.js';
import { prototypeEventRegistry } from './events/registry.js';
import { getArea, type PlayableArea } from '../world/areas.js';
import {
  acknowledgeExpeditionResults,
  advanceExpedition,
  createPrototypeExpeditionSession,
  getEquippedSquad,
  getExpeditionRewardBundle,
  getExpeditionRewards,
  migrateExpeditionSession,
  resolveExpeditionEncounter,
  type ExpeditionAction,
  type ExpeditionSession,
} from './session.js';

describe('prototype expedition session', () => {
  it('closes only granted results with no pending equipment', () => {
    const session = createPrototypeExpeditionSession(44, prototypeEventRegistry);
    expect(() => acknowledgeExpeditionResults(session)).toThrow('not ready');
    session.phase = 'complete';
    session.rewardsGranted = true;
    session.pendingEquipmentRewards = [{ instanceId: 'drop-1', definitionId: 'copper-short-sword' }];
    expect(() => acknowledgeExpeditionResults(session)).toThrow('Resolve pending');
    session.pendingEquipmentRewards = [];
    expect(acknowledgeExpeditionResults(session).resultsAcknowledged).toBe(true);
  });
  it('uses area combat pools and draws two different prototype events', () => {
    const expected = {
      'argent-frontier': ['wolf-ambush', 'goblin-scouts'],
      'ironborne-frontier': ['badland-hyenas', 'gnoll-scouts'],
      'aether-frontier': ['snow-wolves', 'snow-troll-scouts'],
    } as const;
    for (const [areaId, modelIds] of Object.entries(expected)) {
      for (let seed = 0; seed < 12; seed += 1) {
        let session = createPrototypeExpeditionSession(
          seed, prototypeEventRegistry, undefined, getArea(areaId) as PlayableArea
        );
        expect(session.area?.levelRange).toEqual({ minimum: 1, maximum: 5 });
        expect(session.plan.encounters.filter((entry) => entry.kind === 'combat').every((entry) =>
          entry.level >= 1 && entry.level <= 5
        )).toBe(true);
        while (session.currentIndex < session.plan.encounters.length - 1) {
          if (session.activeEncounter?.kind === 'combat') {
            expect(modelIds.some((id) => session.activeEncounter?.kind === 'combat' && session.activeEncounter.state.encounterId.endsWith(id))).toBe(true);
          }
          session.phase = 'summary';
          session = advanceExpedition(session, prototypeEventRegistry);
        }
        expect(new Set(session.seenEventIds).size).toBe(session.seenEventIds.length);
        expect(session.seenEventIds.filter((id) => id !== 'veiled-discovery').sort()).toEqual(['camp', 'ruins']);
      }
    }
  });
  it('snapshots the selected equipment when an expedition starts', () => {
    const profile = createStarterEquipmentProfile();
    profile.loadouts.mara = {
      mainHand: 'starter-short-sword-1',
      secondary: 'starter-cask-lid-buckler',
    };
    const session = createPrototypeExpeditionSession(
      123,
      prototypeEventRegistry,
      createDefinitionLoadoutSnapshot(profile)
    );
    profile.loadouts.mara = {};

    expect(session.loadouts.mara).toEqual({
      mainHand: 'wooden-short-sword',
      secondary: 'cask-lid-buckler',
    });
  });

  it('starts seven encounters with every squad member at full health', () => {
    const session = createPrototypeExpeditionSession(
      12_345,
      prototypeEventRegistry
    );

    expect(session.plan.encounters).toHaveLength(7);
    expect(
      session.plan.encounters.filter((encounter) => encounter.kind === 'event')
    ).toHaveLength(2);
    expect(session.squadHealth).toEqual({ mara: 48, oren: 48, tavi: 48 });
    expect(session.loadouts).toEqual({
      mara: {
        mainHand: 'copper-short-sword',
        secondary: 'copper-buckler',
      },
      tavi: {
        mainHand: 'gnarled-branch',
        secondary: 'raven-claw-talisman',
      },
      oren: { mainHand: 'copper-longsword' },
    });
    expect(getEquippedSquad(session).map((member) => member.attack)).toEqual([
      11,
      13,
      9,
    ]);
  });

  it('migrates legacy expedition loadouts to the secondary slot', () => {
    const current = createPrototypeExpeditionSession(123, prototypeEventRegistry);
    const legacy = current as unknown as Record<string, unknown> & {
      loadouts: Record<string, Record<string, string>>;
    };
    delete legacy.schemaVersion;
    delete legacy.baseStatsVersion;
    const mara = legacy.loadouts.mara!;
    mara.offHand = mara.secondary!;
    delete mara.secondary;

    const migrated = migrateExpeditionSession(legacy);
    expect(migrated.schemaVersion).toBe(5);
    expect(migrated.baseStatsVersion).toBe('legacy');
    expect(getEquippedSquad(migrated).map((member) => member.attack)).toEqual([12, 20, 6]);
    expect(migrated.resultsAcknowledged).toBe(false);
    expect(migrated.pendingEquipmentRewards).toEqual([]);
    expect(migrated.loadouts.mara!.secondary).toBe('copper-buckler');
    expect('offHand' in migrated.loadouts.mara!).toBe(false);
  });

  it('keeps the original stats for an expedition already in progress', () => {
    const stored = createPrototypeExpeditionSession(123, prototypeEventRegistry);
    stored.schemaVersion = 4;
    const migrated = migrateExpeditionSession(stored);

    expect(migrated.baseStatsVersion).toBe('legacy');
    expect(getEquippedSquad(migrated).map((member) => member.maxHealth))
      .toEqual([56, 38, 42]);
    expect(createPrototypeExpeditionSession(123, prototypeEventRegistry).baseStatsVersion)
      .toBe('equal');
  });

  it('uses the second normal event as a camp that revives and heals the squad', () => {
    const session = createPrototypeExpeditionSession(321, prototypeEventRegistry);
    session.activeEncounter = { kind: 'event', modelId: 'camp', seed: 11 };
    session.squadHealth = { mara: 0, oren: 10, tavi: 42 };

    const rested = resolveExpeditionEncounter(
      session,
      'rest',
      prototypeEventRegistry
    );

    expect(rested.squadHealth).toEqual({ mara: 24, oren: 34, tavi: 48 });
    expect(rested.phase).toBe('summary');
    expect(rested.summary?.title).toBe('Campfire Rest');
  });

  it('supports both seeded outcomes when investigating the ruins', () => {
    const outcomes = new Set<string>();

    for (let seed = 0; seed < 100 && outcomes.size < 2; seed += 1) {
      const session = createPrototypeExpeditionSession(
        seed,
        prototypeEventRegistry
      );
      session.activeEncounter = { kind: 'event', modelId: 'ruins', seed };
      const resolved = resolveExpeditionEncounter(
        session,
        'investigate-ruins',
        prototypeEventRegistry
      );
      outcomes.add(resolved.bonusCrowns > 0 ? 'reward' : 'damage');
    }

    expect(outcomes).toEqual(new Set(['reward', 'damage']));
  });

  it('rolls the final rare event only when the final slot is entered', () => {
    const rare = prepareFinalSlot(1, 1);
    const combat = prepareFinalSlot(1, 0);

    const enteredRare = advanceExpedition(rare, prototypeEventRegistry);
    const enteredCombat = advanceExpedition(combat, prototypeEventRegistry);

    expect(enteredRare.activeEncounter).toMatchObject({
      kind: 'event',
      modelId: 'veiled-discovery',
    });
    expect(enteredCombat.activeEncounter?.kind).toBe('combat');
  });

  it('summarizes defeat when enemies finish a weakened squad as combat opens', () => {
    let defeated: ExpeditionSession | undefined;
    for (let seed = 0; seed < 50 && !defeated; seed += 1) {
      const session = createPrototypeExpeditionSession(seed, prototypeEventRegistry);
      const nextIndex = session.plan.encounters.findIndex((encounter, index) =>
        index > 0 && encounter.kind === 'combat'
      );
      if (nextIndex < 0) continue;
      session.currentIndex = nextIndex - 1;
      session.phase = 'summary';
      session.squadHealth = { mara: 1, oren: 1, tavi: 1 };
      const entered = advanceExpedition(session, prototypeEventRegistry);
      if (entered.status === 'failure') defeated = entered;
    }

    expect(defeated?.phase).toBe('summary');
    expect(defeated?.summary?.title).toBe('Expedition Defeated');
    expect(defeated?.squadHealth).toEqual({ mara: 0, oren: 0, tavi: 0 });
  });

  it('can play a complete expedition through the same state transitions as the UI', () => {
    let completed: ExpeditionSession | undefined;

    for (let seed = 0; seed < 100 && !completed; seed += 1) {
      let session = createPrototypeExpeditionSession(seed, prototypeEventRegistry, {
        mara: {
          mainHand: 'mythril-short-sword', secondary: 'mythril-buckler',
          head: 'steel-helmet', chest: 'steel-chestplate', leggings: 'steel-leggings',
        },
        oren: {
          mainHand: 'steel-longsword',
          head: 'steel-helmet', chest: 'steel-chestplate', leggings: 'steel-leggings',
        },
        tavi: {
          mainHand: 'steel-sceptre', secondary: 'wolf-claw-talisman',
          head: 'runeweave-hood', chest: 'runeweave-robe', leggings: 'runeweave-pants',
        },
      });

      while (session.phase !== 'complete') {
        if (session.phase === 'summary') {
          session = advanceExpedition(session, prototypeEventRegistry);
          continue;
        }

        session = resolveExpeditionEncounter(
          session,
          actionFor(session),
          prototypeEventRegistry
        );
      }

      if (session.status === 'success') completed = session;
    }

    expect(completed?.status).toBe('success');
    expect(completed && getExpeditionRewards(completed).crowns).toBeGreaterThanOrEqual(100);
  });

  it('keeps only 20% of basic rewards after failure and discards rare rewards', () => {
    const session = createPrototypeExpeditionSession(1, prototypeEventRegistry);
    session.phase = 'complete';
    session.status = 'failure';
    session.bonusCrowns = 25;
    session.rareRewards = ['Veiled Relic'];

    expect(getExpeditionRewards(session)).toEqual({ crowns: 20, rare: [] });
  });

  it('expresses expedition rewards as typed grants', () => {
    const session = createPrototypeExpeditionSession(1, prototypeEventRegistry);
    session.phase = 'complete';
    session.status = 'success';

    expect(getExpeditionRewardBundle(session)).toEqual({
      grants: [
        { type: 'resource', resourceId: 'crowns', amount: 100 },
      ],
      rareDiscoveries: [],
    });
  });
});

function actionFor(session: ExpeditionSession): ExpeditionAction {
  const active = session.activeEncounter;
  if (!active) throw new Error('Missing encounter.');
  if (active.kind === 'combat') {
    const target = active.state.enemies.find((enemy) => enemy.health > 0);
    if (!target || !active.state.currentActorId) {
      throw new Error(`Missing active combat turn: ${active.state.result}, ${session.currentIndex}, ${session.seed}.`);
    }
    return {
      kind: 'basic-attack',
      actorId: active.state.currentActorId,
      targetId: target.id,
      version: active.state.version,
    };
  }
  if (active.modelId === 'veiled-discovery') return 'claim-rare-event';
  return active.modelId === 'ruins' ? 'continue-onward' : 'rest';
}

function prepareFinalSlot(
  seed: number,
  rareEventChance: number
): ExpeditionSession {
  const session = createPrototypeExpeditionSession(seed, prototypeEventRegistry);
  const final = session.plan.encounters.at(-1);
  if (final?.kind !== 'final') throw new Error('Missing final slot.');
  final.rareEventChance = rareEventChance;
  session.currentIndex = session.plan.encounters.length - 2;
  session.phase = 'summary';
  return session;
}
