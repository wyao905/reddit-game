import type { CombatEncounterContent, CombatEncounterModel } from './combat-encounter-model.js';

class FrontierEncounterModel implements CombatEncounterModel {
  constructor(
    readonly id: string,
    readonly pools: readonly string[],
    private readonly name: string,
    private readonly enemyId: string,
    private readonly count: number
  ) {}

  supportsLevel(level: number): boolean {
    return level >= 4 && level <= 5;
  }

  create(level: number): CombatEncounterContent {
    if (!this.supportsLevel(level)) throw new Error('Encounter level is invalid.');
    return { name: this.name, enemies: [{ modelId: this.enemyId, count: this.count }] };
  }
}

export const frontierCombatModels: CombatEncounterModel[] = [
  new FrontierEncounterModel('goblin-scouts', ['argent-frontier'], 'Goblin Scouts', 'goblin-scout', 3),
  new FrontierEncounterModel('badland-hyenas', ['ironborne-frontier'], 'Badland Hyenas', 'badland-hyena', 3),
  new FrontierEncounterModel('gnoll-scouts', ['ironborne-frontier'], 'Gnoll Scouts', 'gnoll-scout', 3),
  new FrontierEncounterModel('snow-wolves', ['aether-frontier'], 'Snow Wolves', 'snow-wolf', 3),
  new FrontierEncounterModel('snow-troll-scouts', ['aether-frontier'], 'Snow Troll Scouts', 'snow-troll-scout', 2),
];
