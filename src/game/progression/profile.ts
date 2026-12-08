import { isFactionId, type FactionId } from '../world/areas.js';
import { legacyMemberNames, squadMemberIds, starterMemberNames, type SquadMemberId } from '../squad/identity.js';
import { experienceToNextLevel, MAX_SQUAD_LEVEL } from './experience.js';
import { allocatedAttributePoints, attributeIds, attributePointsAtLevel, emptyAttributeAllocation,
  type AttributeAllocation } from '../../shared/attributes.js';

export const PROGRESSION_PROFILE_SCHEMA_VERSION = 10;

export type FactionChoice =
  | { status: 'unselected' }
  | { status: 'selected'; factionId: FactionId };

export interface ProgressionProfile {
  schemaVersion: number;
  revision: number;
  squadLevel: number;
  experienceIntoLevel: number;
  attributeAllocations: Record<SquadMemberId, AttributeAllocation>;
  memberNames: Record<SquadMemberId, string>;
  factionChoice: FactionChoice;
  bossClears: Partial<Record<FactionId, string[]>>;
  areaSuccesses: Record<string, number>;
  dailyExpeditions: { utcDate: string; successes: number };
  contributedCrowns: Record<string, number>;
  discoveries: string[];
  legacySharedAccess: boolean;
  legacyFactionId?: FactionId;
  legacyDonationsRefunded: boolean;
  lastContribution?: { requestId: string; factionId: FactionId; initiativeId: string;
    requestedCrowns: number; chargedCrowns: number };
  resources: {
    crowns: number;
  };
}

export function createProgressionProfile(): ProgressionProfile {
  return {
    schemaVersion: PROGRESSION_PROFILE_SCHEMA_VERSION,
    revision: 0,
    squadLevel: 1,
    experienceIntoLevel: 0,
    attributeAllocations: emptyMemberAttributes(),
    memberNames: { ...starterMemberNames },
    factionChoice: { status: 'selected', factionId: 'argent-vanguard' },
    bossClears: {},
    areaSuccesses: {},
    dailyExpeditions: { utcDate: '', successes: 0 },
    contributedCrowns: {},
    discoveries: [],
    legacySharedAccess: false,
    legacyDonationsRefunded: false,
    resources: { crowns: 0 },
  };
}

export function assertProgressionProfile(
  profile: ProgressionProfile
): void {
  if (profile.schemaVersion !== PROGRESSION_PROFILE_SCHEMA_VERSION) {
    throw new Error('Unsupported progression profile version.');
  }
  if (!Number.isInteger(profile.revision) || profile.revision < 0) {
    throw new Error('Progression profile revision is invalid.');
  }
  if (
    !profile.factionChoice ||
    (profile.factionChoice.status !== 'unselected' &&
      (profile.factionChoice.status !== 'selected' ||
        !isFactionId(profile.factionChoice.factionId)))
  ) {
    throw new Error('Faction choice is damaged. Contact support.');
  }
  if (!profile.bossClears || typeof profile.bossClears !== 'object') {
    throw new Error('Boss clear record is invalid.');
  }
  if (!profile.areaSuccesses || typeof profile.areaSuccesses !== 'object' ||
    Array.isArray(profile.areaSuccesses) || Object.values(profile.areaSuccesses).some((count) =>
      !Number.isSafeInteger(count) || count < 0)) {
    throw new Error('Area success record is invalid.');
  }
  if (!profile.dailyExpeditions ||
    (profile.dailyExpeditions.utcDate !== '' &&
      !/^\d{4}-\d{2}-\d{2}$/.test(profile.dailyExpeditions.utcDate)) ||
    !Number.isInteger(profile.dailyExpeditions.successes) ||
    profile.dailyExpeditions.successes < 0 || profile.dailyExpeditions.successes > 5) {
    throw new Error('Daily expedition record is invalid.');
  }
  if (!profile.contributedCrowns || typeof profile.contributedCrowns !== 'object' ||
    Object.values(profile.contributedCrowns).some((amount) =>
      !Number.isSafeInteger(amount) || amount < 0)) {
    throw new Error('Contribution record is invalid.');
  }
  if (!Array.isArray(profile.discoveries) || profile.discoveries.some((id) => typeof id !== 'string') ||
    new Set(profile.discoveries).size !== profile.discoveries.length) {
    throw new Error('Discoveries record is invalid.');
  }
  if (typeof profile.legacySharedAccess !== 'boolean') throw new Error('Legacy access record is invalid.');
  if (typeof profile.legacyDonationsRefunded !== 'boolean') throw new Error('Legacy refund record is invalid.');
  if (profile.legacyFactionId !== undefined && !isFactionId(profile.legacyFactionId)) {
    throw new Error('Legacy faction record is invalid.');
  }
  if (profile.lastContribution && (
    typeof profile.lastContribution.requestId !== 'string' ||
    !isFactionId(profile.lastContribution.factionId) ||
    typeof profile.lastContribution.initiativeId !== 'string' ||
    !Number.isSafeInteger(profile.lastContribution.requestedCrowns) ||
    !Number.isSafeInteger(profile.lastContribution.chargedCrowns))) {
    throw new Error('Last contribution is invalid.');
  }
  if (
    !Number.isInteger(profile.squadLevel) ||
    profile.squadLevel < 1 || profile.squadLevel > MAX_SQUAD_LEVEL
  ) {
    throw new Error('Squad level is invalid.');
  }
  const nextLevelCost = experienceToNextLevel(profile.squadLevel);
  if (!Number.isInteger(profile.experienceIntoLevel) || profile.experienceIntoLevel < 0 ||
    (nextLevelCost === null ? profile.experienceIntoLevel !== 0 : profile.experienceIntoLevel >= nextLevelCost)) {
    throw new Error('Squad experience is invalid.');
  }
  validateMemberAttributes(profile.attributeAllocations, profile.squadLevel);
  if (!profile.memberNames || squadMemberIds.some((id) =>
    typeof profile.memberNames[id] !== 'string' ||
    profile.memberNames[id].trim().length < 1 ||
    profile.memberNames[id].length > 24
  )) throw new Error('Squad member names are invalid.');
  if (
    !Number.isInteger(profile.resources.crowns) ||
    profile.resources.crowns < 0
  ) {
    throw new Error('Crown balance is invalid.');
  }
}

