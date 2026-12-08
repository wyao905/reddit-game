import { describe, expect, it } from 'vitest';
import { createAutoCombatSquadSnapshot } from '../game/auto-combat/squad.js';
import { createStarterEquipmentProfile, createDefinitionLoadoutSnapshot } from '../game/equipment/profile.js';
import { prototypeEventRegistry } from '../game/expedition/events/registry.js';
import { createAutoExpeditionSession } from '../game/expedition/session.js';
import { getArea, type PlayableArea } from '../game/world/areas.js';
import { createExpeditionView } from './expedition-view.js';

describe('expedition scene view', () => {
  it.each([
    ['lantern-orchard', 'Lantern Orchard'],
    ['goblin-snare', 'Goblin Snare'],
    ['shattered-caravan', 'Shattered Caravan'],
    ['whispering-cairn', 'Whispering Cairn'],
  ])('restores a saved %s event', (modelId, title) => {
    const equipment = createStarterEquipmentProfile();
    const session = createAutoExpeditionSession(19, prototypeEventRegistry,
      createAutoCombatSquadSnapshot(equipment), createDefinitionLoadoutSnapshot(equipment),
      getArea('argent-frontier') as PlayableArea);
    const saved = { ...session, phase: 'encounter' as const,
      activeEncounter: { kind: 'event' as const, modelId, seed: 19 } };
    const stage = createExpeditionView(saved).stage;
    expect(stage.kind).toBe('event');
    if (stage.kind !== 'event') throw new Error('Expected a saved event.');
    expect(stage.title).toBe(title);
  });
  it('includes the saved area for the battlefield backdrop after resume', () => {
    const equipment = createStarterEquipmentProfile();
    const session = createAutoExpeditionSession(19, prototypeEventRegistry,
      createAutoCombatSquadSnapshot(equipment), createDefinitionLoadoutSnapshot(equipment),
      getArea('hollowroot-pass') as PlayableArea);
    expect(createExpeditionView(session).areaId).toBe('hollowroot-pass');
  });
  it('identifies a completed boss run on the results card', () => {
    const equipment = createStarterEquipmentProfile();
    const session = createAutoExpeditionSession(19, prototypeEventRegistry,
      createAutoCombatSquadSnapshot(equipment), createDefinitionLoadoutSnapshot(equipment),
      getArea('argent-frontier') as PlayableArea, 'boss');
    const stage = createExpeditionView({ ...session, phase: 'complete', status: 'success' }).stage;
    expect(stage.kind === 'complete' && stage.bossVictory).toBe(true);
  });
  it('restores a finished battlefield without resending or replaying its actions', () => {
    const equipment = createStarterEquipmentProfile();
    const session = createAutoExpeditionSession(19, prototypeEventRegistry,
      createAutoCombatSquadSnapshot(equipment), createDefinitionLoadoutSnapshot(equipment),
      getArea('argent-frontier') as PlayableArea);
    const member = session.squad[0]!;
    const squadUnit = { ...member, side: 'squad' as const, health: member.maxHealth };
    const enemyUnit = { ...member, id: 'wolf-1', name: 'Grey Wolf', side: 'enemy' as const, health: 12 };
    const fight = { number: 1, name: 'Grey Wolf', result: 'victory' as const, duration: 2000,
      units: [squadUnit, enemyUnit],
      actions: [{ at: 1000, actorId: member.id, targetId: enemyUnit.id,
        label: 'Stab', effect: 'damage' as const, amount: 12, targetHealthAfter: 0 }],
      squadHealth: { [member.id]: member.maxHealth },
    };
    const saved = { ...session, phase: 'choose' as const,
      activeEncounter: { kind: 'combat' as const, fight },
      offers: ['vitality' as const] };
    const stage = createExpeditionView(saved).stage;
    expect(stage.kind).toBe('choose');
    if (stage.kind !== 'choose') throw new Error('Expected an upgrade offer.');
    expect(stage.fight?.actions).toEqual([]);
    expect(stage.fight?.units.find((unit) => unit.id === 'wolf-1')?.health).toBe(0);
    expect(fight.actions).toHaveLength(1);
  });
});
