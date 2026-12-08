import type { CombatEncounterContent, CombatEncounterModel } from './combat-encounter-model.js';

class HollowrootEncounterModel implements CombatEncounterModel {
  readonly pools = ['hollowroot-pass'];

  constructor(
    readonly id: string,
    private readonly name: string,
    private readonly enemyId: string,
    private readonly count: number,
    private readonly minimumLevel = 3,
    private readonly maximumLevel = 6,
    readonly weight = 3
  ) {}

  supportsLevel(level: number): boolean { return level >= this.minimumLevel && level <= this.maximumLevel; }

  create(level: number): CombatEncounterContent {
    if (!this.supportsLevel(level)) throw new Error('Hollowroot encounter level is invalid.');
    return { name: this.name, enemies: [{ modelId: this.enemyId, count: this.count }] };
  }
}

export const hollowrootCombatModels: CombatEncounterModel[] = [
  new HollowrootEncounterModel('goblin-trailguards', 'Goblin Trailguards', 'goblin-trailguard', 3),
  new HollowrootEncounterModel('mountain-boars', 'Mountain Boars', 'mountain-boar', 2),
  new HollowrootEncounterModel('goblin-trappers', 'Goblin Trappers', 'goblin-trapper', 3),
  new HollowrootEncounterModel('ridge-hawks', 'Ridge Hawks', 'ridge-hawk', 3),
  new HollowrootEncounterModel('gorge-wisps', 'Gorge Wisps', 'gorge-wisp', 2),
  new HollowrootEncounterModel('stone-golem', 'Stone Golem', 'stone-golem', 1, 5, 6, 1),
  new HollowrootEncounterModel('bridge-troll', 'Bridge Troll', 'bridge-troll', 1, 5, 6, 1),
];
