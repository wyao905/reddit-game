import { describe, expect, it } from 'vitest';
import {
  createProgressionProfile,
  migrateProgressionProfile,
  chooseFaction,
  renameSquadMember,
} from './profile.js';

describe('progression profile', () => {
  it('starts a new squad at level 1 with no Crowns', () => {
    expect(createProgressionProfile()).toMatchObject({
      schemaVersion: 5,
      memberNames: { 'member-1': 'Explorer 1', 'member-2': 'Explorer 2', 'member-3': 'Explorer 3' },
      squadLevel: 1,
      experienceIntoLevel: 0,
      factionChoice: { status: 'unselected' },
      resources: { crowns: 0 },
    });
  });

  it('migrates supplies and derives the legacy squad level', () => {
    expect(migrateProgressionProfile({
      schemaVersion: 1,
      revision: 3,
      resources: { supplies: 240 },
    }, 4)).toEqual({
      schemaVersion: 5,
      revision: 3,
      squadLevel: 4,
      experienceIntoLevel: 0,
      factionChoice: { status: 'unselected' },
      bossClears: {},
      memberNames: { 'member-1': 'Mara', 'member-2': 'Oren', 'member-3': 'Tavi' },
      resources: { crowns: 240 },
    });
  });

  it('keeps a regular faction choice permanent and preserves progression', () => {
    const initial = { ...createProgressionProfile(), resources: { crowns: 80 } };
    const chosen = chooseFaction(initial, 'ironborne');
    expect(chosen).toMatchObject({
      factionChoice: { status: 'selected', factionId: 'ironborne' },
      resources: { crowns: 80 },
      revision: 1,
    });
    expect(() => chooseFaction(chosen, 'aether-corps')).toThrow('already been chosen');
    expect(chooseFaction(chosen, 'aether-corps', true).resources.crowns).toBe(80);
  });

  it('rejects a damaged selected faction instead of treating it as new', () => {
    const damaged = { ...createProgressionProfile(), factionChoice: { status: 'selected' } };
    expect(() => migrateProgressionProfile(damaged)).toThrow('Faction choice is damaged');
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
