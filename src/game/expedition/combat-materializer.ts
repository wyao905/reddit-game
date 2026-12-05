import type { CombatEncounterRegistry } from '../combat/encounters/registry.js';
import type { EnemyRegistry } from '../combat/enemies/registry.js';
import type {
  CombatantDefinition,
  EncounterDefinition,
} from '../combat/types.js';
import { createSeededRandom, deriveSeed } from '../random.js';
import type { PlannedCombatEncounter } from './types.js';

export interface MaterializedCombatEncounter extends EncounterDefinition {
  combatModelId: string;
  level: number;
  position: number;
  experienceByEnemyId: Record<string, number>;
}

export function materializeCombatEncounter(
  planned: PlannedCombatEncounter,
  squad: readonly CombatantDefinition[],
  combatRegistry: CombatEncounterRegistry,
  enemyRegistry: EnemyRegistry,
  pool?: string
): MaterializedCombatEncounter {
  assertPlannedCombat(planned);
  const selectionRandom = createSeededRandom(
    deriveSeed(planned.seed, 'combat-model-selection')
  );
  const model = combatRegistry.select(planned.level, selectionRandom, pool);
  const content = model.create(planned.level);
  const experienceByEnemyId: Record<string, number> = {};
  const enemies = content.enemies.flatMap((spawn) => {
    const enemyModel = enemyRegistry.get(spawn.modelId);
    return Array.from({ length: spawn.count }, (_, index) => {
      const enemy = enemyModel.create(`${spawn.modelId}-${index + 1}`, planned.level);
      experienceByEnemyId[enemy.id] = enemyModel.experienceAtLevel(planned.level);
      return enemy;
    });
  });

  return {
    id: `combat-${planned.position}-${model.id}`,
    name: content.name,
    combatModelId: model.id,
    level: planned.level,
    position: planned.position,
    experienceByEnemyId,
    squad: squad.map((member) => ({ ...member })),
    enemies,
  };
}

function assertPlannedCombat(planned: PlannedCombatEncounter): void {
  if (
    !Number.isInteger(planned.level) ||
    planned.level < 1 ||
    !Number.isInteger(planned.seed)
  ) {
    throw new Error('Planned combat must contain a valid level and seed.');
  }
}
