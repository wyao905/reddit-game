import type { CombatantDefinition } from '../combat/types.js';
import type { EquipmentRegistry } from './registry.js';
import type {
  EquipmentDefinition,
  EquipmentLoadout,
  EquipmentSlot,
} from './types.js';

export interface EquippedCombatant extends CombatantDefinition {
  blockChance: number;
  availableSkillIds: string[];
}

export interface EquippedItem {
  slot: EquipmentSlot;
  definition: EquipmentDefinition;
}

export function equipSquad(
  squad: readonly CombatantDefinition[],
  loadouts: Record<string, EquipmentLoadout>,
  registry: EquipmentRegistry
): EquippedCombatant[] {
  return squad.map((member) =>
    equipCombatant(member, loadouts[member.id] ?? {}, registry)
  );
}

export function equipCombatant(
  combatant: CombatantDefinition,
  loadout: EquipmentLoadout,
  registry: EquipmentRegistry
): EquippedCombatant {
  const items = resolveLoadout(loadout, registry);
  const equipped: EquippedCombatant = {
    ...combatant,
    blockChance: 0,
    availableSkillIds: [],
  };

  for (const { definition } of items) {
    equipped.maxHealth += definition.bonuses.maxHealth ?? 0;
    equipped.attack += definition.bonuses.attack ?? 0;
    equipped.defense += definition.bonuses.defense ?? 0;
    equipped.magic += definition.bonuses.magic ?? 0;
    equipped.resistance += definition.bonuses.resistance ?? 0;
    equipped.speed += definition.bonuses.speed ?? 0;
    equipped.blockChance += definition.bonuses.blockChance ?? 0;
    equipped.criticalChance += definition.bonuses.criticalChance ?? 0;
    equipped.criticalDamage += definition.bonuses.criticalDamage ?? 0;
    equipped.availableSkillIds.push(...definition.skillIds);
  }

  return equipped;
}

export function resolveLoadout(
  loadout: EquipmentLoadout,
  registry: EquipmentRegistry
): EquippedItem[] {
  const items = Object.entries(loadout).map(([slot, definitionId]) => {
    const equipmentSlot = slot as EquipmentSlot;
    const definition = registry.get(definitionId);
    if (!definition.allowedSlots.includes(equipmentSlot)) {
      throw new Error(`${definition.name} cannot be equipped in ${slot}.`);
    }
    return { slot: equipmentSlot, definition };
  });

  const mainHand = items.find((item) => item.slot === 'mainHand');
  const secondary = items.find((item) => item.slot === 'secondary');
  if (mainHand?.definition.handUsage === 2 && secondary) {
    throw new Error(
      `${mainHand.definition.name} requires both hands and blocks Secondary.`
    );
  }

  return items;
}
