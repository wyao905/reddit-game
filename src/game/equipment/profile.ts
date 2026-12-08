import type { EquipmentRegistry } from './registry.js';
import type { EquipmentLoadout, EquipmentSlot } from './types.js';
import { migrateSquadMemberRecord, squadMemberIds } from '../squad/identity.js';

export const EQUIPMENT_PROFILE_SCHEMA_VERSION = 5;
export const EQUIPMENT_INVENTORY_CAPACITY = 60;

export interface EquipmentInstance {
  instanceId: string;
  definitionId: string;
  upgradeLevel?: number;
}

export type InstanceLoadout = Partial<Record<EquipmentSlot, string>>;

export interface EquipmentProfile {
  schemaVersion: number;
  revision: number;
  devCatalogSeeded?: boolean;
  inventory: EquipmentInstance[];
  loadouts: Record<string, InstanceLoadout>;
}

export function createStarterEquipmentProfile(): EquipmentProfile {
  return {
    schemaVersion: EQUIPMENT_PROFILE_SCHEMA_VERSION,
    revision: 0,
    inventory: [
      instance('starter-short-sword-1', 'wooden-short-sword'),
      instance('starter-short-sword-2', 'wooden-short-sword'),
      instance('starter-cask-lid-buckler', 'cask-lid-buckler'),
      instance('starter-gnarled-branch', 'gnarled-branch'),
    ],
    loadouts: Object.fromEntries(squadMemberIds.map((id) => [id, {}])),
  };
}

export function replaceLoadouts(
  current: EquipmentProfile,
  loadouts: Record<string, InstanceLoadout>,
  memberIds: readonly string[],
  registry: EquipmentRegistry,
  squadLevel: number,
  inventoryOrder: readonly string[]
): EquipmentProfile {
  assertProfile(current);
  const expectedMembers = new Set(memberIds);
  const receivedMembers = Object.keys(loadouts);
  if (
    receivedMembers.length !== expectedMembers.size ||
    receivedMembers.some((memberId) => !expectedMembers.has(memberId))
  ) {
    throw new Error('A complete squad loadout is required.');
  }

  const profile = cloneProfile(current);
  profile.loadouts = Object.fromEntries(
    memberIds.map((memberId) => [memberId, { ...loadouts[memberId] }])
  );
  assertProfile(profile);
  for (const [memberId, loadout] of Object.entries(profile.loadouts)) {
    for (const [slot, instanceId] of Object.entries(loadout)) {
      const item = getInstance(profile, instanceId);
      const definition = registry.get(item.definitionId);
      if (definition.itemLevel > squadLevel) {
        throw new Error(
          `${definition.name} requires squad level ${definition.itemLevel}.`
        );
      }
      if (!definition.allowedSlots.includes(slot as EquipmentSlot)) {
        throw new Error(`${definition.name} cannot be equipped in ${slot}.`);
      }
    }

    const mainHandId = loadout.mainHand;
    if (mainHandId && loadout.secondary) {
      const mainHand = getInstance(profile, mainHandId);
      if (registry.get(mainHand.definitionId).handUsage === 2) {
        throw new Error(
          `The ${memberId} loadout cannot combine a two-handed weapon and secondary equipment.`
        );
      }
    }
  }

  profile.inventory = reorderInventory(profile, inventoryOrder);
  const currentEquipped = new Set(Object.values(current.loadouts)
    .flatMap((loadout) => Object.values(loadout)));
  const currentInventoryOrder = current.inventory
    .filter((item) => !currentEquipped.has(item.instanceId))
    .map((item) => item.instanceId);
  const sameLoadouts = memberIds.every((memberId) => {
    const before = current.loadouts[memberId] ?? {};
    const after = profile.loadouts[memberId] ?? {};
    const slots = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...slots].every((slot) =>
      before[slot as EquipmentSlot] === after[slot as EquipmentSlot]);
  });
  if (sameLoadouts && inventoryOrder.every((id, index) => id === currentInventoryOrder[index])) {
    return current;
  }
  profile.revision += 1;
  assertProfile(profile);

  return profile;
}

function reorderInventory(
  profile: EquipmentProfile,
  inventoryOrder: readonly string[]
): EquipmentInstance[] {
  const equippedIds = new Set(
    Object.values(profile.loadouts).flatMap((loadout) => Object.values(loadout))
  );
  const expectedIds = profile.inventory
    .filter((item) => !equippedIds.has(item.instanceId))
    .map((item) => item.instanceId);
  if (
    inventoryOrder.length !== expectedIds.length ||
    new Set(inventoryOrder).size !== inventoryOrder.length ||
    inventoryOrder.some((instanceId) => !expectedIds.includes(instanceId))
  ) {
    throw new Error('Inventory order must contain every unequipped item once.');
  }

  const byId = new Map(
    profile.inventory.map((item) => [item.instanceId, item])
  );
  return [
    ...inventoryOrder.map((instanceId) => byId.get(instanceId)!),
    ...profile.inventory.filter((item) => equippedIds.has(item.instanceId)),
  ];
}

export function createDefinitionLoadoutSnapshot(
  profile: EquipmentProfile
): Record<string, EquipmentLoadout> {
  assertProfile(profile);
  return Object.fromEntries(
    Object.entries(profile.loadouts).map(([memberId, loadout]) => [
      memberId,
      Object.fromEntries(
        Object.entries(loadout).map(([slot, instanceId]) => [
          slot,
          getInstance(profile, instanceId).definitionId,
        ])
      ),
    ])
  );
}

