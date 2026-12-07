import { pointerIntersection } from '@dnd-kit/collision';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { DragDropProvider, DragOverlay, PointerSensor, useDraggable, useDroppable,
  type DragEndEvent, type DragStartEvent } from '@dnd-kit/react';
import { useRef, useState } from 'react';
import type { EquipmentInventoryItemView, ShopVisitView } from '../shared/api.js';
import { EquipmentIcon, equipmentTooltipText } from './equipment-icon.js';
import { reorderShopInventory } from './shop-interactions.js';

const sensor = PointerSensor.configure({ activationConstraints: [
  new PointerActivationConstraints.Distance({ value: 6 }),
] });
const names = { armourer: 'Armourer', tailor: 'Tailor', weaponsmith: 'Weaponsmith', spellforge: 'Spellforge' };
const stories = {
  armourer: ['Armor and bucklers for the road ahead.', 'Rivets ring out from the forge before dawn.'],
  tailor: ['Cloth armor for those who face the unknown.', 'Every stitch holds a little hope against the wilds.'],
  weaponsmith: ['Swords ready for the frontier.', 'Steel and wood wait for hands brave enough to carry them.'],
  spellforge: ['Simple tools for frontier magic.', 'Branches, charms, and sparks gather on the workbench.'],
};
type Zone = 'inventory' | 'buyback';
type Selection = { zone: Zone; id: string };
type DropData = { zone: Zone; index: number };

export function ShopScreen(props: {
  shop: ShopVisitView;
  loading: boolean;
  error?: string | undefined;
  onAction: (action: 'buy' | 'sell' | 'buyback' | 'reorder', itemId?: string,
    inventoryOrder?: string[]) => void;
  onFund: (initiativeId: string, crowns: number) => void;
  onBack: () => void;
}) {
  const [selected, setSelected] = useState<Selection>();
  const [dragged, setDragged] = useState<Selection>();
  const draggedRef = useRef(false);
  const [amount, setAmount] = useState('100');
  const nextLevel = props.shop.levels.find((entry) => entry.contributedCrowns < entry.targetCrowns);
  const inventory = props.shop.inventory;
  const buyback = props.shop.buyback.map((entry) => entry.item);
  const draggedItem = dragged && (dragged.zone === 'inventory' ? inventory : buyback)
    .find((item) => item.instanceId === dragged.id);

  function place(source: Selection, target: DropData) {
    if (props.loading) return;
    if (source.zone !== target.zone) {
      props.onAction(source.zone === 'inventory' ? 'sell' : 'buyback', source.id);
    } else if (source.zone === 'inventory') {
      const ids = inventory.map((item) => item.instanceId);
      const reordered = reorderShopInventory(ids, source.id, target.index);
      if (reordered.some((id, index) => id !== ids[index])) {
        props.onAction('reorder', undefined, reordered);
      }
    }
    setSelected(undefined);
  }

  function onDragEnd(event: DragEndEvent) {
    const source = event.operation.source?.data as Selection | undefined;
    const target = event.operation.target?.data as DropData | undefined;
    setDragged(undefined);
    window.setTimeout(() => { draggedRef.current = false; }, 0);
    if (!event.canceled && source && target) place(source, target);
  }

  function tile(item: EquipmentInventoryItemView, zone: Zone, index: number) {
    return <ShopCell key={`${zone}-${index}`} zone={zone} index={index} item={item}
      loading={props.loading} selected={selected?.id === item.instanceId && selected.zone === zone}
      onPick={() => {
        if (draggedRef.current) return;
        if (selected && selected.zone !== zone) place(selected, { zone, index });
        else if (selected && selected.zone === 'inventory' && zone === 'inventory' &&
          selected.id !== item.instanceId) place(selected, { zone, index });
        else setSelected(selected?.id === item.instanceId && selected.zone === zone
          ? undefined : { zone, id: item.instanceId });
      }}
      onPlace={() => selected && place(selected, { zone, index })}
      onQuick={() => { setSelected(undefined);
        props.onAction(zone === 'inventory' ? 'sell' : 'buyback', item.instanceId); }} />;
  }

  return <DragDropProvider sensors={[sensor]} onDragStart={(event: DragStartEvent) => {
    draggedRef.current = true;
    setDragged(event.operation.source?.data as Selection | undefined);
  }} onDragEnd={onDragEnd}>
    <main className="game-shell shop-shell"><header><div><p className="eyebrow">Vanguard Settlement</p>
      <h1>{names[props.shop.shopId]}</h1></div><div className="header-controls">
      <strong>{props.shop.crowns} Crowns</strong><button disabled={props.loading} onClick={props.onBack} type="button">Back</button>
      </div></header>
      <p>{stories[props.shop.shopId][0]}</p><p className="shop-flavour">{stories[props.shop.shopId][1]}</p>
      {props.error && <p className="error" role="alert">{props.error}</p>}
      <div className="shop-top-row">
      <section className="shop-section shop-store"><h2>For sale</h2><div className="shop-stock">
        {props.shop.stock.map(({ item, price }) => <button className="shop-stock-row" key={item.definitionId}
          disabled={props.loading || props.shop.crowns < price} onClick={() => props.onAction('buy', item.definitionId)}
          title={equipmentTooltipText(item)} type="button">
          <span className={`equipment-tile rarity-${item.rarity}`}><EquipmentIcon item={item} /></span>
          <span>{item.name}</span><strong>{price} Crowns</strong></button>)}
      </div></section>
      <section className="shop-section shop-buyback"><div className="inventory-heading"><h2>Buyback</h2>
        <strong>{buyback.length}/30</strong></div>
        <p className="inventory-hint">Sold items stay here during this visit. Buy them back for the exact sale price.</p>
        <div className="shop-grid">{Array.from({ length: 30 }, (_, index) => buyback[index]
          ? tile(buyback[index]!, 'buyback', index)
          : <ShopCell key={`buyback-${index}`} zone="buyback" index={index} loading={props.loading}
            onPlace={() => selected && place(selected, { zone: 'buyback', index })} />)}</div>
        {props.shop.buyback.length > 0 && <p className="shop-buyback-prices">{props.shop.buyback.map(({ item, price }) =>
          `${item.name}: ${price} Crowns`).join(' · ')}</p>}</section>
      </div>
      <section className="shop-section shop-inventory"><div className="inventory-heading"><h2>Inventory</h2>
        <strong>{inventory.length}/60</strong></div>
        <p className="inventory-hint">Drag to reorder or sell. Right-click to sell.</p>
        <div className="shop-grid">{Array.from({ length: 60 }, (_, index) => inventory[index]
          ? tile(inventory[index]!, 'inventory', index)
          : <ShopCell key={`inventory-${index}`} zone="inventory" index={index} loading={props.loading}
            onPlace={() => selected && place(selected, { zone: 'inventory', index })} />)}</div></section>
      {nextLevel && <section className="faction-work-donate"><h2>Upgrade to {nextLevel.name}</h2>
        <p>{nextLevel.description}</p><p>{nextLevel.contributedCrowns}/{nextLevel.targetCrowns} Crowns</p>
        <label htmlFor="shop-funding">Crowns to fund</label><input id="shop-funding" type="number" min="1" step="1"
          value={amount} onChange={(event) => setAmount(event.target.value)} />
        <button type="button" disabled={props.loading || !Number.isSafeInteger(Number(amount)) ||
          Number(amount) <= 0 || props.shop.crowns < Math.min(Number(amount),
            nextLevel.targetCrowns - nextLevel.contributedCrowns)}
          onClick={() => props.onFund(nextLevel.id, Number(amount))}>Fund upgrade</button></section>}
    </main>
    <DragOverlay dropAnimation={null}>{draggedItem && <span className={`equipment-tile rarity-${draggedItem.rarity} drag-preview`}>
      <EquipmentIcon item={draggedItem} /></span>}</DragOverlay>
  </DragDropProvider>;
}

