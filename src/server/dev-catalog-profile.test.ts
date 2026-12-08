import { describe, expect, it } from 'vitest';
import { equipmentCatalog } from '../game/equipment/catalog.js';
import { createStarterEquipmentProfile } from '../game/equipment/profile.js';
import {
  isDevCatalogSubreddit,
  seedDevCatalogInventory,
} from './dev-catalog-profile.js';

describe('development catalog inventory', () => {
  it('is enabled only for the development subreddit', () => {
    expect(isDevCatalogSubreddit('veiled_frontier_dev')).toBe(true);
    expect(isDevCatalogSubreddit('veiled_frontier')).toBe(false);
    expect(isDevCatalogSubreddit('another_subreddit')).toBe(false);
  });

  it('adds one visible test instance of every catalog definition', () => {
    const original = createStarterEquipmentProfile();
    original.loadouts['member-1'] = { mainHand: 'starter-short-sword-1' };

    const seeded = seedDevCatalogInventory(original);
    const testItems = seeded.inventory.filter((item) =>
      item.instanceId.startsWith('dev-catalog-')
    );

    expect(testItems).toHaveLength(equipmentCatalog.length);
    expect(new Set(testItems.map((item) => item.definitionId))).toEqual(
      new Set(equipmentCatalog.map((item) => item.id))
    );
    expect(seeded.loadouts).toEqual(original.loadouts);
    expect(seeded.revision).toBe(original.revision + 1);
  });

  it('does not add duplicates or change the revision on later loads', () => {
    const once = seedDevCatalogInventory(createStarterEquipmentProfile());
    const twice = seedDevCatalogInventory(once);

    expect(twice).toBe(once);
    expect(twice.inventory).toHaveLength(once.inventory.length);
    expect(twice.revision).toBe(once.revision);
  });

  it('does not recreate a test item after it is sold or stored', () => {
    const once = seedDevCatalogInventory(createStarterEquipmentProfile());
    const soldId = 'dev-catalog-copper-short-sword';
    const afterSale = { ...once, revision: once.revision + 1,
      inventory: once.inventory.filter((item) => item.instanceId !== soldId) };
    const reloaded = seedDevCatalogInventory(afterSale);
    expect(reloaded).toBe(afterSale);
    expect(reloaded.inventory.some((item) => item.instanceId === soldId)).toBe(false);
  });

  it('marks an older seeded profile without adding back missing items', () => {
    const once = seedDevCatalogInventory(createStarterEquipmentProfile());
    const legacy = { ...once, devCatalogSeeded: undefined,
      inventory: once.inventory.filter((item) => item.instanceId !== 'dev-catalog-copper-short-sword') };
    const migrated = seedDevCatalogInventory(legacy);
    expect(migrated.devCatalogSeeded).toBe(true);
    expect(migrated.inventory).toHaveLength(legacy.inventory.length);
  });
});
