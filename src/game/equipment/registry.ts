import { prototypeSkillRegistry, type SkillRegistry } from '../skills/registry.js';
import { equipmentCatalog } from './catalog.js';
import { vendorEquipmentCatalog } from './shop.js';
import type { EquipmentDefinition, ItemRarity } from './types.js';

export interface EquipmentPoolQuery {
  rarity: ItemRarity;
  minItemLevel: number;
  maxItemLevel: number;
  themeTags: readonly string[];
}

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

  getDropPool(query: EquipmentPoolQuery): EquipmentDefinition[] {
    const themes = new Set(query.themeTags);
    return [...this.definitions.values()].filter((definition) =>
      definition.rarity === query.rarity &&
      definition.itemLevel >= query.minItemLevel &&
      definition.itemLevel <= query.maxItemLevel &&
      definition.themeTags.some((tag) => themes.has(tag))
    );
  }
}

export const prototypeEquipmentRegistry = new EquipmentRegistry(
  [...equipmentCatalog, ...vendorEquipmentCatalog],
  prototypeSkillRegistry
);
