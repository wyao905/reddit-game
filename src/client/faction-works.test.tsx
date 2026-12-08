import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { FactionWorksView } from '../shared/api.js';
import { FactionWorksScreen } from './faction-works.js';

const works: FactionWorksView = {
  factionName: 'Argent Vanguard', crowns: 5000, progressionRevision: 1, equipmentRevision: 1,
  initiatives: [
    { id: 'armourer-1', kind: 'building', name: 'Armourer Lv. 1',
      description: '+1 Defense.', targetCrowns: 1200, contributedCrowns: 1200 },
    { id: 'armourer-2', kind: 'building', name: 'Armourer Lv. 2',
      description: '+1 Defense.', targetCrowns: 1500, contributedCrowns: 100 },
    { id: 'stone-bridge', kind: 'route', name: 'Rebuild the Hollowroot Bridge',
      description: 'Open the route to Hollowroot Pass.', targetCrowns: 2100, contributedCrowns: 0 },
    { id: 'archive', kind: 'building', name: 'Archive',
      description: 'Unlock Discoveries.', targetCrowns: 1200, contributedCrowns: 0 },
  ],
};

describe('settlement cards', () => {
  it('shows approved flavour and a separate entry button while funding the next level below', () => {
    const html = renderToStaticMarkup(<FactionWorksScreen works={works} loading={false}
      onContribute={() => {}} onOpenBuilding={() => {}} onBack={() => {}} />);
    expect(html).toContain('Stone arches span the gorge');
    expect(html).toContain('<span class="shop-flavour">Stone arches span the gorge');
    expect(html).toContain('Armours and shields hang beneath the armourer');
    expect(html).not.toContain('Archive');
    expect(html).not.toContain('Unlock Discoveries');
    expect(html).toContain('<h2>Armourer Lv. 2</h2>');
    expect(html).toContain('100/1500 Crowns');
    expect(html).toMatch(/<\/button><button class="faction-work-enter"[^>]*>Enter building<\/button>/);
    expect(html).not.toContain('<span>+1 Defense.</span>');
  });
});
