import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from './profile.js';
import { buyEquipment, sellEquipment } from './trade.js';
import { createProgressionProfile } from '../progression/profile.js';
import { createFactionProgress } from '../world/access.js';

describe('settlement equipment trade', () => {
  it('requires the matching shop and charges Crowns for a new owned instance', () => {
    const equipment = createStarterEquipmentProfile();
    const profile = { ...createProgressionProfile(), resources: { crowns: 100 } };
    const progress = createFactionProgress('argent-vanguard');
    expect(() => buyEquipment(equipment, profile, progress, 'vendor-wooden-short-sword', 'new-1'))
      .toThrow('locked');
    progress.funding['weaponsmith-1']!.contributedCrowns = 200;
    const bought = buyEquipment(equipment, profile, progress, 'vendor-wooden-short-sword', 'new-1');
    expect(bought.profile.resources.crowns).toBe(75);
    expect(bought.equipment.inventory.at(-1)).toEqual({ instanceId: 'new-1', definitionId: 'vendor-wooden-short-sword' });
    expect(equipment.inventory).toHaveLength(4);
  });

  it('requires Marketplace and refuses equipped items', () => {
    const equipment = createStarterEquipmentProfile();
    equipment.loadouts['member-1']!.mainHand = 'starter-short-sword-1';
    const profile = createProgressionProfile();
    const progress = createFactionProgress('argent-vanguard');
    expect(() => sellEquipment(equipment, profile, progress, 'starter-short-sword-2')).toThrow('Marketplace');
    progress.funding.marketplace!.contributedCrowns = 500;
    expect(() => sellEquipment(equipment, profile, progress, 'starter-short-sword-1')).toThrow('Unequip');
    const sold = sellEquipment(equipment, profile, progress, 'starter-short-sword-2');
    expect(sold.equipment.inventory.some((item) => item.instanceId === 'starter-short-sword-2')).toBe(false);
    expect(sold.profile.resources.crowns).toBeGreaterThan(0);
  });
});
