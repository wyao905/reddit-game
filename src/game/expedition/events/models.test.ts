import { describe, expect, it } from 'vitest';
import { prototypeSquad } from '../../combat/fixtures.js';
import { CampEvent } from './camp-event.js';
import { applyEventEffects, type EventEffectState } from './effects.js';
import { GoblinSnareEvent } from './goblin-snare-event.js';
import { LanternOrchardEvent } from './lantern-orchard-event.js';
import { EventRegistry, prototypeEventRegistry } from './registry.js';
import { RuinsEvent } from './ruins-event.js';
import { ShatteredCaravanEvent } from './shattered-caravan-event.js';
import { VeiledDiscoveryEvent } from './veiled-discovery-event.js';
import { WhisperingCairnEvent } from './whispering-cairn-event.js';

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

  it('offers area-specific events from their own pools', () => {
    expect(prototypeEventRegistry.select('frontier', { next: () => 0 }, ['camp', 'ruins']).id)
      .toBe('lantern-orchard');
    expect(prototypeEventRegistry.select('frontier', { next: () => 0.99 }, ['camp', 'ruins']).id)
      .toBe('goblin-snare');
    expect(prototypeEventRegistry.select('hollowroot-pass', { next: () => 0 }, ['camp', 'ruins']).id)
      .toBe('shattered-caravan');
    expect(prototypeEventRegistry.select('hollowroot-pass', { next: () => 0.99 }, ['camp', 'ruins']).id)
      .toBe('whispering-cairn');
  });

  it('lets Lantern Orchard trade health for pending Crowns', () => {
    const model = new LanternOrchardEvent();
    const healed = eventState({ 'member-1': 0, 'member-2': 20, 'member-3': 48 });
    const sold = eventState();
    applyEventEffects(model.resolve('eat-fruit', { next: () => 0 }).effects, healed);
    applyEventEffects(model.resolve('sell-fruit', { next: () => 0 }).effects, sold);
    expect(healed.squadHealth).toEqual({ 'member-1': 0, 'member-2': 30, 'member-3': 48 });
    expect(sold.bonusCrowns).toBe(25);
  });

  it('resolves the Goblin Snare risk when the cache is opened', () => {
    const model = new GoblinSnareEvent();
    const reward = eventState();
    const trap = eventState();
    const detour = eventState();
    applyEventEffects(model.resolve('open-cache', { next: () => 0.1 }).effects, reward);
    applyEventEffects(model.resolve('open-cache', { next: () => 0.9 }).effects, trap);
    applyEventEffects(model.resolve('avoid-snare', { next: () => 0.9 }).effects, detour);
    expect(reward.bonusCrowns).toBe(40);
    expect(trap.squadHealth).toEqual({ 'member-1': 42, 'member-2': 42, 'member-3': 42 });
    expect(detour.squadHealth).toEqual(eventState().squadHealth);
  });

  it('charges health for caravan salvage or heals members who shelter', () => {
    const model = new ShatteredCaravanEvent();
    const salvage = eventState();
    const shelter = eventState({ 'member-1': 0, 'member-2': 20, 'member-3': 48 });
    applyEventEffects(model.resolve('salvage-cargo', { next: () => 0 }).effects, salvage);
    applyEventEffects(model.resolve('take-shelter', { next: () => 0 }).effects, shelter);
    expect(salvage.bonusCrowns).toBe(35);
    expect(salvage.squadHealth).toEqual({ 'member-1': 44, 'member-2': 44, 'member-3': 44 });
    expect(shelter.squadHealth).toEqual({ 'member-1': 0, 'member-2': 27, 'member-3': 48 });
  });

  it('resolves both cairn outcomes and keeps safe rest from reviving members', () => {
    const model = new WhisperingCairnEvent();
    const injured = { 'member-1': 0, 'member-2': 20, 'member-3': 48 };
    const restored = eventState(injured);
    const harmed = eventState(injured);
    const rested = eventState(injured);
    applyEventEffects(model.resolve('channel-runes', { next: () => 0.1 }).effects, restored);
    applyEventEffects(model.resolve('channel-runes', { next: () => 0.9 }).effects, harmed);
    applyEventEffects(model.resolve('rest-beside-cairn', { next: () => 0.9 }).effects, rested);
    expect(restored.squadHealth).toEqual({ 'member-1': 24, 'member-2': 44, 'member-3': 48 });
    expect(harmed.squadHealth).toEqual({ 'member-1': 0, 'member-2': 15, 'member-3': 43 });
    expect(rested.squadHealth).toEqual({ 'member-1': 0, 'member-2': 25, 'member-3': 48 });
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
