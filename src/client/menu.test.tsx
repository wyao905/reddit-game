import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { WorldView } from '../shared/api.js';
import { AreaSelectionScreen, MainMenu } from './menu.js';

const world: WorldView = {
  factionChoice: { status: 'selected', factionId: 'ironborne' },
  factions: [{ id: 'ironborne', name: 'Ironborne', description: 'Badlands expedition' }],
  areas: [
    {
      id: 'ironborne-frontier', name: 'Frontier', description: 'Badlands',
      levelRange: { minimum: 1, maximum: 5 },
      available: true, playable: true, missing: [],
    },
    {
      id: 'split-ravine', name: 'The Split Ravine', description: 'Deep crevice',
      levelRange: { minimum: 3, maximum: 6 },
      project: { name: 'Forge a Ravine Pathway', percent: 0 },
      available: false, playable: false, missing: ['Faction route project'],
    },
  ],
  canSwitchFaction: false,
};

describe('main menu and area list', () => {
  it('keeps Discoveries out of the menu until the Archive building is implemented', () => {
    const html = renderToStaticMarkup(
      <MainMenu world={world} loading={false}
        onSquad={() => {}} onAreas={() => {}} onWorks={() => {}} onSwitchFaction={() => {}} />
    );
    expect(html).not.toContain('Discoveries');
    expect(html).toContain('Start expedition');
    expect(html).toContain('Faction Works');
    expect(html).not.toContain('Faction details');
  });

  it('shows known area details and one unrevealed mystery card', () => {
    const html = renderToStaticMarkup(
      <AreaSelectionScreen world={world} selectedAreaId="ironborne-frontier"
        loading={false} onSelect={() => {}} onStart={() => {}}
        onPrepare={() => {}} onBack={() => {}} />
    );
    expect(html).toContain('Lv. 1–5');
    expect(html).toContain('Lv. 3–6');
    expect(html).toContain('Forge a Ravine Pathway');
    expect(html).toContain('0%');
    expect(html).toContain('Undiscovered area');
    expect(html).toContain('???');
    expect(html.match(/area-project/g)).toHaveLength(1);
  });
});
