import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from './profile.js';
import { applyShopAction, createShopVisit } from './shop-visit.js';
import { createProgressionProfile } from '../progression/profile.js';
import { createFactionProgress } from '../world/access.js';

function setup() {
  const equipment = createStarterEquipmentProfile();
  const profile = { ...createProgressionProfile(), resources: { crowns: 100 } };
  const progress = createFactionProgress('argent-vanguard');
  progress.funding['weaponsmith-1']!.contributedCrowns = 200;
  return { equipment, profile, progress, visit: createShopVisit('visit-1', 'weaponsmith', 0) };
}

describe('shop visit', () => {
  it('sells before Marketplace, then buys back the same instance for the credited price', () => {
    const state = setup();
    const sold = applyShopAction('sell', 'starter-short-sword-1', undefined,
      state.equipment, state.profile, state.progress, state.visit, 'unused');
    expect(sold.visit.buyback).toHaveLength(1);
    expect(sold.equipment.inventory.some((item) => item.instanceId === 'starter-short-sword-1')).toBe(false);
    expect(sold.profile.resources.crowns).toBe(100 + sold.visit.buyback[0]!.price);
    const boughtBack = applyShopAction('buyback', 'starter-short-sword-1', undefined,
      sold.equipment, sold.profile, state.progress, sold.visit, 'unused');
    expect(boughtBack.profile.resources.crowns).toBe(100);
    expect(boughtBack.visit.buyback).toHaveLength(0);
    expect(boughtBack.equipment.inventory.find((item) => item.instanceId === 'starter-short-sword-1'))
      .toEqual(state.equipment.inventory[0]);
  });

  it('limits buying to the visited shop and saves a complete inventory reorder', () => {
    const state = setup();
    expect(() => applyShopAction('buy', 'vendor-leather-helmet', undefined,
      state.equipment, state.profile, state.progress, state.visit, 'new'))
      .toThrow('locked');
    const order = state.equipment.inventory.map((item) => item.instanceId).reverse();
    const sorted = applyShopAction('reorder', undefined, order,
      state.equipment, state.profile, state.progress, state.visit, 'unused');
    expect(sorted.equipment.inventory.map((item) => item.instanceId)).toEqual(order);
    expect(() => applyShopAction('reorder', undefined, ['starter-short-sword-1'],
      state.equipment, state.profile, state.progress, state.visit, 'unused'))
      .toThrow('Inventory order changed');
  });

  it('uses the instance upgrade level and Marketplace benefit for sale value', () => {
    const state = setup();
    state.equipment.inventory[0]!.upgradeLevel = 3;
    state.progress.funding.marketplace!.contributedCrowns = 500;
    const sold = applyShopAction('sell', 'starter-short-sword-1', undefined,
      state.equipment, state.profile, state.progress, state.visit, 'unused');
    expect(sold.visit.buyback[0]!.price).toBe(21);
  });

  it('blocks a sale when all 30 Buyback slots are occupied', () => {
    const state = setup();
    state.visit.buyback = Array.from({ length: 30 }, (_, index) => ({
      item: { instanceId: `old-${index}`, definitionId: 'wooden-short-sword', upgradeLevel: 0 }, price: 8,
    }));
    expect(() => applyShopAction('sell', 'starter-short-sword-1', undefined,
      state.equipment, state.profile, state.progress, state.visit, 'unused')).toThrow('Buyback is full');
    expect(state.equipment.inventory).toHaveLength(4);
  });
});
