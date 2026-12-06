import { useState } from 'react';
import type { FactionWorksView } from '../shared/api.js';
import { EquipmentIcon, equipmentTooltipText } from './equipment-icon.js';

export function FactionWorksScreen(props: {
  works: FactionWorksView;
  loading: boolean;
  error?: string | undefined;
  message?: string | undefined;
  onContribute: (initiativeId: string, requestedCrowns: number) => void;
  onVisitVault: () => void;
  onTrade: (action: 'buy' | 'sell', itemId: string) => void;
  onRefresh: () => void;
  onBack: () => void;
}) {
  const [selectedId, setSelectedId] = useState(props.works.initiatives[0]?.id);
  const [amount, setAmount] = useState('100');
  const [selectedSaleId, setSelectedSaleId] = useState<string>();
  const selected = props.works.initiatives.find((entry) => entry.id === selectedId);
  const requested = Number(amount);
  const validAmount = Number.isSafeInteger(requested) && requested > 0;
  const complete = selected ? selected.contributedCrowns >= selected.targetCrowns : false;

  return <main className="game-shell faction-works-shell">
    <header>
      <div><p className="eyebrow">{props.works.factionName} · Outpost</p><h1>Vanguard Settlement</h1></div>
      <div className="header-controls">
        <strong>{props.works.crowns} Crowns</strong>
        <button disabled={props.loading} onClick={props.onRefresh} type="button">Refresh</button>
        <button disabled={props.loading} onClick={props.onBack} type="button">Back</button>
      </div>
    </header>
    <p>Fund buildings and routes with Crowns.</p>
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
        <label htmlFor="faction-donation">Crowns to fund</label>
        <input id="faction-donation" min="1" onChange={(event) => setAmount(event.target.value)}
          step="1" type="number" value={amount} />
        <p>Only the Crowns still needed will be deducted.</p>
        <button disabled={props.loading || !validAmount ||
          props.works.crowns < Math.min(requested, selected.targetCrowns - selected.contributedCrowns)}
          type="submit">{props.loading ? 'Building...' : 'Fund'}</button>
      </>}
    </form>}
    {selected && /^(armourer|tailor|weaponsmith|spellforge)-1$/.test(selected.id) && complete && <section>
      <h2>Equipment</h2><div className="settlement-stock">
        {props.works.stock.filter((entry) => `${entry.shop}-1` === selected.id).map(({ item, price }) =>
          <button className={`equipment-tile rarity-${item.rarity}`} disabled={props.loading || props.works.crowns < price}
            key={item.definitionId} onClick={() => props.onTrade('buy', item.definitionId)}
            title={`${equipmentTooltipText(item)}\nBuy: ${price} Crowns`} type="button">
            <EquipmentIcon item={item} /><span className="settlement-price">{price}</span>
          </button>)}
      </div></section>}
    {selected?.id === 'marketplace' && complete && <section>
      <h2>Sell equipment</h2><div className="settlement-stock">
        {props.works.marketInventory.map(({ item, price }) =>
          <button aria-pressed={selectedSaleId === item.instanceId}
            className={`equipment-tile rarity-${item.rarity} ${selectedSaleId === item.instanceId ? 'selected' : ''}`}
            disabled={props.loading} key={item.instanceId}
            onClick={() => setSelectedSaleId(selectedSaleId === item.instanceId ? undefined : item.instanceId)}
            title={`${equipmentTooltipText(item)}\nSell: ${price} Crowns`} type="button">
            <EquipmentIcon item={item} /><span className="settlement-price">{price}</span>
          </button>)}
      </div>{selectedSaleId && <button disabled={props.loading} onClick={() => {
        props.onTrade('sell', selectedSaleId); setSelectedSaleId(undefined);
      }} type="button">Sell selected</button>}</section>}
  </main>;
}
