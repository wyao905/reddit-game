import type { PracticeBuffId, PracticeBuffRanks, PracticeUnit } from '../../shared/practice.js';

export interface AllyHitContext {
  at: number;
  damageAttacker: (amount: number, label: string) => void;
}

export interface SquadActionContext {
  at: number;
  actionCount: number;
  damageRandomEnemy: (amount: number, label: string) => void;
  healWeakestAlly: (amount: number, label: string) => void;
}

export interface PracticeBuffModel {
  id: PracticeBuffId;
  applyStats?: (unit: PracticeUnit, rank: number) => void;
  onSelected?: (health: Record<string, number>, rank: number) => void;
  onAllyHit?: (context: AllyHitContext, rank: number) => void;
  onSquadAction?: (context: SquadActionContext, rank: number) => void;
}

const models: Record<PracticeBuffId, PracticeBuffModel> = {
  thorns: {
    id: 'thorns',
    onAllyHit: (context, rank) => context.damageAttacker(rank * 2, 'Thorn Guard'),
  },
  'echo-strike': {
    id: 'echo-strike',
    onSquadAction: (context, rank) => {
      if (context.actionCount % 4 === 0) context.damageRandomEnemy(rank * 4, 'Echo Strike');
    },
  },
  'healing-pulse': {
    id: 'healing-pulse',
    onSquadAction: (context, rank) => {
      if (context.actionCount % 4 === 0) context.healWeakestAlly(rank * 4, 'Healing Pulse');
    },
  },
  fleet: {
    id: 'fleet',
    applyStats: (unit, rank) => { unit.speed += rank * 2; },
  },
  vitality: {
    id: 'vitality',
    applyStats: (unit, rank) => { unit.maxHealth += rank * 8; },
    onSelected: (health) => {
      for (const memberId of Object.keys(health)) {
        if (health[memberId]! > 0) health[memberId]! += 8;
      }
    },
  },
  precision: {
    id: 'precision',
    applyStats: (unit, rank) => { unit.criticalChance += rank * 0.05; },
  },
};

export function activePracticeBuffs(ranks: PracticeBuffRanks): Array<{ model: PracticeBuffModel; rank: number }> {
  return Object.entries(ranks).flatMap(([id, rank]) => {
    const model = models[id as PracticeBuffId];
    return model && rank && rank > 0 ? [{ model, rank }] : [];
  });
}

export function applyPracticeBuffOnSelect(
  id: PracticeBuffId,
  health: Record<string, number>,
  newRank: number
): void {
  models[id].onSelected?.(health, newRank);
}
