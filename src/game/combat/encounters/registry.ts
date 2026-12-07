import type { RandomSource } from '../../random.js';
import type { CombatEncounterModel } from './combat-encounter-model.js';
import { WolfAmbushModel } from './wolf-ambush-model.js';
import { frontierCombatModels } from './frontier-models.js';
import { GoblinChieftainEncounterModel } from './goblin-chieftain-model.js';
import { hollowrootCombatModels } from './hollowroot-models.js';

export class CombatEncounterRegistry {
  constructor(private readonly models: readonly CombatEncounterModel[]) {
    if (new Set(models.map((model) => model.id)).size !== models.length) {
      throw new Error('Combat encounter model IDs must be unique.');
    }
  }

  select(level: number, random: RandomSource, pool?: string): CombatEncounterModel {
    const eligible = this.models.filter((model) =>
      model.supportsLevel(level) && model.pools?.includes(pool ?? 'prototype')
    );
    const selected = eligible[Math.floor(random.next() * eligible.length)];
    if (!selected) {
      throw new Error(`No combat encounter models support level ${level}.`);
    }
    return selected;
  }
}

export const prototypeCombatEncounterRegistry = new CombatEncounterRegistry([
  new WolfAmbushModel(),
  ...frontierCombatModels,
  new GoblinChieftainEncounterModel(),
  ...hollowrootCombatModels,
]);
