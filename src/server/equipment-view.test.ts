import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from '../game/equipment/profile.js';
import { createProgressionProfile, renameSquadMember } from '../game/progression/profile.js';
import { createAutoCombatSquadSnapshot } from '../game/auto-combat/squad.js';
import { createPreparationView } from './equipment-view.js';
import { createFactionProgress } from '../game/world/access.js';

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

  it('uses saved member points in both preparation and combat while keeping equipment bonuses', () => {
    const equipment = createStarterEquipmentProfile();
    equipment.loadouts['member-1'] = { mainHand: 'starter-short-sword-1' };
    const progression = createProgressionProfile();
    progression.squadLevel = 2;
    progression.attributeAllocations['member-1'] = {
      maxHealth: 2, attack: 3, defense: 0, magic: 0, resistance: 0,
    };
    const prepared = createPreparationView(equipment, progression).members[0]!;
    const combat = createAutoCombatSquadSnapshot(equipment, progression)[0]!;
    expect(prepared.attributePoints).toEqual(progression.attributeAllocations['member-1']);
    expect(prepared.baseStats).toMatchObject({ maxHealth: 58, attack: 12 });
    expect(prepared.maxHealth).toBe(combat.maxHealth);
    expect(prepared.attack).toBe(combat.attack);
    expect(prepared.speed).toBe(combat.speed);
    expect(prepared.criticalChance).toBe(combat.criticalChance);
    expect(createPreparationView(equipment, progression).members[1]?.baseStats.maxHealth).toBe(48);
  });

  it('shows completed building bonuses in both the preview and new combat snapshots', () => {
    const equipment = createStarterEquipmentProfile();
    const progression = createProgressionProfile();
    const settlement = createFactionProgress('argent-vanguard');
    settlement.funding['weaponsmith-1']!.contributedCrowns = 1200;
    const before = createPreparationView(equipment, progression);
    const after = createPreparationView(equipment, progression, settlement);
    expect(after.members.map((member, index) => member.attack - before.members[index]!.attack)).toEqual([1, 1, 1]);
    expect(after.members[0]?.baseStats.attack).toBe(before.members[0]!.baseStats.attack + 1);
    expect(createAutoCombatSquadSnapshot(equipment, progression, settlement)[0]?.attack).toBe(after.members[0]?.attack);
  });
});
