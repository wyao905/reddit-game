import type { RandomSource } from '../../random.js';
import type { CombatEncounterModel } from './combat-encounter-model.js';
import { WolfAmbushModel } from './wolf-ambush-model.js';
import { frontierCombatModels } from './frontier-models.js';
import { GoblinChieftainEncounterModel } from './goblin-chieftain-model.js';
import { hollowrootCombatModels } from './hollowroot-models.js';
import { RootboundSentinelEncounterModel } from './rootbound-sentinel-model.js';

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
    if (eligible.length === 0) {
      throw new Error(`No combat encounter models support level ${level}.`);
    }
    const totalWeight = eligible.reduce((total, model) => {
      const weight = model.weight ?? 1;
      if (!Number.isFinite(weight) || weight <= 0) throw new Error(`Invalid encounter weight for ${model.id}.`);
      return total + weight;
    }, 0);
    let roll = random.next() * totalWeight;
    for (const model of eligible) {
      roll -= model.weight ?? 1;
      if (roll < 0) return model;
    }
    throw new Error('Random source returned an invalid encounter roll.');
  }
}

export const prototypeCombatEncounterRegistry = new CombatEncounterRegistry([
  new WolfAmbushModel(),
  ...frontierCombatModels,
  new GoblinChieftainEncounterModel(),
  ...hollowrootCombatModels,
  new RootboundSentinelEncounterModel(),
]);