export function migrateProgressionProfile(
  value: unknown,
  legacySquadLevel = 1
): ProgressionProfile {
  if (!value || typeof value !== 'object') {
    throw new Error('Progression profile is invalid.');
  }
  const stored = value as ProgressionProfile & {
    schemaVersion: number;
    resources: { supplies?: number; crowns?: number };
  };
  const v2 = stored.schemaVersion === 1
    ? {
        ...stored,
        schemaVersion: 2,
        squadLevel: Math.max(1, legacySquadLevel),
        resources: { crowns: stored.resources.supplies ?? 0 },
      }
    : stored;
  const migrated = v2.schemaVersion === 2
    ? {
        ...v2,
        schemaVersion: 3,
        factionChoice: { status: 'unselected' } as FactionChoice,
        bossClears: {},
      }
    : v2;
  const named = migrated.schemaVersion === 3
    ? { ...migrated, schemaVersion: 4,
        memberNames: { ...legacyMemberNames } }
    : migrated;
  const experienced = named.schemaVersion === 4
    ? { ...named, schemaVersion: 5,
        experienceIntoLevel: 0 }
    : named;
  const allocated = experienced.schemaVersion === 5
    ? { ...experienced, schemaVersion: 6,
        attributeAllocations: emptyMemberAttributes() }
    : experienced;
  const contributed = allocated.schemaVersion === 6
    ? { ...allocated, schemaVersion: 7, contributedCrowns: {} }
    : allocated;
  const archived = contributed.schemaVersion === 7
    ? { ...contributed, schemaVersion: 8,
        discoveries: [], legacySharedAccess: true, legacyDonationsRefunded: false,
        ...(contributed.factionChoice?.status === 'selected'
          ? { legacyFactionId: contributed.factionChoice.factionId } : {}) } : contributed;
  const counted = archived.schemaVersion === 8
    ? { ...archived, schemaVersion: 9, areaSuccesses: {} }
    : archived;
  const daily = counted.schemaVersion === 9
    ? { ...counted, schemaVersion: PROGRESSION_PROFILE_SCHEMA_VERSION,
        dailyExpeditions: { utcDate: '', successes: 0 } }
    : counted;
  const solo = { ...daily, factionChoice: { status: 'selected', factionId: 'argent-vanguard' } as FactionChoice };
  assertProgressionProfile(solo);
  return solo;
}

export function replaceAttributeAllocations(
  current: ProgressionProfile,
  members: readonly { memberId: string; points: AttributeAllocation }[]
): ProgressionProfile {
  assertProgressionProfile(current);
  if (!Array.isArray(members) || members.length !== squadMemberIds.length ||
    new Set(members.map((member) => member?.memberId)).size !== squadMemberIds.length) {
    throw new Error('Provide attributes for all three squad members.');
  }
  const allocations = Object.fromEntries(members.map((member) => [member.memberId, member.points]));
  validateMemberAttributes(allocations, current.squadLevel);
  if (squadMemberIds.every((id) => attributeIds.every((attribute) =>
    current.attributeAllocations[id][attribute] === allocations[id][attribute]))) return current;
  return { ...current, revision: current.revision + 1,
    attributeAllocations: Object.fromEntries(squadMemberIds.map((id) =>
      [id, { ...allocations[id] }])) as Record<SquadMemberId, AttributeAllocation> };
}

function emptyMemberAttributes(): Record<SquadMemberId, AttributeAllocation> {
  return Object.fromEntries(squadMemberIds.map((id) =>
    [id, emptyAttributeAllocation()])) as Record<SquadMemberId, AttributeAllocation>;
}

function validateMemberAttributes(value: unknown, level: number): void {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    Object.keys(value).length !== squadMemberIds.length) {
    throw new Error('Squad attributes are invalid.');
  }
  const members = value as Record<string, unknown>;
  for (const id of squadMemberIds) {
    const points = members[id];
    if (!points || typeof points !== 'object' || Array.isArray(points) ||
      Object.keys(points).length !== attributeIds.length) {
      throw new Error('Squad attributes are invalid.');
    }
    const allocation = points as Record<string, unknown>;
    if (attributeIds.some((attribute) =>
      !Number.isSafeInteger(allocation[attribute]) || (allocation[attribute] as number) < 0) ||
      allocatedAttributePoints(allocation as AttributeAllocation) > attributePointsAtLevel(level)) {
      throw new Error('Squad attributes exceed available points.');
    }
  }
}

export function renameSquadMember(current: ProgressionProfile, memberId: string, name: string): ProgressionProfile {
  assertProgressionProfile(current);
  if (!squadMemberIds.some((id) => id === memberId)) throw new Error('Unknown squad member.');
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 24) throw new Error('Name must be 1 to 24 characters.');
  return { ...current, revision: current.revision + 1,
    memberNames: { ...current.memberNames, [memberId]: trimmed } };
}
