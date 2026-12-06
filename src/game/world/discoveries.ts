import type { AutoExpeditionSession } from '../expedition/session.js';
import { createSeededRandom, deriveSeed } from '../random.js';

export const discoveries = [
  { id: 'wayfinder-shard', name: 'Wayfinder Shard', description: 'A fragment of a compass that points beyond the mapped frontier.' },
  { id: 'whispering-coin', name: 'Whispering Coin', description: 'An old coin that carries a faint voice at dusk.' },
  { id: 'hollowroot-seal', name: 'Hollowroot Seal', description: 'A weathered seal bearing a symbol nobody at the outpost recognizes.' },
] as const;

export function rollDiscovery(expedition: AutoExpeditionSession, owned: readonly string[]): typeof discoveries[number] | undefined {
  if (expedition.status !== 'success') return undefined;
  const random = createSeededRandom(deriveSeed(expedition.seed, 'archive-discovery'));
  if (random.next() >= 0.1) return undefined;
  const eligible = discoveries.filter((item) => !owned.includes(item.id));
  return eligible[Math.floor(random.next() * eligible.length)];
}
