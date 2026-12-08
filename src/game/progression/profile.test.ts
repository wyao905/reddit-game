import { describe, expect, it } from 'vitest';
import {
  createProgressionProfile,
  migrateProgressionProfile,
  renameSquadMember,
  replaceAttributeAllocations,
} from './profile.js';

const emptyPoints = { maxHealth: 0, attack: 0, defense: 0, magic: 0, resistance: 0 };

describe('progression profile', () => {
  it('starts a new squad at level 1 with no Crowns', () => {
    expect(createProgressionProfile()).toMatchObject({
      schemaVersion: 10,
      memberNames: { 'member-1': 'Explorer 1', 'member-2': 'Explorer 2', 'member-3': 'Explorer 3' },
      squadLevel: 1,
      experienceIntoLevel: 0,
      attributeAllocations: {
        'member-1': emptyPoints, 'member-2': emptyPoints, 'member-3': emptyPoints,
      },
      factionChoice: { status: 'selected', factionId: 'argent-vanguard' },
      contributedCrowns: {},
      areaSuccesses: {},
      dailyExpeditions: { utcDate: '', successes: 0 },
      discoveries: [],
      legacySharedAccess: false,
      legacyDonationsRefunded: false,
      resources: { crowns: 0 },
    });
  });

  it('migrates supplies and derives the legacy squad level', () => {
    expect(migrateProgressionProfile({
      schemaVersion: 1,
      revision: 3,
      resources: { supplies: 240 },
    }, 4)).toEqual({
      schemaVersion: 10,
      revision: 3,
      squadLevel: 4,
      experienceIntoLevel: 0,
      attributeAllocations: {
        'member-1': emptyPoints, 'member-2': emptyPoints, 'member-3': emptyPoints,
      },
      factionChoice: { status: 'selected', factionId: 'argent-vanguard' },
      bossClears: {},
      areaSuccesses: {},
      dailyExpeditions: { utcDate: '', successes: 0 },
      contributedCrowns: {},
      discoveries: [],
      legacySharedAccess: true,
      legacyDonationsRefunded: false,
      memberNames: { 'member-1': 'Mara', 'member-2': 'Oren', 'member-3': 'Tavi' },
      resources: { crowns: 240 },
    });
  });

  it('migrates an existing level 4 profile with 15 unspent points per member', () => {
    const { attributeAllocations: _points, ...old } = createProgressionProfile();
    const migrated = migrateProgressionProfile({ ...old, schemaVersion: 5, squadLevel: 4,
      experienceIntoLevel: 77 });
    expect(migrated).toMatchObject({ schemaVersion: 10, squadLevel: 4, experienceIntoLevel: 77,
      attributeAllocations: { 'member-1': emptyPoints, 'member-2': emptyPoints, 'member-3': emptyPoints } });
    const assigned = replaceAttributeAllocations(migrated, [
      { memberId: 'member-1', points: { ...emptyPoints, maxHealth: 15 } },
      { memberId: 'member-2', points: { ...emptyPoints, magic: 15 } },
      { memberId: 'member-3', points: { ...emptyPoints } },
    ]);
    expect(assigned.attributeAllocations['member-1'].maxHealth).toBe(15);
    expect(assigned.revision).toBe(migrated.revision + 1);
  });

  it('adds area success tracking to existing profiles without losing progress', () => {
    const { areaSuccesses: _successes, ...old } = createProgressionProfile();
    const migrated = migrateProgressionProfile({ ...old, schemaVersion: 8,
      bossClears: { 'argent-vanguard': ['argent-frontier'] }, resources: { crowns: 275 } });
    expect(migrated).toMatchObject({ schemaVersion: 10, areaSuccesses: {}, dailyExpeditions: { utcDate: '', successes: 0 },
      bossClears: { 'argent-vanguard': ['argent-frontier'] }, resources: { crowns: 275 } });
  });

  it('adds an empty daily count to an existing profile without changing its rewards', () => {
    const { dailyExpeditions: _daily, ...old } = createProgressionProfile();
    const migrated = migrateProgressionProfile({ ...old, schemaVersion: 9,
      areaSuccesses: { 'argent-frontier': 8 }, resources: { crowns: 720 } });
    expect(migrated.dailyExpeditions).toEqual({ utcDate: '', successes: 0 });
    expect(migrated.areaSuccesses['argent-frontier']).toBe(8);
    expect(migrated.resources.crowns).toBe(720);
  });

  it('allows free reassignment but rejects excess, negative, or incomplete points', () => {
    const profile = { ...createProgressionProfile(), squadLevel: 2 };
    const members = [
      { memberId: 'member-1', points: { ...emptyPoints, attack: 5 } },
      { memberId: 'member-2', points: { ...emptyPoints } },
      { memberId: 'member-3', points: { ...emptyPoints } },
    ];
    const assigned = replaceAttributeAllocations(profile, members);
    expect(replaceAttributeAllocations(profile, [
      { memberId: 'member-1', points: { ...emptyPoints } },
      ...members.slice(1),
    ])).toBe(profile);
    expect(replaceAttributeAllocations(assigned, members)).toBe(assigned);
    const reassigned = replaceAttributeAllocations(assigned, [
      { memberId: 'member-1', points: { ...emptyPoints, resistance: 5 } },
      ...members.slice(1),
    ]);
    expect(reassigned.attributeAllocations['member-1']).toEqual({ ...emptyPoints, resistance: 5 });
    expect(() => replaceAttributeAllocations(profile, [
      { memberId: 'member-1', points: { ...emptyPoints, attack: 6 } },
      ...members.slice(1),
    ])).toThrow('exceed available points');
    expect(() => replaceAttributeAllocations(profile, members.slice(0, 2))).toThrow('all three');
    expect(() => replaceAttributeAllocations(profile, [members[0]!, members[0]!, members[2]!]))
      .toThrow('all three');
    expect(() => replaceAttributeAllocations(profile, [
      { memberId: 'member-1', points: { ...emptyPoints, attack: -1 } },
      ...members.slice(1),
    ])).toThrow('exceed available points');
  });

  it('migrates a prior faction into the solo Vanguard without losing Crowns or clears', () => {
    const old = { ...createProgressionProfile(), schemaVersion: 7,
      factionChoice: { status: 'selected', factionId: 'ironborne' },
      bossClears: { ironborne: ['ironborne-frontier'] }, resources: { crowns: 80 } };
    const migrated = migrateProgressionProfile(old);
    expect(migrated).toMatchObject({ factionChoice: { status: 'selected', factionId: 'argent-vanguard' },
      bossClears: { ironborne: ['ironborne-frontier'] }, resources: { crowns: 80 }, discoveries: [] });
  });

  it('renames only the selected member and preserves the others', () => {
    const current = createProgressionProfile();
    const updated = renameSquadMember(current, 'member-2', '  Rowan  ');
    expect(updated.memberNames).toEqual({ ...current.memberNames, 'member-2': 'Rowan' });
    expect(updated.revision).toBe(current.revision + 1);
    expect(current.memberNames['member-2']).toBe('Explorer 2');
    expect(() => renameSquadMember(current, 'mara', 'Rowan')).toThrow('Unknown squad member');
  });
});
