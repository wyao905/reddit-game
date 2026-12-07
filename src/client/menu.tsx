import type { WorldView } from '../shared/api.js';

export function MainMenu(props: {
  world: WorldView;
  loading: boolean;
  error?: string | undefined;
  onSquad: () => void;
  onAreas: () => void;
  onWorks: () => void;
  onDiscoveries: () => void;
}) {
  return (
    <main className="game-shell main-menu">
      <p className="eyebrow">Argent Vanguard · Expedition command</p>
      <h1>Veiled Frontier</h1>
      <div aria-hidden="true" className="main-menu-landscape" />
      {props.error && <p className="error" role="alert">{props.error}</p>}
      <nav className="main-menu-actions" aria-label="Main menu">
        <button disabled={props.loading} onClick={props.onSquad} type="button">Set up squad</button>
        <button disabled={props.loading} onClick={props.onAreas} type="button">Start expedition</button>
        <button disabled={props.loading} onClick={props.onWorks} type="button">Vanguard Settlement</button>
        {props.world.archiveUnlocked && <button disabled={props.loading} onClick={props.onDiscoveries}
          type="button">Discoveries</button>}
      </nav>
    </main>
  );
}

export function AreaSelectionScreen(props: {
  world: WorldView;
  selectedAreaId?: string | undefined;
  loading: boolean;
  error?: string | undefined;
  onSelect: (areaId: string) => void;
  onStart: (areaId: string, kind?: 'normal' | 'boss') => void;
  onPrepare: (kind?: 'normal' | 'boss') => void;
  onBack: () => void;
}) {
  return (
    <main className="game-shell area-screen">
      <header>
        <div><p className="eyebrow">Expeditions</p><h1>Choose an area</h1></div>
        <button disabled={props.loading} onClick={props.onBack} type="button">Back</button>
      </header>
      {props.error && <p className="error" role="alert">{props.error}</p>}
      <div className="area-card-list">
        {props.world.areas.map((area) => {
          const selectable = area.available && area.playable;
          const selected = props.selectedAreaId === area.id && selectable;
          return (
            <section className={`area-card ${selectable ? '' : 'locked'} ${selected ? 'selected' : ''}`} key={area.id}>
              <div className="area-card-interior">
                <button
                  aria-pressed={selected}
                  className="area-card-select"
                  disabled={!selectable || props.loading}
                  onClick={() => props.onSelect(area.id)}
                  type="button"
                >
                  <span className="area-card-heading"><strong>{area.name}</strong><span>Lv. {area.levelRange.minimum}–{area.levelRange.maximum}</span></span>
                  <span>{area.description}</span>
                  {area.project && <span className="area-project">{area.project.name} · {area.project.percent}%</span>}
                  {!area.available && <span className="area-lock-reason">Locked: {area.missing.join(' and ')}</span>}
                  {area.available && !area.playable && <span className="area-lock-reason">Coming later</span>}
                  {area.boss && <span className="area-project">{area.name} boss: {area.boss.victories}/{area.boss.requiredVictories} expeditions{area.boss.cleared ? ' · Cleared' : ''}</span>}
                </button>
                {selected && (
                  <div className="area-card-actions">
                    <button disabled={props.loading} onClick={() => props.onStart(area.id)} type="button">Start expedition</button>
                    <button disabled={props.loading} onClick={() => props.onPrepare('normal')} type="button">Prepare squad</button>
                    {area.boss && <button disabled={props.loading || (area.boss.victories < area.boss.requiredVictories && !area.boss.cleared)}
                      onClick={() => props.onStart(area.id, 'boss')} type="button">Challenge boss</button>}
                    {area.boss && (area.boss.victories >= area.boss.requiredVictories || area.boss.cleared) &&
                      <button disabled={props.loading} onClick={() => props.onPrepare('boss')} type="button">Prepare for boss</button>}
                  </div>
                )}
              </div>
            </section>
          );
        })}
        <div aria-label="Undiscovered area" className="area-card undiscovered">???</div>
      </div>
    </main>
  );
}

