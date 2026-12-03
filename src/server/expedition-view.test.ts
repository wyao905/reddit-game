import { describe, expect, it } from 'vitest';
import { prototypeEventRegistry } from '../game/expedition/events/registry.js';
import { createPrototypeExpeditionSession } from '../game/expedition/session.js';
import { createExpeditionView } from './expedition-view.js';
import { createStarterEquipmentProfile } from '../game/equipment/profile.js';

describe('createExpeditionView', () => {
  it('exposes the active turn without exposing the server seed', () => {
    let session = createPrototypeExpeditionSession(0, prototypeEventRegistry);
    for (let seed = 1; session.activeEncounter?.kind !== 'combat'; seed += 1) {
      session = createPrototypeExpeditionSession(seed, prototypeEventRegistry);
    }
    if (session.activeEncounter?.kind !== 'combat') {
      throw new Error('Expected the prototype to start with combat.');
    }

    const view = createExpeditionView(session);
    expect(view.stage.kind).toBe('combat');
    if (view.stage.kind !== 'combat') return;
    expect(view.stage.combat.currentActorId).toBe(
      session.activeEncounter.state.currentActorId
    );
    expect(view.stage.combat.combatants).toHaveLength(6);
    expect(view.stage.combat.skills).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: 'stab',
        iconKey: 'dagger',
        cooldownRemaining: 0,
        targeting: expect.objectContaining({ side: 'enemy' }),
      }),
      expect.objectContaining({ id: 'taunt' }),
    ]));
    expect(
      view.stage.combat.combatants.find((unit) => unit.id === 'mara')
    ).toMatchObject({ attack: 11, defense: 6 });
    expect(view.squad[0]).toMatchObject({
      id: 'mara',
      attack: 11,
      defense: 6,
      blockChance: 0.05,
      skills: [
        { id: 'stab' },
        { id: 'taunt' },
      ],
    });
    expect(view.squad[0]?.equipment).toHaveLength(6);
    expect(
      view.squad[0]?.equipment.find((slot) => slot.slot === 'mainHand')?.item
        ?.id
    ).toBe('copper-short-sword');
    expect(JSON.stringify(view)).not.toContain('secretSeed');
    expect(JSON.stringify(view)).not.toContain('"seed":');
  });

  it('keeps safe playback data when combat transitions to a summary', () => {
    let session = createPrototypeExpeditionSession(0, prototypeEventRegistry);
    for (let seed = 1; session.activeEncounter?.kind !== 'combat'; seed += 1) {
      session = createPrototypeExpeditionSession(seed, prototypeEventRegistry);
    }
    if (session.activeEncounter?.kind !== 'combat') {
      throw new Error('Expected a combat encounter.');
    }
    session.activeEncounter.state.recentActions = [
      {
        round: 2,
        actorId: 'oren',
        action: 'Slice',
        targetIds: ['grey-wolf-1'],
        effect: 'damage',
        amount: 18,
        damageType: 'physical',
        critical: true,
        targetHealthAfter: 0,
        message: 'Oren defeats Grey Wolf with Slice.',
      },
    ];
    session.phase = 'summary';
    session.summary = {
      title: 'Encounter Cleared',
      description: 'The squad won.',
      details: [],
    };

    const view = createExpeditionView(session);
    expect(view.stage.kind).toBe('summary');
    expect(view.playback).toEqual([
      {
        actorId: 'oren',
        targetId: 'grey-wolf-1',
        message: 'Oren defeats Grey Wolf with Slice.',
        critical: true,
        blocked: false,
        effect: 'damage',
        amount: 18,
        targetHealthAfter: 0,
      },
    ]);
    expect(JSON.stringify(view.playback)).not.toContain('seed');
  });

  it('exposes pending reward tiles and only unequipped owned inventory', () => {
    const session = createPrototypeExpeditionSession(7, prototypeEventRegistry);
    session.phase = 'complete';
    session.status = 'success';
    session.pendingEquipmentRewards = [{
      instanceId: 'reward-1',
      definitionId: 'copper-short-sword',
    }];
    const equipment = createStarterEquipmentProfile();
    equipment.loadouts.mara = { mainHand: 'starter-short-sword-1' };

    const view = createExpeditionView(session, equipment);
    expect(view.stage.kind).toBe('complete');
    if (view.stage.kind !== 'complete') return;
    expect(view.stage.equipmentRevision).toBe(0);
    expect(view.stage.equipmentRewards).toEqual([
      expect.objectContaining({
        instanceId: 'reward-1',
        definitionId: 'copper-short-sword',
        rarity: 'uncommon',
      }),
    ]);
    expect(view.stage.inventory.map((item) => item.instanceId)).not.toContain(
      'starter-short-sword-1'
    );
    expect(JSON.stringify(view)).not.toContain('"seed":');
  });
});
