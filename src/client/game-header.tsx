import { requestExpandedMode } from '@devvit/web/client';
import { useEffect, useRef } from 'react';

export function GameHeader(props: {
  isTitle: boolean;
  busy: boolean;
  onExit: () => void;
  onError: (message: string) => void;
}) {
  const settings = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !settings.current?.contains(event.target)) {
        settings.current?.removeAttribute('open');
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') settings.current?.removeAttribute('open');
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return <header className="game-header">
    <span className="game-header-name">Veiled Frontier</span>
    <nav aria-label="Game controls" className="game-header-controls">
      <details className="game-settings" ref={settings}>
        <summary aria-label="Settings" title="Settings">
          <svg aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round"
            strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M10 2h4l.6 2.2 1.7.7 2-.9 2.8 2.8-.9 2 .7 1.7L23 11v2l-2.1.5-.7 1.7.9 2-2.8 2.8-2-.9-1.7.7L14 22h-4l-.6-2.2-1.7-.7-2 .9-2.8-2.8.9-2-.7-1.7L1 13v-2l2.1-.5.7-1.7-.9-2L5.7 4l2 .9 1.7-.7z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </summary>
        <div className="game-settings-menu">
          <button onClick={(event) => {
            settings.current?.removeAttribute('open');
            try { requestExpandedMode(event.nativeEvent as PointerEvent, 'game'); }
            catch (failure) {
              props.onError(failure instanceof Error ? failure.message : 'Unable to open full view.');
            }
          }} type="button">Open Full View</button>
        </div>
      </details>
      {!props.isTitle && <button aria-label="Exit game" className="game-header-icon"
        disabled={props.busy} onClick={props.onExit} title="Exit game" type="button">
        <svg aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round"
          strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24">
          <path d="M10 3H4v18h6M10 3l8 2v14l-8 2z" />
          <path d="M12 12h10m-3-3 3 3-3 3" />
        </svg>
      </button>}
    </nav>
  </header>;
}