export function highestEquippedItemLevel(
  profile: EquipmentProfile,
  registry: EquipmentRegistry
): number {
  assertProfile(profile);
  const equippedIds = new Set(
    Object.values(profile.loadouts).flatMap((loadout) => Object.values(loadout))
  );
  return profile.inventory.reduce((highest, item) =>
    equippedIds.has(item.instanceId)
      ? Math.max(highest, registry.get(item.definitionId).itemLevel)
      : highest,
  1);
}

export function assertProfile(profile: EquipmentProfile): void {
  if (profile.schemaVersion !== EQUIPMENT_PROFILE_SCHEMA_VERSION) {
    throw new Error('Unsupported equipment profile version.');
  }
  if (!Number.isInteger(profile.revision) || profile.revision < 0) {
    throw new Error('Equipment profile revision is invalid.');
  }
  const ownedIds = new Set(profile.inventory.map((item) => item.instanceId));
  if (profile.inventory.some((item) => !Number.isSafeInteger(item.upgradeLevel ?? 0) ||
    (item.upgradeLevel ?? 0) < 0)) throw new Error('Equipment upgrade level is invalid.');
  if (ownedIds.size !== profile.inventory.length) {
    throw new Error('Equipment instance IDs must be unique.');
  }
  const equippedIds = Object.values(profile.loadouts).flatMap((loadout) =>
    Object.values(loadout)
  );
  if (equippedIds.some((instanceId) => !ownedIds.has(instanceId))) {
    throw new Error('A loadout references equipment that is not owned.');
  }
  if (new Set(equippedIds).size !== equippedIds.length) {
    throw new Error('One equipment instance cannot be equipped twice.');
  }
  const unequippedCount = profile.inventory.length - equippedIds.length;
  if (unequippedCount > EQUIPMENT_INVENTORY_CAPACITY) {
    throw new Error(
      `Equipment inventory cannot exceed ${EQUIPMENT_INVENTORY_CAPACITY} unequipped items.`
    );
  }
}

export function migrateEquipmentProfile(value: unknown): EquipmentProfile {
  if (!value || typeof value !== 'object') {
    throw new Error('Equipment profile is invalid.');
  }
  const stored = value as EquipmentProfile & {
    schemaVersion: number;
    loadouts: Record<string, InstanceLoadout & { offHand?: string }>;
  };
  let migrated: EquipmentProfile;
  if (stored.schemaVersion === 1) {
    migrated = {
      ...stored,
      schemaVersion: 2,
      loadouts: Object.fromEntries(
        Object.entries(stored.loadouts).map(([memberId, loadout]) => {
          const { offHand: legacySecondary, ...current } = loadout;
          return [memberId, {
            ...current,
            ...(legacySecondary && current.secondary === undefined
              ? { secondary: legacySecondary }
              : {}),
          }];
        })
      ),
    };
  } else {
    migrated = stored;
  }

  if (migrated.schemaVersion === 2) {
    migrated = {
      ...migrated,
      schemaVersion: 3,
      inventory: migrated.inventory.map((item) => ({
        ...item,
        definitionId: migrateEquipmentDefinitionId(item.definitionId),
      })),
    };
  }
  if (migrated.schemaVersion === 3) {
    migrated = {
      ...migrated,
      schemaVersion: 4,
      loadouts: migrateSquadMemberRecord(migrated.loadouts),
    };
  }
  if (migrated.schemaVersion === 4) migrated = {
    ...migrated,
    schemaVersion: EQUIPMENT_PROFILE_SCHEMA_VERSION,
    inventory: migrated.inventory.map((item) => ({ ...item, upgradeLevel: item.upgradeLevel ?? 0 })),
  };
  migrated = repairDuplicateDevCatalogItems(migrated);
  assertProfile(migrated);
  return migrated;
}

function repairDuplicateDevCatalogItems(profile: EquipmentProfile): EquipmentProfile {
  if (!Array.isArray(profile.inventory)) throw new Error('Equipment inventory is invalid.');
  const seen = new Map<string, EquipmentInstance>();
  let repaired = false;
  const inventory = profile.inventory.filter((item) => {
    if (!item || typeof item.instanceId !== 'string') return true;
    const previous = seen.get(item.instanceId);
    if (!previous) { seen.set(item.instanceId, item); return true; }
    if (!item.instanceId.startsWith('dev-catalog-') ||
      previous.definitionId !== item.definitionId ||
      (previous.upgradeLevel ?? 0) !== (item.upgradeLevel ?? 0)) return true;
    repaired = true;
    return false;
  });
  return repaired ? { ...profile, revision: profile.revision + 1,
    inventory, devCatalogSeeded: true } : profile;
}

export function migrateEquipmentDefinitionId(id: string): string {
  return {
    'wooden-shield': 'copper-buckler',
    'wooden-sceptre': 'gnarled-branch',
    'bone-talisman': 'raven-claw-talisman',
  }[id] ?? id;
}

function getInstance(
  profile: EquipmentProfile,
  instanceId: string
): EquipmentInstance {
  const item = profile.inventory.find(
    (candidate) => candidate.instanceId === instanceId
  );
  if (!item) throw new Error(`Unknown equipment instance "${instanceId}".`);
  return item;
}

function cloneProfile(profile: EquipmentProfile): EquipmentProfile {
  return {
    ...profile,
    inventory: profile.inventory.map((item) => ({ ...item })),
    loadouts: Object.fromEntries(
      Object.entries(profile.loadouts).map(([memberId, loadout]) => [
        memberId,
        { ...loadout },
      ])
    ),
  };
}

function instance(instanceId: string, definitionId: string): EquipmentInstance {
  return { instanceId, definitionId, upgradeLevel: 0 };
}
