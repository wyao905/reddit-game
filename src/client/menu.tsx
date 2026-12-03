import type { WorldView } from '../shared/api.js';

export function MainMenu(props: {
  world: WorldView;
  loading: boolean;
  error?: string | undefined;
  onSquad: () => void;
  onAreas: () => void;
  onPractice: () => void;
  onSwitchFaction: () => void;
}) {
  const factionId = props.world.factionChoice.status === 'selected'
    ? props.world.factionChoice.factionId
    : undefined;
  const faction = factionId
    ? props.world.factions.find((entry) => entry.id === factionId)
    : undefined;
  return (
    <main className="game-shell main-menu">
      <p className="eyebrow">Main menu</p>
      <h1>Veiled Frontier</h1>
      {faction && <p>{faction.name}</p>}
      {props.error && <p className="error" role="alert">{props.error}</p>}
      <nav className="main-menu-actions" aria-label="Main menu">
        <button disabled={props.loading} onClick={props.onSquad} type="button">Set up squad</button>
        <button disabled={props.loading} onClick={props.onAreas} type="button">Start expedition</button>
        <button disabled={props.loading} onClick={props.onPractice} type="button">Practice auto combat</button>
        <button disabled type="button">Faction details · Coming later</button>
        <button disabled type="button">Settings · Coming later</button>
        {props.world.canSwitchFaction && (
          <button disabled={props.loading} onClick={props.onSwitchFaction} type="button">Change faction (dev)</button>
        )}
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
  onStart: (areaId: string) => void;
  onPrepare: () => void;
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
              <button
                aria-pressed={selected}
                disabled={!selectable || props.loading}
                onClick={() => props.onSelect(area.id)}
                type="button"
              >
                <span className="area-card-heading"><strong>{area.name}</strong><span>Lv. {area.levelRange.minimum}–{area.levelRange.maximum}</span></span>
                <span>{area.description}</span>
                {area.project && <span className="area-project">{area.project.name} · {area.project.percent}%</span>}
                {!area.available && <span className="area-lock-reason">Locked: {area.missing.join(' and ')}</span>}
                {area.available && !area.playable && <span className="area-lock-reason">Coming later</span>}
              </button>
              {selected && (
                <div className="area-card-actions">
                  <button disabled={props.loading} onClick={() => props.onStart(area.id)} type="button">Start expedition</button>
                  <button disabled={props.loading} onClick={props.onPrepare} type="button">Prepare squad</button>
                </div>
              )}
            </section>
          );
        })}
        <div aria-label="Undiscovered area" className="area-card undiscovered">???</div>
      </div>
    </main>
  );
}

