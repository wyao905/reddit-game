import type { CombatEncounterContent, CombatEncounterModel } from './combat-encounter-model.js';

export class GoblinChieftainEncounterModel implements CombatEncounterModel {
  readonly id = 'goblin-chieftain-fight';
  readonly pools = ['argent-frontier-boss'];

  supportsLevel(level: number): boolean { return level === 5; }

  create(level: number): CombatEncounterContent {
    if (!this.supportsLevel(level)) throw new Error('Boss encounter level is invalid.');
    return { name: 'Goblin Chieftain', enemies: [{ modelId: 'goblin-chieftain', count: 1 }] };
  }
}
