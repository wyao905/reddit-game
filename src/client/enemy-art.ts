const files = import.meta.glob<string>('./assets/auto-combat/enemies/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const enemySpriteUrls: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.split('/').at(-1)!.replace(/\.png$/, ''), url])
);

const eliteIds = new Set(['moss-golem', 'goblin-warleader', 'stone-golem', 'bridge-troll']);
const bossIds = new Set(['goblin-chieftain', 'rootbound-sentinel']);

export function enemySpriteScale(modelId: string): number {
  if (bossIds.has(modelId)) return 2.75;
  if (eliteIds.has(modelId)) return 2.5;
  return 2.25;
}
