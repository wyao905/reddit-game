import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GameHeader } from './game-header.js';

const callbacks = { onExit: () => {}, onError: () => {} };

describe('shared game header', () => {
  it('shows settings and exit controls on game screens', () => {
    const html = renderToStaticMarkup(<GameHeader {...callbacks} busy={false} />);
    expect(html).toContain('aria-label="Settings"');
    expect(html).toContain('Open Full View');
    expect(html).toContain('aria-label="Exit game"');
  });
});
