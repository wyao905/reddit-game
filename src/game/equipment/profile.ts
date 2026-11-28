import type { EquipmentRegistry } from './registry.js';
import type { EquipmentLoadout, EquipmentSlot } from './types.js';

export const EQUIPMENT_PROFILE_SCHEMA_VERSION = 1;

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
        offHand: 'starter-shield',
      },
      tavi: {
        mainHand: 'starter-sceptre',
        offHand: 'starter-talisman',
      },
      oren: { mainHand: 'starter-longsword' },
    },
  };
}

export function equipItem(
  current: EquipmentProfile,
  memberId: string,
  slot: EquipmentSlot,
  instanceId: string,
  memberIds: readonly string[],
  registry: EquipmentRegistry
): EquipmentProfile {
  assertProfile(current);
  if (!memberIds.includes(memberId)) throw new Error('Unknown squad member.');
  const item = current.inventory.find(
    (candidate) => candidate.instanceId === instanceId
  );
  if (!item) throw new Error('That equipment is not owned.');
  const definition = registry.get(item.definitionId);
  if (!definition.allowedSlots.includes(slot)) {
    throw new Error(`${definition.name} cannot be equipped in ${slot}.`);
  }

  const profile = cloneProfile(current);
  for (const loadout of Object.values(profile.loadouts)) {
    for (const [equippedSlot, equippedId] of Object.entries(loadout)) {
      if (equippedId === instanceId) delete loadout[equippedSlot as EquipmentSlot];
    }
  }

  const loadout = profile.loadouts[memberId] ?? {};
  if (slot === 'mainHand' && definition.handUsage === 2) {
    delete loadout.offHand;
  }
  if (slot === 'offHand' && loadout.mainHand) {
    const mainHand = getInstance(profile, loadout.mainHand);
    if (registry.get(mainHand.definitionId).handUsage === 2) {
      delete loadout.mainHand;
    }
  }
  loadout[slot] = instanceId;
  profile.loadouts[memberId] = loadout;
  profile.revision += 1;
  return profile;
}

export function unequipItem(
  current: EquipmentProfile,
  memberId: string,
  slot: EquipmentSlot,
  memberIds: readonly string[]
): EquipmentProfile {
  assertProfile(current);
  if (!memberIds.includes(memberId)) throw new Error('Unknown squad member.');
  const profile = cloneProfile(current);
  const loadout = profile.loadouts[memberId] ?? {};
  delete loadout[slot];
  profile.loadouts[memberId] = loadout;
  profile.revision += 1;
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
