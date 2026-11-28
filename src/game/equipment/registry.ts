import { prototypeSkillRegistry, type SkillRegistry } from '../skills/registry.js';
import { prototypeEquipment } from './prototype-equipment.js';
import type { EquipmentDefinition } from './types.js';

export class EquipmentRegistry {
  private readonly definitions: Map<string, EquipmentDefinition>;

  constructor(
    definitions: readonly EquipmentDefinition[],
    skillRegistry: SkillRegistry
  ) {
    this.definitions = new Map(
      definitions.map((definition) => [definition.id, definition])
    );
    if (this.definitions.size !== definitions.length) {
      throw new Error('Equipment definition IDs must be unique.');
    }

    for (const definition of definitions) {
      for (const skillId of definition.skillIds) skillRegistry.get(skillId);
    }
  }

  get(id: string): EquipmentDefinition {
    const definition = this.definitions.get(id);
    if (!definition) throw new Error(`Unknown equipment definition "${id}".`);
    return definition;
  }
}

export const prototypeEquipmentRegistry = new EquipmentRegistry(
  prototypeEquipment,
  prototypeSkillRegistry
);