function ShopCell(props: { zone: Zone; index: number; item?: EquipmentInventoryItemView;
  loading: boolean; selected?: boolean; onPick?: () => void; onPlace: () => void; onQuick?: () => void }) {
  const { ref: dropRef, isDropTarget } = useDroppable({ id: `shop-${props.zone}-${props.index}`,
    data: { zone: props.zone, index: props.index } satisfies DropData,
    disabled: props.loading, collisionDetector: pointerIntersection });
  return <div ref={dropRef} className={`inventory-slot ${props.item ? 'occupied' : ''} ${isDropTarget ? 'shop-drop-target' : ''}`}
    onClick={!props.item ? props.onPlace : undefined}>
    {props.item && <ShopItem key={props.item.instanceId} zone={props.zone} item={props.item}
      loading={props.loading} selected={props.selected} onPick={props.onPick} onQuick={props.onQuick} />}
  </div>;
}

function ShopItem(props: { zone: Zone; item: EquipmentInventoryItemView; loading: boolean;
  selected?: boolean | undefined; onPick?: (() => void) | undefined;
  onQuick?: (() => void) | undefined }) {
  const { ref: dragRef, handleRef, isDragging } = useDraggable({
    id: `shop-item-${props.zone}-${props.item.instanceId}`,
    data: { zone: props.zone, id: props.item.instanceId } satisfies Selection,
    disabled: props.loading,
  });
  return <button ref={(element) => { dragRef(element); handleRef(element); }}
      className={`equipment-tile rarity-${props.item.rarity} ${props.selected ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
      disabled={props.loading} onClick={props.onPick} onContextMenu={(event) => { event.preventDefault(); props.onQuick?.(); }}
      title={`${equipmentTooltipText(props.item)}${props.item.salePrice === undefined ? '' : `\nSell: ${props.item.salePrice} Crowns`}`}
      type="button"><EquipmentIcon item={props.item} /></button>;
}
