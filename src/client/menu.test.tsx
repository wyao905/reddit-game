import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { WorldView } from '../shared/api.js';
import { AreaSelectionScreen, MainMenu } from './menu.js';

const world: WorldView = {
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
  archiveUnlocked: false,
};

describe('main menu and area list', () => {
  it('keeps Discoveries out of the menu until the Archive building is implemented', () => {
    const html = renderToStaticMarkup(
      <MainMenu world={world} loading={false}
        onSquad={() => {}} onAreas={() => {}} onWorks={() => {}} onDiscoveries={() => {}} />
    );
    expect(html).not.toContain('Discoveries');
    expect(html).toContain('Start expedition');
    expect(html).toContain('Vanguard Settlement');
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
    expect(html).toContain('aria-label="Select Frontier"');
    expect(html).toContain('class="area-card-select"');
    expect(html).toContain('class="area-card-details"');
  });

  it('shows boss progress and shares the normal squad preparation path', () => {
    const bossWorld: WorldView = { ...world, areas: [{ ...world.areas[0]!,
      boss: { requiredVictories: 3, victories: 3, cleared: false } }] };
    const html = renderToStaticMarkup(
      <AreaSelectionScreen world={bossWorld} selectedAreaId="ironborne-frontier"
        loading={false} onSelect={() => {}} onStart={() => {}}
        onPrepare={() => {}} onBack={() => {}} />
    );
    expect(html).toContain('Frontier boss: 3/3 expeditions');
    expect(html).toContain('Challenge boss');
    expect(html).toContain('Prepare squad');
    expect(html).not.toContain('Prepare for boss');
  });

  it('reveals expedition actions only for the selected accessible area', () => {
    const renderAreas = (selectedAreaId?: string) => renderToStaticMarkup(
      <AreaSelectionScreen world={world} selectedAreaId={selectedAreaId}
        loading={false} onSelect={() => {}} onStart={() => {}}
        onPrepare={() => {}} onBack={() => {}} />
    );
    const hidden = renderAreas();
    expect(hidden).toContain('aria-hidden="true" class="area-card-actions"');
    expect(hidden).not.toContain('aria-hidden="false" class="area-card-actions"');

    const selected = renderAreas('ironborne-frontier');
    expect(selected).toContain('aria-hidden="false" class="area-card-actions"');
    expect(selected).toContain('aria-hidden="true" class="area-card-actions"');
    expect(renderAreas('split-ravine')).not.toContain('aria-hidden="false" class="area-card-actions"');
  });
});
