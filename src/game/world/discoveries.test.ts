import { describe, expect, it } from 'vitest';
import { rollDiscovery, discoveries } from './discoveries.js';
import type { AutoExpeditionSession } from '../expedition/session.js';

describe('Archive finds', () => {
  it('never grants finds on failure or duplicates an owned collection', () => {
    const expedition = { status: 'failure', seed: 12 } as AutoExpeditionSession;
    expect(rollDiscovery(expedition, [])).toBeUndefined();
    expect(rollDiscovery({ ...expedition, status: 'success' }, discoveries.map((item) => item.id))).toBeUndefined();
  });
});
