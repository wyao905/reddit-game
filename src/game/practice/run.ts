import { createSeededRandom, deriveSeed } from '../random.js';
import { addPracticeBuff, drawPracticeOffers } from './buffs.js';
import { applyPracticeBuffOnSelect } from './buff-models.js';
import { resolvePracticeFight } from './engine.js';
import type {
  PracticeBuffId,
  PracticeBuffRanks,
  PracticeLoadout,
  PracticeRun,
} from '../../shared/practice.js';

export function createPracticeRun(loadout: PracticeLoadout[], seed: number, id: string): PracticeRun {
  return finishFight(id, 0, loadout, {}, undefined, seed);
}

export function choosePracticeBuff(
  run: PracticeRun,
  buffId: PracticeBuffId,
  version: number,
  seed: number
): PracticeRun {
  if (run.phase !== 'choose' || run.version !== version) {
    throw new Error('The practice run has already advanced. Refresh and try again.');
  }
  if (!run.offers.includes(buffId)) throw new Error('Choose one of the offered upgrades.');
  const buffs = addPracticeBuff(run.buffs, buffId);
  const health = { ...run.fight.squadHealth };
  applyPracticeBuffOnSelect(buffId, health, buffs[buffId]!);
  return finishFight(run.id, run.version + 1, run.loadout, buffs, health, seed);
}

function finishFight(
  id: string,
  version: number,
  loadout: PracticeLoadout[],
  buffs: PracticeBuffRanks,
  health: Record<string, number> | undefined,
  seed: number
): PracticeRun {
  const fight = resolvePracticeFight(version + 1, loadout, buffs, health, deriveSeed(seed, 'fight'));
  const phase = fight.result === 'victory' && fight.number < 3 ? 'choose' : 'complete';
  return {
    id,
    version,
    phase,
    loadout,
    buffs,
    offers: phase === 'choose' ? drawPracticeOffers(createSeededRandom(deriveSeed(seed, 'offers'))) : [],
    fight,
  };
}
