import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '../random.js';
import type { AutoCombatBuffId, AutoCombatSquadMember } from '../../shared/auto-combat.js';
import { addAutoCombatBuff, drawAutoCombatOffers } from './buffs.js';
import { autoCombatBuffModels } from './buff-models.js';
import { skillClassifications } from './weapon-classifications.js';

const member: AutoCombatSquadMember = {
  id: 'member-1', name: 'Member', maxHealth: 40, attack: 8, defense: 4,
  magic: 8, resistance: 4, speed: 10, criticalChance: 0.05,
  criticalDamage: 1.5, blockChance: 0,
};
const linked = new Set<AutoCombatBuffId>(['blade-rhythm', 'shield-riposte', 'restoration-echo']);

describe('upgrade offers', () => {
  it('offers three distinct, usable choices and falls back to general buffs without matching skills', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const offers = drawAutoCombatOffers(createSeededRandom(seed), [member]);
      expect(offers).toHaveLength(3);
      expect(new Set(offers).size).toBe(3);
      expect(offers.some((id) => linked.has(id))).toBe(false);
    }
    const healOnly = { ...member, mainSkillId: 'heal' };
    for (let seed = 0; seed < 100; seed += 1) {
      const offers = drawAutoCombatOffers(createSeededRandom(seed), [healOnly]);
      expect(offers.filter((id) => linked.has(id))).toEqual(
        offers.includes('restoration-echo') ? ['restoration-echo'] : []
      );
    }
    const exhausted = drawAutoCombatOffers({ next: () => 0 }, [healOnly]);
    expect(exhausted[0]).toBe('restoration-echo');
    expect(new Set(exhausted).size).toBe(3);
  });

  it('uses roughly 80/20 general/matching draws when all three skill tags are present', () => {
    const squad = [
      { ...member, mainSkillId: 'stab', secondarySkillId: 'taunt' },
      { ...member, id: 'member-2', mainSkillId: 'heal' },
    ];
    let matching = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      matching += drawAutoCombatOffers(createSeededRandom(seed), squad)
        .filter((id) => linked.has(id)).length;
    }
    expect(matching / 3000).toBeGreaterThan(0.17);
    expect(matching / 3000).toBeLessThan(0.23);
  });

  it('raises the rank when a matching buff is picked again', () => {
    expect(addAutoCombatBuff(addAutoCombatBuff({}, 'blade-rhythm'), 'blade-rhythm'))
      .toEqual({ 'blade-rhythm': 2 });
  });

  it('uses equipped weapon classifications and ignores stat-only secondary items', () => {
    const bow = { ...member, mainSkillId: 'volley',
      visualEquipment: { mainHand: 'yew-bow', secondary: 'chicken-bones' } };
    expect(skillClassifications(bow, 'mainHand')).toEqual(['physical', 'ranged', 'projectile']);
    expect(skillClassifications(bow, 'secondary')).toEqual([]);
    const allowed = new Set(['physical', 'ranged', 'projectile']);
    for (let seed = 0; seed < 100; seed += 1) {
      for (const id of drawAutoCombatOffers(createSeededRandom(seed), [bow])) {
        const classification = autoCombatBuffModels[id].requiredClassification;
        if (classification) expect(allowed.has(classification)).toBe(true);
      }
    }
  });
});
