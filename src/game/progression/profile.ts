import { isFactionId, type FactionId } from '../world/areas.js';
import { legacyMemberNames, squadMemberIds, starterMemberNames, type SquadMemberId } from '../squad/identity.js';
import { experienceToNextLevel, MAX_SQUAD_LEVEL } from './experience.js';

export const PROGRESSION_PROFILE_SCHEMA_VERSION = 5;

export type FactionChoice =
  | { status: 'unselected' }
  | { status: 'selected'; factionId: FactionId };

export interface ProgressionProfile {
  schemaVersion: number;
  revision: number;
  squadLevel: number;
  experienceIntoLevel: number;
  memberNames: Record<SquadMemberId, string>;
  factionChoice: FactionChoice;
  bossClears: Partial<Record<FactionId, string[]>>;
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
    memberNames: { ...starterMemberNames },
    factionChoice: { status: 'unselected' },
    bossClears: {},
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
    ? { ...named, schemaVersion: PROGRESSION_PROFILE_SCHEMA_VERSION,
        experienceIntoLevel: 0 }
    : named;
  assertProgressionProfile(experienced);
  return experienced;
}

export function renameSquadMember(current: ProgressionProfile, memberId: string, name: string): ProgressionProfile {
  assertProgressionProfile(current);
  if (!squadMemberIds.some((id) => id === memberId)) throw new Error('Unknown squad member.');
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 24) throw new Error('Name must be 1 to 24 characters.');
  return { ...current, revision: current.revision + 1,
    memberNames: { ...current.memberNames, [memberId]: trimmed } };
}

export function chooseFaction(
  current: ProgressionProfile,
  factionId: FactionId,
  allowDevSwitch = false
): ProgressionProfile {
  assertProgressionProfile(current);
  if (!isFactionId(factionId)) throw new Error('Unknown faction.');
  if (current.factionChoice.status === 'selected' && !allowDevSwitch) {
    throw new Error('Faction has already been chosen.');
  }
  return {
    ...current,
    revision: current.revision + 1,
    factionChoice: { status: 'selected', factionId },
    bossClears: Object.fromEntries(
      Object.entries(current.bossClears).map(([id, clears]) => [id, [...clears]])
    ),
    resources: { ...current.resources },
  };
}
