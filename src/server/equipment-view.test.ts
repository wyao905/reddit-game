import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from '../game/equipment/profile.js';
import { createProgressionProfile } from '../game/progression/profile.js';
import { createPreparationView } from './equipment-view.js';

describe('createPreparationView', () => {
  it('shows owned instances, equipped locations, stats, and skills', () => {
    const progression = createProgressionProfile();
    progression.resources.crowns = 240;
    const view = createPreparationView(
      createStarterEquipmentProfile(),
      progression
    );
    const mara = view.members.find((member) => member.id === 'mara');
    const sword = view.inventory.find(
      (item) => item.instanceId === 'starter-short-sword-1'
    );

    expect(view.revision).toBe(0);
    expect(view.crowns).toBe(240);
    expect(view.squadLevel).toBe(1);
    expect(mara).toMatchObject({ attack: 10, defense: 9 });
    expect(mara?.baseStats).toMatchObject({ attack: 10, defense: 9 });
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
});
