export const squadMemberIds = ['member-1', 'member-2', 'member-3'] as const;
export type SquadMemberId = typeof squadMemberIds[number];

export const legacyMemberNames: Record<SquadMemberId, string> = {
  'member-1': 'Mara',
  'member-2': 'Oren',
  'member-3': 'Tavi',
};

export const starterMemberNames: Record<SquadMemberId, string> = {
  'member-1': 'Explorer 1',
  'member-2': 'Explorer 2',
  'member-3': 'Explorer 3',
};

const legacyIds: Record<string, SquadMemberId> = {
  mara: 'member-1',
  oren: 'member-2',
  tavi: 'member-3',
};

export function migrateSquadMemberId(id: string): string {
  return legacyIds[id] ?? id;
}

export function migrateSquadMemberRecord<T>(record: Record<string, T>): Record<string, T> {
  const migrated: Record<string, T> = {};
  for (const [id, value] of Object.entries(record)) {
    const nextId = migrateSquadMemberId(id);
    if (Object.hasOwn(migrated, nextId)) throw new Error('Duplicate squad member ID in saved data.');
    migrated[nextId] = value;
  }
  return migrated;
}
