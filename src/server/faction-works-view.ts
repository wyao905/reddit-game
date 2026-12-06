import type { ProgressionProfile } from '../game/progression/profile.js';
import type { FactionProgress } from '../game/world/access.js';
import { factions } from '../game/world/areas.js';
import { factionInitiatives } from '../game/world/initiatives.js';
import type { FactionWorksView } from '../shared/api.js';
import type { EquipmentProfile } from '../game/equipment/profile.js';
import { shopForItem, shopStock, vendorPrice, salePrice } from '../game/equipment/shop.js';
import { prototypeEquipmentRegistry } from '../game/equipment/registry.js';
import { createEquipmentInventoryItemView } from './equipment-view.js';
import { initiativeCompleted } from '../game/world/access.js';

export function createFactionWorksView(profile: ProgressionProfile, progress: FactionProgress,
  equipment?: EquipmentProfile): FactionWorksView {
  if (progress.factionId !== 'argent-vanguard') throw new Error('Settlement progress is invalid.');
  return {
    factionName: factions[progress.factionId].name,
    crowns: profile.resources.crowns,
    progressionRevision: profile.revision,
    equipmentRevision: equipment?.revision ?? 0,
    stock: shopStock(progress).map((definition) => ({
      item: createEquipmentInventoryItemView({ instanceId: definition.id, definitionId: definition.id }),
      price: vendorPrice(definition), shop: shopForItem(definition.id)!,
    })),
    marketplaceUnlocked: initiativeCompleted(progress, 'marketplace'),
    marketInventory: initiativeCompleted(progress, 'marketplace') ?
      (equipment?.inventory ?? []).filter((item) => !Object.values(equipment?.loadouts ?? {})
        .some((loadout) => Object.values(loadout).includes(item.instanceId)))
        .map((item) => ({ item: createEquipmentInventoryItemView(item),
          price: salePrice(prototypeEquipmentRegistry.get(item.definitionId)) })) : [],
    archiveUnlocked: initiativeCompleted(progress, 'archive'),
    initiatives: factionInitiatives(progress.factionId).filter((initiative) => {
      const match = /^(armourer|tailor|weaponsmith|spellforge)-([2-3])$/.exec(initiative.id);
      return !match || progress.funding[`${match[1]}-${Number(match[2]) - 1}`]?.contributedCrowns ===
        progress.funding[`${match[1]}-${Number(match[2]) - 1}`]?.targetCrowns;
    }).map((initiative) => {
      const funded = progress.funding[initiative.id]!;
      return {
        id: initiative.id,
        kind: initiative.kind,
        name: initiative.name,
        description: initiative.description,
        targetCrowns: funded.targetCrowns,
        contributedCrowns: funded.contributedCrowns,
      };
    }),
  };
}
