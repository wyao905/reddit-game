import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from '../game/equipment/profile.js';
import { createProgressionProfile } from '../game/progression/profile.js';
import { createPreparationView } from './equipment-view.js';

describe('createPreparationView', () => {
  it('shows owned instances, equipped locations, stats, and skills', () => {
    const progression = createProgressionProfile();
    progression.resources.supplies = 240;
    const view = createPreparationView(
      createStarterEquipmentProfile(),
      progression
    );
    const mara = view.members.find((member) => member.id === 'mara');
    const sword = view.inventory.find(
      (item) => item.instanceId === 'starter-short-sword'
    );

    expect(view.revision).toBe(0);
    expect(view.supplies).toBe(240);
    expect(mara).toMatchObject({ attack: 12, defense: 11 });
    expect(mara?.baseStats).toMatchObject({ attack: 10, defense: 9 });
    expect(mara?.skills.map((skill) => skill.id)).toEqual(['stab', 'taunt']);
    expect(sword?.skills.map((skill) => skill.id)).toEqual(['stab']);
    expect(sword?.equipped).toEqual({
      memberId: 'mara',
      memberName: 'Mara',
      slot: 'mainHand',
    });
  });
});
