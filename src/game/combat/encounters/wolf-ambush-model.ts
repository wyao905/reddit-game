import type {
  CombatEncounterContent,
  CombatEncounterModel,
} from './combat-encounter-model.js';

export class WolfAmbushModel implements CombatEncounterModel {
  readonly id = 'wolf-ambush';
  readonly pools = ['prototype', 'argent-frontier'];
  readonly weight = 3;

  supportsLevel(level: number): boolean {
    return level >= 1 && level <= 5;
  }

  create(level: number): CombatEncounterContent {
    if (!this.supportsLevel(level)) {
      throw new Error(`Wolf Ambush does not support level ${level}.`);
    }

    return {
      name: 'Grey Wolf Ambush',
      enemies: [{ modelId: 'grey-wolf', count: 3 }],
    };
  }
}
