import { equipmentCatalog } from '../game/equipment/catalog.js';
import {
  assertProfile,
  type EquipmentProfile,
} from '../game/equipment/profile.js';

const DEV_SUBREDDIT = 'veiled_frontier_dev';
const DEV_INSTANCE_PREFIX = 'dev-catalog-';

export function isDevCatalogSubreddit(subredditName: string): boolean {
  return subredditName === DEV_SUBREDDIT;
}

export function seedDevCatalogInventory(
  profile: EquipmentProfile
): EquipmentProfile {
  assertProfile(profile);
  if (profile.devCatalogSeeded) return profile;
  // Older test profiles already received the catalog before this marker existed.
  if (profile.inventory.some((item) => item.instanceId.startsWith(DEV_INSTANCE_PREFIX))) {
    return { ...profile, devCatalogSeeded: true };
  }
  const ownedIds = new Set(profile.inventory.map((item) => item.instanceId));
  const additions = equipmentCatalog.flatMap((definition) => {
    const instanceId = `${DEV_INSTANCE_PREFIX}${definition.id}`;
    return ownedIds.has(instanceId)
      ? []
      : [{ instanceId, definitionId: definition.id, upgradeLevel: 0 }];
  });
  if (additions.length === 0) return { ...profile, devCatalogSeeded: true };

  const seeded: EquipmentProfile = {
    ...profile,
    revision: profile.revision + 1,
    devCatalogSeeded: true,
    inventory: [...profile.inventory, ...additions],
    loadouts: Object.fromEntries(
      Object.entries(profile.loadouts).map(([memberId, loadout]) => [
        memberId,
        { ...loadout },
      ])
    ),
  };
  assertProfile(seeded);
  return seeded;
}
