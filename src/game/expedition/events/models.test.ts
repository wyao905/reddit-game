import { describe, expect, it } from 'vitest';
import { prototypeSquad } from '../../combat/fixtures.js';
import { CampEvent } from './camp-event.js';
import { applyEventEffects, type EventEffectState } from './effects.js';
import { EventRegistry } from './registry.js';
import { RuinsEvent } from './ruins-event.js';
import { VeiledDiscoveryEvent } from './veiled-discovery-event.js';

describe('event models', () => {
  it('keeps camp presentation and healing behavior inside the camp model', () => {
    const model = new CampEvent();
    const state = eventState({ 'member-1': 0, 'member-2': 10, 'member-3': 42 });
    const resolution = model.resolve('rest', { next: () => 0 });

    const details = applyEventEffects(resolution.effects, state);

    expect(model.title).toBe('Campfire Rest');
    expect(state.squadHealth).toEqual({ 'member-1': 24, 'member-2': 34, 'member-3': 48 });
    expect(details).toHaveLength(3);
  });

  it('lets the ruins model choose reward or damage effects at resolution time', () => {
    const model = new RuinsEvent();
    const rewardState = eventState();
    const damageState = eventState();

    applyEventEffects(
      model.resolve('investigate-ruins', { next: () => 0.1 }).effects,
      rewardState
    );
    applyEventEffects(
      model.resolve('investigate-ruins', { next: () => 0.9 }).effects,
      damageState
    );

    expect(rewardState.bonusCrowns).toBe(25);
    expect(damageState.squadHealth).toEqual({ 'member-1': 41, 'member-2': 41, 'member-3': 41 });
  });

  it('looks up and selects event models through a registry', () => {
    const camp = new CampEvent();
    const ruins = new RuinsEvent();
    const rare = new VeiledDiscoveryEvent();
    const registry = new EventRegistry([camp, ruins, rare]);

    expect(registry.get('camp')).toBe(camp);
    expect(registry.select('risk', { next: () => 0 })).toBe(ruins);
    expect(registry.select('rare', { next: () => 0 })).toBe(rare);
  });
});

function eventState(
  health: Record<string, number> = { 'member-1': 48, 'member-2': 48, 'member-3': 48 }
): EventEffectState {
  return {
    squad: prototypeSquad,
    squadHealth: { ...health },
    bonusCrowns: 0,
    rareRewards: [],
  };
}
