export interface EnemySpawn {
  modelId: string;
  count: number;
}

export interface CombatEncounterContent {
  name: string;
  enemies: EnemySpawn[];
}

export interface CombatEncounterModel {
  readonly id: string;
  readonly pools?: readonly string[];
  readonly weight?: number;
  supportsLevel(level: number): boolean;
  create(level: number): CombatEncounterContent;
}
