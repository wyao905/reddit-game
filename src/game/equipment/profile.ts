import type { EquipmentRegistry } from './registry.js';
import type { EquipmentLoadout, EquipmentSlot } from './types.js';

export const EQUIPMENT_PROFILE_SCHEMA_VERSION = 2;
export const EQUIPMENT_INVENTORY_CAPACITY = 60;

export interface EquipmentInstance {
  instanceId: string;
  definitionId: string;
}

export type InstanceLoadout = Partial<Record<EquipmentSlot, string>>;

export interface EquipmentProfile {
  schemaVersion: number;
  revision: number;
  inventory: EquipmentInstance[];
  loadouts: Record<string, InstanceLoadout>;
}

export function createStarterEquipmentProfile(): EquipmentProfile {
  return {
    schemaVersion: EQUIPMENT_PROFILE_SCHEMA_VERSION,
    revision: 0,
    inventory: [
      instance('starter-short-sword', 'copper-short-sword'),
      instance('starter-shield', 'wooden-shield'),
      instance('starter-sceptre', 'wooden-sceptre'),
      instance('starter-talisman', 'bone-talisman'),
      instance('starter-longsword', 'copper-longsword'),
    ],
    loadouts: {
      mara: {
        mainHand: 'starter-short-sword',
        secondary: 'starter-shield',
      },
      tavi: {
        mainHand: 'starter-sceptre',
        secondary: 'starter-talisman',
      },
      oren: { mainHand: 'starter-longsword' },
    },
  };
}

export function replaceLoadouts(
  current: EquipmentProfile,
  loadouts: Record<string, InstanceLoadout>,
  memberIds: readonly string[],
  registry: EquipmentRegistry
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
  profile.revision += 1;
  assertProfile(profile);

  for (const [memberId, loadout] of Object.entries(profile.loadouts)) {
    for (const [slot, instanceId] of Object.entries(loadout)) {
      const item = getInstance(profile, instanceId);
      const definition = registry.get(item.definitionId);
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

  return profile;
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

export function assertProfile(profile: EquipmentProfile): void {
  if (profile.schemaVersion !== EQUIPMENT_PROFILE_SCHEMA_VERSION) {
    throw new Error('Unsupported equipment profile version.');
  }
  if (!Number.isInteger(profile.revision) || profile.revision < 0) {
    throw new Error('Equipment profile revision is invalid.');
  }
  const ownedIds = new Set(profile.inventory.map((item) => item.instanceId));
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
  if (stored.schemaVersion === 1) {
    const migrated: EquipmentProfile = {
      ...stored,
      schemaVersion: EQUIPMENT_PROFILE_SCHEMA_VERSION,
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
    assertProfile(migrated);
    return migrated;
  }
  assertProfile(stored);
  return stored;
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
  return { instanceId, definitionId };
}
