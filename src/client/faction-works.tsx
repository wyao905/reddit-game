import { useState } from 'react';
import type { FactionWorksView } from '../shared/api.js';

export function FactionWorksScreen(props: {
  works: FactionWorksView;
  loading: boolean;
  error?: string | undefined;
  message?: string | undefined;
  onContribute: (initiativeId: string, requestedCrowns: number) => void;
  onVisitVault: () => void;
  onRefresh: () => void;
  onBack: () => void;
}) {
  const [selectedId, setSelectedId] = useState(props.works.initiatives[0]?.id);
  const [amount, setAmount] = useState('100');
  const selected = props.works.initiatives.find((entry) => entry.id === selectedId);
  const requested = Number(amount);
  const validAmount = Number.isSafeInteger(requested) && requested > 0;
  const complete = selected ? selected.contributedCrowns >= selected.targetCrowns : false;

  return <main className="game-shell faction-works-shell">
    <header>
      <div><p className="eyebrow">{props.works.factionName}</p><h1>Faction Works</h1></div>
      <div className="header-controls">
        <strong>{props.works.crowns} Crowns</strong>
        <button disabled={props.loading} onClick={props.onRefresh} type="button">Refresh</button>
        <button disabled={props.loading} onClick={props.onBack} type="button">Back</button>
      </div>
    </header>
    <p>Choose a faction work to fund with Crowns.</p>
    {props.error && <p className="error" role="alert">{props.error}</p>}
    {props.message && <p className="faction-work-message" role="status">{props.message}</p>}
    <div className="faction-work-list">
      {props.works.initiatives.map((initiative) => {
        const percent = Math.floor(100 * initiative.contributedCrowns / initiative.targetCrowns);
        return <button aria-pressed={selectedId === initiative.id}
          className={`faction-work-card ${selectedId === initiative.id ? 'selected' : ''}`}
          key={initiative.id} onClick={() => setSelectedId(initiative.id)} type="button">
          <span className="eyebrow">{initiative.kind === 'route' ? 'Route project' : 'Building'}</span>
          <strong>{initiative.name}</strong>
          <span>{initiative.description}</span>
          <span>{initiative.contributedCrowns}/{initiative.targetCrowns} Crowns · {percent}%</span>
          <span>Your contribution: {initiative.personalContributedCrowns} Crowns</span>
        </button>;
      })}
    </div>
    {selected && <form className="faction-work-donate" onSubmit={(event) => {
      event.preventDefault();
      if (validAmount && !complete && !props.loading) props.onContribute(selected.id, requested);
    }}>
      <h2>{selected.name}</h2>
      {complete ? <><p>Complete</p>{selected.kind === 'building' && selected.id === 'vault' &&
        <button disabled={props.loading} onClick={props.onVisitVault} type="button">Visit Vault</button>}</> : <>
        <label htmlFor="faction-donation">Crowns to contribute</label>
        <input id="faction-donation" min="1" onChange={(event) => setAmount(event.target.value)}
          step="1" type="number" value={amount} />
        <p>Only the Crowns still needed will be deducted.</p>
        <button disabled={props.loading || !validAmount || props.works.crowns === 0}
          type="submit">{props.loading ? 'Contributing...' : 'Contribute'}</button>
      </>}
    </form>}
  </main>;
}
