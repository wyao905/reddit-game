import type { CombatEncounterContent, CombatEncounterModel } from './combat-encounter-model.js';

export class RootboundSentinelEncounterModel implements CombatEncounterModel {
  readonly id = 'rootbound-sentinel-fight';
  readonly pools = ['hollowroot-pass-boss'];

  supportsLevel(level: number): boolean { return level === 6; }

  create(level: number): CombatEncounterContent {
    if (!this.supportsLevel(level)) throw new Error('Boss encounter level is invalid.');
    return { name: 'Rootbound Sentinel', enemies: [{ modelId: 'rootbound-sentinel', count: 1 }] };
  }
}
