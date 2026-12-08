import type { EquipmentInventoryItemView, VaultView } from '../shared/api.js';
import { EquipmentIcon, equipmentTooltipText } from './equipment-icon.js';

export function VaultScreen(props: {
  vault: VaultView;
  loading: boolean;
  error?: string | undefined;
  onWithdraw: (instanceId: string) => void;
  onBack: () => void;
}) {
  return <main className="game-shell vault-shell">
    <header><div><p className="eyebrow">Vanguard Settlement</p><h1>Vault</h1></div>
      <button disabled={props.loading} onClick={props.onBack} type="button">Back</button></header>
    <p>Store equipment away from your squad inventory.</p>
    <p className="shop-flavour">Behind its heavy doors, the Vanguard keeps discoveries safe for another journey.</p>
    {props.error && <p className="error" role="alert">{props.error}</p>}
    {!props.vault.unlocked ? <p>Build the Vault in Vanguard Settlement before storing equipment.</p> : <>
      <p>Select an item in the Vault to withdraw it. Send items here from squad setup.</p>
      <VaultGrid capacity={60} items={props.vault.inventory} loading={props.loading}
        title="Inventory" />
      <VaultGrid capacity={props.vault.capacity} items={props.vault.items}
        loading={props.loading || props.vault.inventory.length >= 60}
        onWithdraw={props.onWithdraw} title="Vault storage" />
    </>}
  </main>;
}

function VaultGrid(props: {
  title: string;
  capacity: number;
  items: EquipmentInventoryItemView[];
  loading: boolean;
  onWithdraw?: (instanceId: string) => void;
}) {
  return <section className="vault-panel">
    <h2>{props.title} <small>{props.items.length}/{props.capacity}</small></h2>
    <div className="vault-grid" aria-label={props.title}>
      {Array.from({ length: props.capacity }, (_, index) => {
        const item = props.items[index];
        return <div className={`inventory-slot ${item ? 'occupied' : ''}`} key={item?.instanceId ?? `empty-${index}`}>
          {item && (props.onWithdraw ? <button aria-label={`Withdraw ${item.name}`}
            className={`equipment-tile rarity-${item.rarity}`} disabled={props.loading}
            onClick={() => props.onWithdraw?.(item.instanceId)}
            title={equipmentTooltipText(item)} type="button"><EquipmentIcon item={item} /></button>
            : <span className={`equipment-tile rarity-${item.rarity}`} title={equipmentTooltipText(item)}>
              <EquipmentIcon item={item} />
            </span>)}
        </div>;
      })}
    </div>
  </section>;
}
