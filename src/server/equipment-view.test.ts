import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from '../game/equipment/profile.js';
import { createProgressionProfile, renameSquadMember } from '../game/progression/profile.js';
import { createAutoCombatSquadSnapshot } from '../game/auto-combat/squad.js';
import { createPreparationView } from './equipment-view.js';

describe('createPreparationView', () => {
  it('shows owned instances, equipped locations, stats, and skills', () => {
    const progression = createProgressionProfile();
    progression.resources.crowns = 240;
    const view = createPreparationView(
      createStarterEquipmentProfile(),
      progression
    );
    const mara = view.members.find((member) => member.id === 'member-1');
    const sword = view.inventory.find(
      (item) => item.instanceId === 'starter-short-sword-1'
    );

    expect(view.revision).toBe(0);
    expect(view.crowns).toBe(240);
    expect(view.squadLevel).toBe(1);
    expect(mara).toMatchObject({ attack: 9, defense: 4 });
    expect(mara?.baseStats).toMatchObject({ attack: 9, defense: 4 });
    expect(view.members.map((member) => member.baseStats)).toEqual([
      mara?.baseStats, mara?.baseStats, mara?.baseStats,
    ]);
    expect(mara?.skills).toEqual([]);
    expect(sword?.skills.map((skill) => skill.id)).toEqual(['stab']);
    expect(sword).toMatchObject({
      definitionId: 'wooden-short-sword',
      rarity: 'common',
      itemLevel: 1,
      themeTags: ['frontier'],
    });
    expect(sword?.equipped).toBeUndefined();
  });

  it('uses editable names in preparation and new combat snapshots', () => {
    const equipment = createStarterEquipmentProfile();
    const progression = renameSquadMember(createProgressionProfile(), 'member-1', 'Rowan');
    equipment.loadouts['member-1'] = { mainHand: 'starter-short-sword-1' };
    const view = createPreparationView(equipment, progression);
    expect(view.progressionRevision).toBe(1);
    expect(view.members[0]).toMatchObject({ id: 'member-1', name: 'Rowan' });
    expect(view.inventory.find((item) => item.instanceId === 'starter-short-sword-1')?.equipped?.memberName).toBe('Rowan');
    expect(createAutoCombatSquadSnapshot(equipment, progression)[0]).toMatchObject({ id: 'member-1', name: 'Rowan' });
  });
});
