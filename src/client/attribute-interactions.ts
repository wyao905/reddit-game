import { allocatedAttributePoints, attributeIds, attributePointsAtLevel,
  type AttributeAllocation, type AttributeId } from '../shared/attributes.js';
import type { AttributeAllocationRequest, PreparationView } from '../shared/api.js';

export type DraftAttributes = Record<string, AttributeAllocation>;

export function createAttributeDraft(preparation: PreparationView): DraftAttributes {
  return Object.fromEntries(preparation.members.map((member) =>
    [member.id, { ...member.attributePoints }]));
}

export function adjustAttributeDraft(
  current: DraftAttributes,
  memberId: string,
  attribute: AttributeId,
  delta: -1 | 1,
  squadLevel: number
): DraftAttributes {
  const points = current[memberId];
  if (!points || points[attribute] + delta < 0 ||
    allocatedAttributePoints(points) + delta > attributePointsAtLevel(squadLevel)) return current;
  return { ...current, [memberId]: { ...points, [attribute]: points[attribute] + delta } };
}

export function attributeDraftsEqual(left: DraftAttributes, right: DraftAttributes): boolean {
  return Object.keys(left).length === Object.keys(right).length &&
    Object.keys(left).every((id) => attributeIds.every((attribute) =>
      left[id]?.[attribute] === right[id]?.[attribute]));
}

export function createAttributeRequest(
  revision: number,
  draft: DraftAttributes,
  memberIds: readonly string[]
): AttributeAllocationRequest {
  return { revision, members: memberIds.map((memberId) => ({
    memberId, points: { ...draft[memberId]! },
  })) };
}
