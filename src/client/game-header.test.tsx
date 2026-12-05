import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GameHeader } from './game-header.js';

const callbacks = { onExit: () => {}, onError: () => {} };

describe('shared game header', () => {
  it('shows settings on the title screen without an exit button', () => {
    const html = renderToStaticMarkup(<GameHeader {...callbacks} busy={false} isTitle />);
    expect(html).toContain('aria-label="Settings"');
    expect(html).toContain('Open Full View');
    expect(html).not.toContain('aria-label="Exit game"');
  });

  it('shows the exit control on game screens', () => {
    const html = renderToStaticMarkup(<GameHeader {...callbacks} busy={false} isTitle={false} />);
    expect(html).toContain('aria-label="Exit game"');
  });
});
