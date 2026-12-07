import type { CombatEncounterContent, CombatEncounterModel } from './combat-encounter-model.js';

class FrontierEncounterModel implements CombatEncounterModel {
  constructor(
    readonly id: string,
    readonly pools: readonly string[],
    private readonly name: string,
    private readonly enemyId: string,
    private readonly count: number,
    private readonly minimumLevel = 1,
    private readonly maximumLevel = 5,
    readonly weight = 3
  ) {}

  supportsLevel(level: number): boolean {
    return level >= this.minimumLevel && level <= this.maximumLevel;
  }

  create(level: number): CombatEncounterContent {
    if (!this.supportsLevel(level)) throw new Error('Encounter level is invalid.');
    return { name: this.name, enemies: [{ modelId: this.enemyId, count: this.count }] };
  }
}

export const frontierCombatModels: CombatEncounterModel[] = [
  new FrontierEncounterModel('goblin-scouts', ['argent-frontier'], 'Goblin Scouts', 'goblin-scout', 3),
  new FrontierEncounterModel('goblin-slingers', ['argent-frontier'], 'Goblin Slingers', 'goblin-slinger', 3),
  new FrontierEncounterModel('forest-bandits', ['argent-frontier'], 'Forest Bandits', 'forest-bandit', 2),
  new FrontierEncounterModel('thornback-boars', ['argent-frontier'], 'Thornback Boars', 'thornback-boar', 2),
  new FrontierEncounterModel('moss-golem', ['argent-frontier'], 'Moss Golem', 'moss-golem', 1, 4, 5, 1),
  new FrontierEncounterModel('goblin-warleader', ['argent-frontier'], 'Goblin Warleader', 'goblin-warleader', 1, 4, 5, 1),
  new FrontierEncounterModel('badland-hyenas', ['ironborne-frontier'], 'Badland Hyenas', 'badland-hyena', 3),
  new FrontierEncounterModel('gnoll-scouts', ['ironborne-frontier'], 'Gnoll Scouts', 'gnoll-scout', 3),
  new FrontierEncounterModel('snow-wolves', ['aether-frontier'], 'Snow Wolves', 'snow-wolf', 3),
  new FrontierEncounterModel('snow-troll-scouts', ['aether-frontier'], 'Snow Troll Scouts', 'snow-troll-scout', 2),
];
