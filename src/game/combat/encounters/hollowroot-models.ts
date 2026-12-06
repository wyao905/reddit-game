import type { CombatEncounterContent, CombatEncounterModel } from './combat-encounter-model.js';

class HollowrootEncounterModel implements CombatEncounterModel {
  readonly pools = ['hollowroot-pass'];

  constructor(
    readonly id: string,
    private readonly name: string,
    private readonly enemyId: string,
    private readonly count: number
  ) {}

  supportsLevel(level: number): boolean { return level >= 3 && level <= 6; }

  create(level: number): CombatEncounterContent {
    if (!this.supportsLevel(level)) throw new Error('Hollowroot encounter level is invalid.');
    return { name: this.name, enemies: [{ modelId: this.enemyId, count: this.count }] };
  }
}

export const hollowrootCombatModels: CombatEncounterModel[] = [
  new HollowrootEncounterModel('goblin-trailguards', 'Goblin Trailguards', 'goblin-trailguard', 3),
  new HollowrootEncounterModel('mountain-boars', 'Mountain Boars', 'mountain-boar', 2),
];
