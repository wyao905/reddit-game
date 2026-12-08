import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ShopVisitView } from '../shared/api.js';
import { ShopScreen } from './shop.js';

const sword = { instanceId: 'sword-1', definitionId: 'wooden-short-sword', name: 'Wooden Short Sword',
  description: 'A sword', rarity: 'common' as const, itemLevel: 1, themeTags: [],
  allowedSlots: ['mainHand' as const], bonuses: { attack: 1 }, skills: [] };

describe('shop page', () => {
  it('shows priced stock, the inventory grid, and a separate Buyback grid', () => {
    const shop: ShopVisitView = {
      shopId: 'weaponsmith', crowns: 50, equipmentRevision: 1, progressionRevision: 1,
      stock: [{ item: { ...sword, instanceId: 'vendor-wooden-short-sword',
        definitionId: 'vendor-wooden-short-sword' }, price: 25 }],
      inventory: [sword], buyback: [], levels: [],
    };
    const html = renderToStaticMarkup(<ShopScreen shop={shop} loading={false}
      onAction={() => {}} onFund={() => {}} onBack={() => {}} />);
    expect(html).toContain('Weaponsmith');
    expect(html).toContain('25 Crowns');
    expect(html).toContain('Inventory');
    expect(html).toContain('1/60');
    expect(html).toContain('Buyback');
    expect(html).toContain('0/30');
    expect(html.indexOf('shop-store')).toBeLessThan(html.indexOf('shop-buyback'));
    expect(html.indexOf('shop-buyback')).toBeLessThan(html.indexOf('shop-inventory'));
  });
});
