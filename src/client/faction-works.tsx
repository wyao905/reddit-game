import { useState } from 'react';
import type { FactionWorksView } from '../shared/api.js';

const flavour: Record<string, string> = {
  'stone-bridge': 'Stone arches span the gorge where the old road broke.',
  vault: 'Ironbound doors guard the treasures brought back from the new land.',
  marketplace: 'Caravans return with lively bargains and strange stories.',
  armourer: 'Armours and shields hang beneath the armourer’s lantern.',
  tailor: 'Bright fabrics crowd every shelf and window, filling the shop with colour.',
  weaponsmith: 'The smith’s hammer rings long into the night.',
  spellforge: 'A low magical hum rises from the spellforge as runes glow across its workbenches.',
};

const shopBase = (id: string) => id.replace(/-[1-3]$/, '');

export function FactionWorksScreen(props: {
  works: FactionWorksView;
  loading: boolean;
  error?: string | undefined;
  message?: string | undefined;
  onContribute: (initiativeId: string, requestedCrowns: number) => void;
  onOpenBuilding: (id: string) => void;
  onBack: () => void;
}) {
  const [selectedId, setSelectedId] = useState(props.works.initiatives[0]?.id);
  const [amount, setAmount] = useState('100');
  const visible = props.works.initiatives.filter((entry) => entry.id !== 'archive' &&
    !/^(armourer|tailor|weaponsmith|spellforge)-[2-3]$/.test(entry.id));
  const selectedBase = visible.find((entry) => entry.id === selectedId) ?? visible[0];
  const levels = selectedBase && /-1$/.test(selectedBase.id)
    ? props.works.initiatives.filter((entry) => shopBase(entry.id) === shopBase(selectedBase.id))
    : selectedBase ? [selectedBase] : [];
  const selected = levels.find((entry) => entry.contributedCrowns < entry.targetCrowns) ?? levels.at(-1);
  const requested = Number(amount);
  const validAmount = Number.isSafeInteger(requested) && requested > 0;
  const complete = selected ? selected.contributedCrowns >= selected.targetCrowns : false;

  return <main className="game-shell faction-works-shell">
    <header>
      <div><p className="eyebrow">{props.works.factionName} · Outpost</p><h1>Vanguard Settlement</h1></div>
      <div className="header-controls">
        <strong>{props.works.crowns} Crowns</strong>
        <button disabled={props.loading} onClick={props.onBack} type="button">Back</button>
      </div>
    </header>
    <p>Fund buildings and routes with Crowns.</p>
    {props.error && <p className="error" role="alert">{props.error}</p>}
    {props.message && <p className="faction-work-message" role="status">{props.message}</p>}
    <div className="faction-work-list">
      {visible.map((initiative) => {
        const built = initiative.kind === 'building' && initiative.contributedCrowns >= initiative.targetCrowns;
        return <div className="faction-work-entry" key={initiative.id}>
          <button aria-pressed={selectedBase?.id === initiative.id}
            className={`faction-work-card ${selectedBase?.id === initiative.id ? 'selected' : ''}`}
            onClick={() => setSelectedId(initiative.id)} type="button">
            <strong>{initiative.name.replace(/ Lv\. 1$/, '')}</strong>
            <span className="shop-flavour">{flavour[shopBase(initiative.id)]}</span>
          </button>
          {built && <button className="faction-work-enter" disabled={props.loading}
            onClick={() => props.onOpenBuilding(initiative.id)} type="button">Enter building</button>}
        </div>;
      })}
    </div>
    {selected && <form className="faction-work-donate" onSubmit={(event) => {
      event.preventDefault();
      if (validAmount && !complete && !props.loading) props.onContribute(selected.id, requested);
    }}>
      <h2>{selected.name}</h2>
      {selected.kind === 'route' && <p>{selected.description}</p>}
      <p>{selected.contributedCrowns}/{selected.targetCrowns} Crowns</p>
      {complete ? <p>Complete</p> : <>
        <label htmlFor="faction-donation">Crowns to fund</label>
        <input id="faction-donation" min="1" onChange={(event) => setAmount(event.target.value)}
          step="1" type="number" value={amount} />
        <p>Only the Crowns still needed will be deducted.</p>
        <button disabled={props.loading || !validAmount ||
          props.works.crowns < Math.min(requested, selected.targetCrowns - selected.contributedCrowns)}
          type="submit">{props.loading ? 'Building...' : 'Fund'}</button>
      </>}
    </form>}
  </main>;
}
