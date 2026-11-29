import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from '../game/equipment/profile.js';
import { createPreparationView } from './equipment-view.js';

describe('createPreparationView', () => {
  it('shows owned instances, equipped locations, stats, and skills', () => {
    const view = createPreparationView(createStarterEquipmentProfile());
    const mara = view.members.find((member) => member.id === 'mara');
    const sword = view.inventory.find(
      (item) => item.instanceId === 'starter-short-sword'
    );

    expect(view.revision).toBe(0);
    expect(mara).toMatchObject({ attack: 12, defense: 11 });
    expect(mara?.skills.map((skill) => skill.id)).toEqual(['stab', 'taunt']);
    expect(sword?.equipped).toEqual({
      memberId: 'mara',
      memberName: 'Mara',
      slot: 'mainHand',
    });
  });
});
