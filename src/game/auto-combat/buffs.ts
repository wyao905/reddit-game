import type { RandomSource } from '../random.js';
import {
  AUTO_COMBAT_BUFF_IDS,
  type AutoCombatBuffId,
  type AutoCombatBuffRanks,
} from '../../shared/auto-combat.js';

export function drawAutoCombatOffers(random: RandomSource): AutoCombatBuffId[] {
  const pool: AutoCombatBuffId[] = [...AUTO_COMBAT_BUFF_IDS];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random.next() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap]!, pool[index]!];
  }
  return pool.slice(0, 3);
}

export function addAutoCombatBuff(
  current: AutoCombatBuffRanks,
  id: AutoCombatBuffId
): AutoCombatBuffRanks {
  return { ...current, [id]: (current[id] ?? 0) + 1 };
}
