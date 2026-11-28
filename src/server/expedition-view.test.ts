import { describe, expect, it } from 'vitest';
import { prototypeEventRegistry } from '../game/expedition/events/registry.js';
import { createPrototypeExpeditionSession } from '../game/expedition/session.js';
import { createExpeditionView } from './expedition-view.js';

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
    expect(view.stage.combat.skills).toEqual([
      expect.objectContaining({
        id: 'slice',
        cooldownRemaining: 0,
        targeting: expect.objectContaining({ side: 'enemy' }),
      }),
    ]);
    expect(
      view.stage.combat.combatants.find((unit) => unit.id === 'mara')
    ).toMatchObject({ attack: 12, defense: 11 });
    expect(view.squad[0]).toMatchObject({
      id: 'mara',
      attack: 12,
      defense: 11,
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
});
