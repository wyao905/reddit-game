export const attributeIds = ['maxHealth', 'attack', 'defense', 'magic', 'resistance'] as const;
export type AttributeId = typeof attributeIds[number];
export type AttributeAllocation = Record<AttributeId, number>;

export function emptyAttributeAllocation(): AttributeAllocation {
  return { maxHealth: 0, attack: 0, defense: 0, magic: 0, resistance: 0 };
}

export function attributePointsAtLevel(level: number): number {
  return 5 * (level - 1);
}

export function allocatedAttributePoints(points: AttributeAllocation): number {
  return attributeIds.reduce((total, attribute) => total + points[attribute], 0);
}

export function attributeStatBonus(attribute: AttributeId, points: number): number {
  return points * (attribute === 'maxHealth' ? 5 : 1);
}
