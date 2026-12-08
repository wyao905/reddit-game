import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from '../equipment/profile.js';
import { prepareMarketplaceSale } from './marketplace-sale.js';

describe('expedition Marketplace sale', () => {
  it('prices owned and pending equipment once and turns the sale into removals', () => {
    const equipment = createStarterEquipmentProfile();
    const pending = [{ instanceId: 'reward-1', definitionId: 'copper-short-sword' }];
    const sale = prepareMarketplaceSale(equipment, pending, {
      inventoryOrder: equipment.inventory.slice(1).map((item) => item.instanceId),
      trashRewardInstanceIds: [], trashInventoryInstanceIds: [],
      sellRewardInstanceIds: ['reward-1'], sellInventoryInstanceIds: ['starter-short-sword-1'],
    }, true);
    expect(sale.earnedCrowns).toBeGreaterThan(0);
    expect(sale.resolution.trashRewardInstanceIds).toEqual(['reward-1']);
    expect(sale.resolution.trashInventoryInstanceIds).toEqual(['starter-short-sword-1']);
  });

  it('rejects forged IDs, conflicting marks, and sales before unlock', () => {
    const equipment = createStarterEquipmentProfile();
    const base = { inventoryOrder: equipment.inventory.map((item) => item.instanceId),
      trashRewardInstanceIds: [], trashInventoryInstanceIds: [] };
    expect(() => prepareMarketplaceSale(equipment, [], {
      ...base, sellInventoryInstanceIds: ['starter-short-sword-1'],
    }, false)).toThrow('Marketplace');
    expect(() => prepareMarketplaceSale(equipment, [], {
      ...base, sellInventoryInstanceIds: ['forged'],
    }, true)).toThrow('owned');
    expect(() => prepareMarketplaceSale(equipment, [], {
      ...base, trashInventoryInstanceIds: ['starter-short-sword-1'],
      sellInventoryInstanceIds: ['starter-short-sword-1'],
    }, true)).toThrow('one action');
  });
});
