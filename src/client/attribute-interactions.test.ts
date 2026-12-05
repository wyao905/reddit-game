import { describe, expect, it } from 'vitest';
import { emptyAttributeAllocation } from '../shared/attributes.js';
import { adjustAttributeDraft, createAttributeRequest, type DraftAttributes } from './attribute-interactions.js';

describe('attribute draft', () => {
  it('spends independently per member and can reassign before one save', () => {
    const initial = {
      'member-1': emptyAttributeAllocation(),
      'member-2': emptyAttributeAllocation(),
      'member-3': emptyAttributeAllocation(),
    };
    let draft: DraftAttributes = initial;
    for (let index = 0; index < 5; index += 1) {
      draft = adjustAttributeDraft(draft, 'member-1', 'attack', 1, 2);
    }
    expect(adjustAttributeDraft(draft, 'member-1', 'magic', 1, 2)).toBe(draft);
    draft = adjustAttributeDraft(draft, 'member-1', 'attack', -1, 2);
    draft = adjustAttributeDraft(draft, 'member-1', 'magic', 1, 2);
    draft = adjustAttributeDraft(draft, 'member-2', 'maxHealth', 1, 2);
    expect(initial['member-1'].attack).toBe(0);
    expect(draft['member-1']).toMatchObject({ attack: 4, magic: 1 });
    expect(draft['member-2']!.maxHealth).toBe(1);
    expect(createAttributeRequest(7, draft, Object.keys(initial))).toMatchObject({
      revision: 7, members: [
        { memberId: 'member-1', points: { attack: 4, magic: 1 } },
        { memberId: 'member-2', points: { maxHealth: 1 } },
        { memberId: 'member-3', points: { attack: 0 } },
      ],
    });
  });
});
