import type { RandomSource } from '../random.js';
import {
  PRACTICE_BUFF_IDS,
  type PracticeBuffId,
  type PracticeBuffRanks,
} from '../../shared/practice.js';

export function drawPracticeOffers(random: RandomSource): PracticeBuffId[] {
  const pool: PracticeBuffId[] = [...PRACTICE_BUFF_IDS];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random.next() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap]!, pool[index]!];
  }
  return pool.slice(0, 3);
}

export function addPracticeBuff(
  current: PracticeBuffRanks,
  id: PracticeBuffId
): PracticeBuffRanks {
  return { ...current, [id]: (current[id] ?? 0) + 1 };
}
