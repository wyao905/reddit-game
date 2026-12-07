import { describe, expect, it } from 'vitest';
import { prototypeEquipmentRegistry } from './registry.js';
import { shopStock, vendorEquipmentCatalog, vendorPrice, purchasePrice, salePrice } from './shop.js';
import { createFactionProgress } from '../world/access.js';

describe('settlement shops', () => {
  it('offers level 1 and 4 vendor gear only after the matching shop opens', () => {
    expect(vendorEquipmentCatalog).toHaveLength(24);
    const progress = createFactionProgress('argent-vanguard');
    expect(shopStock(progress)).toHaveLength(0);
    progress.funding['weaponsmith-1']!.contributedCrowns = 1200;
    const stock = shopStock(progress);
    expect(stock.map((item) => item.itemLevel)).toEqual([1, 4, 1, 4]);
    expect(stock.every((item) => item.id.startsWith('vendor-'))).toBe(true);
    expect(vendorPrice(stock[0]!)).toBe(25);
    expect(purchasePrice(stock[0]!, true)).toBe(24);
    expect(vendorPrice(stock[1]!)).toBe(80);
    expect(salePrice(stock[1]!)).toBeLessThan(vendorPrice(stock[1]!));
    expect(prototypeEquipmentRegistry.getDropPool({ rarity: 'common', minItemLevel: 1,
      maxItemLevel: 4, themeTags: ['frontier'] }).some((item) => item.id.startsWith('vendor-'))).toBe(false);
  });
});
