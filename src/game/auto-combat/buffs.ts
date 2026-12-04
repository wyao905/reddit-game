import type { RandomSource } from '../random.js';
import { prototypeSkillRegistry } from '../skills/registry.js';
import type { SkillUpgradeTag } from '../skills/skill-model.js';
import { autoCombatBuffModels } from './buff-models.js';
import {
  AUTO_COMBAT_BUFF_IDS,
  type AutoCombatBuffId,
  type AutoCombatBuffRanks,
  type AutoCombatSquadMember,
} from '../../shared/auto-combat.js';

export function drawAutoCombatOffers(
  random: RandomSource,
  squad: readonly AutoCombatSquadMember[]
): AutoCombatBuffId[] {
  const equippedTags = new Set<SkillUpgradeTag>();
  for (const member of squad) {
    for (const id of [member.mainSkillId, member.secondarySkillId]) {
      if (id) for (const tag of prototypeSkillRegistry.get(id).upgradeTags) equippedTags.add(tag);
    }
  }
  const general = AUTO_COMBAT_BUFF_IDS.filter((id) => !autoCombatBuffModels[id].requiredSkillTag);
  const matching = AUTO_COMBAT_BUFF_IDS.filter((id) => {
    const tag = autoCombatBuffModels[id].requiredSkillTag;
    return tag !== undefined && equippedTags.has(tag);
  });
  const offers: AutoCombatBuffId[] = [];
  while (offers.length < 3) {
    const preferMatching = random.next() < 0.2;
    const first = preferMatching ? matching : general;
    const second = preferMatching ? general : matching;
    const available = first.filter((id) => !offers.includes(id));
    const pool = available.length > 0 ? available : second.filter((id) => !offers.includes(id));
    if (pool.length === 0) throw new Error('Not enough eligible upgrades to offer three choices.');
    offers.push(pool[Math.floor(random.next() * pool.length)]!);
  }
  return offers;
}

export function addAutoCombatBuff(
  current: AutoCombatBuffRanks,
  id: AutoCombatBuffId
): AutoCombatBuffRanks {
  return { ...current, [id]: (current[id] ?? 0) + 1 };
}
