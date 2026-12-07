import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { EquipmentIcon, equipmentTooltipText } from './equipment-icon.js';
import { ExperienceProgress } from './experience-progress.js';
import type { EquipmentInventoryItemView, EquipmentRewardResolutionRequest, ExpeditionStageView, ExpeditionView } from '../shared/api.js';
type CompleteStage = Extract<ExpeditionStageView, { kind: 'complete' }>;

export function ExpeditionResults(props: {
  stage: CompleteStage;
  status: ExpeditionView['status'];
  loading: boolean;
  onContinue: () => void;
  onResolve: (request: EquipmentRewardResolutionRequest) => void;
}) {
  const [trashMode, setTrashMode] = useState(false);
  const [sellMode, setSellMode] = useState(false);
  const [trashRewardIds, setTrashRewardIds] = useState<string[]>([]);
  const [trashInventoryIds, setTrashInventoryIds] = useState<string[]>([]);
  const [sellRewardIds, setSellRewardIds] = useState<string[]>([]);
  const [sellInventoryIds, setSellInventoryIds] = useState<string[]>([]);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryOrder, setInventoryOrder] = useState(() =>
    props.stage.inventory.map((item) => item.instanceId)
  );
  const [carriedId, setCarriedId] = useState<string>();
  const [draggedId, setDraggedId] = useState<string>();
  const [cursor, setCursor] = useState<{ x: number; y: number }>();
  const [carryOffset, setCarryOffset] = useState({ x: 24, y: 24 });
  const dragStart = useRef<{ id: string; x: number; y: number } | undefined>(undefined);
  const suppressClick = useRef(false);
  const inventoryRef = useRef<HTMLDivElement>(null);
  const hasEquipment = props.stage.equipmentRewards.length > 0;
  const resolvedCount = props.stage.inventory.length - trashInventoryIds.length - sellInventoryIds.length +
    props.stage.equipmentRewards.length - trashRewardIds.length - sellRewardIds.length;
  const keepAllCount =
    props.stage.inventory.length + props.stage.equipmentRewards.length;
  const inventoryCapacity = 60;
  const vaultSpace = props.stage.vault
    ? props.stage.vault.capacity - props.stage.vault.stored : 0;
  const vaultOverflow = Math.max(0, resolvedCount - inventoryCapacity);

  useEffect(() => {
    if (!trashMode && !sellMode && !carriedId && !draggedId) {
      setCursor(undefined);
      return;
    }
    document.body.classList.add('reward-trash-active');
    const follow = (event: PointerEvent) => {
      setCursor({ x: event.clientX, y: event.clientY });
    };
    window.addEventListener('pointermove', follow);
    return () => {
      document.body.classList.remove('reward-trash-active');
      window.removeEventListener('pointermove', follow);
    };
  }, [trashMode, sellMode, carriedId, draggedId]);

  function dropInventoryItem(id: string): void {
    setInventoryOrder((current) => [...current.filter((entry) => entry !== id), id]);
    setCarriedId(undefined);
  }

  function finishPointerDrag(event: PointerEvent): void {
    const start = dragStart.current;
    dragStart.current = undefined;
    setDraggedId(undefined);
    if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return;
    suppressClick.current = true;
    if (inventoryRef.current?.contains(document.elementFromPoint(event.clientX, event.clientY))) {
      dropInventoryItem(start.id);
    } else {
      setCarriedId(start.id);
    }
    window.setTimeout(() => { suppressClick.current = false; }, 0);
  }

  useEffect(() => {
    window.addEventListener('pointerup', finishPointerDrag);
    return () => window.removeEventListener('pointerup', finishPointerDrag);
  });

  useEffect(() => {
    const follow = (event: PointerEvent) => {
      const start = dragStart.current;
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 6) {
        setDraggedId(start.id);
        setCursor({ x: event.clientX, y: event.clientY });
      }
    };
    window.addEventListener('pointermove', follow);
    return () => window.removeEventListener('pointermove', follow);
  }, []);

  function toggleMarked(
    item: EquipmentInventoryItemView,
    source: 'reward' | 'inventory'
  ): void {
    if (!trashMode && !sellMode) return;
    const update = source === 'reward'
      ? (trashMode ? setTrashRewardIds : setSellRewardIds)
      : (trashMode ? setTrashInventoryIds : setSellInventoryIds);
    if (source === 'reward') (trashMode ? setSellRewardIds : setTrashRewardIds)
      ((current) => current.filter((id) => id !== item.instanceId));
    else (trashMode ? setSellInventoryIds : setTrashInventoryIds)
      ((current) => current.filter((id) => id !== item.instanceId));
    update((current) => current.includes(item.instanceId)
      ? current.filter((instanceId) => instanceId !== item.instanceId)
      : [...current, item.instanceId]
    );
  }

  function resolve(keepAll: boolean): void {
    if (props.stage.equipmentRevision === undefined) return;
    const rewardIds = keepAll ? [] : trashRewardIds;
    const inventoryIds = keepAll ? [] : trashInventoryIds;
    const soldRewards = keepAll ? [] : sellRewardIds;
    const soldInventory = keepAll ? [] : sellInventoryIds;
    if (keepAll) {
      setTrashRewardIds([]);
      setTrashInventoryIds([]);
      setSellRewardIds([]);
      setSellInventoryIds([]);
    }
    props.onResolve({
      equipmentRevision: props.stage.equipmentRevision,
      inventoryOrder: inventoryOrder.filter((id) => !inventoryIds.includes(id) && !soldInventory.includes(id)),
      trashRewardInstanceIds: rewardIds,
      trashInventoryInstanceIds: inventoryIds,
      sellRewardInstanceIds: soldRewards,
      sellInventoryInstanceIds: soldInventory,
    });
  }

  return (
    <section className={`story-card expedition-results result-${props.status}`}>
      <p className="eyebrow">Expedition complete</p>
      <h2>{props.stage.bossVictory ? 'Goblin Chieftain defeated' : props.status === 'success'
        ? 'The squad returned victorious'
        : 'The expedition was forced to retreat'}</h2>
      <p>Rewards earned: {props.stage.crowns} Crowns</p>
      {props.stage.experienceResult && <ExperienceProgress result={props.stage.experienceResult} />}
      {props.stage.rareRewards.length > 0 && (
        <div className="discovery-list" aria-label="Rare discoveries">
          {props.stage.rareRewards.map((name, index) => <div className="discovery-entry" key={`${name}-${index}`}>
            <span className="discovery-tile" title={name}>✦</span><span>{name}</span>
          </div>)}
        </div>
      )}
      {props.status === 'failure' && (
        <p>Rare rewards were lost; 20% of basic Crowns were recovered.</p>
      )}

      {!hasEquipment ? (
        <button disabled={props.loading} onClick={props.onContinue}>
          {props.loading ? 'Closing…' : 'Return to main menu'}
        </button>
      ) : (
        <>
          <div className="reward-heading">
            <p className="eyebrow">Equipment rewards</p>
            <div className="reward-mode-list">
              <button
                aria-label="Trash"
                aria-pressed={trashMode}
                className={`reward-mode-button ${trashMode ? 'active' : ''}`}
                disabled={props.loading}
                onClick={() => {
                  setCarriedId(undefined);
                  setSellMode(false);
                  setTrashMode((active) => !active);
                }}
                title="Mark items to trash"
                type="button"
              >
                <TrashIcon />
              </button>
              {props.stage.marketplaceUnlocked && <button aria-label="Sell" aria-pressed={sellMode}
                className={`reward-mode-button ${sellMode ? 'active' : ''}`} disabled={props.loading}
                onClick={() => { setCarriedId(undefined); setTrashMode(false); setSellMode((active) => !active); }}
                title="Mark equipment to sell" type="button">♛</button>}
            </div>
          </div>
          <div className="reward-items">
            {props.stage.equipmentRewards.map((item) => (
              <ResultEquipmentTile
                item={item}
                key={item.instanceId}
                marked={trashRewardIds.includes(item.instanceId) ? 'trash' : sellRewardIds.includes(item.instanceId) ? 'sell' : undefined}
                onClick={() => toggleMarked(item, 'reward')}
              />
            ))}
          </div>

          <button
            aria-expanded={inventoryOpen}
            className="results-inventory-toggle"
            onClick={() => setInventoryOpen((open) => !open)}
            type="button"
          >
            <span className="inventory-chevron" aria-hidden="true">{inventoryOpen ? '▴' : '▾'}</span>
            {inventoryOpen ? 'Hide Inventory' : 'Show Inventory'}
            <span className="inventory-count">{props.stage.inventory.length}/{inventoryCapacity}</span>
          </button>
          <div className="results-inventory-list" hidden={!inventoryOpen} ref={inventoryRef}
            onClick={(event) => {
              if (carriedId && event.target === event.currentTarget) {
                dropInventoryItem(carriedId);
              }
            }}
          >
            {Array.from({ length: inventoryCapacity }, (_, index) => {
              const item = props.stage.inventory.find((candidate) => candidate.instanceId === inventoryOrder[index]);
              return (
                <div className={`inventory-slot ${item && item.instanceId !== carriedId ? 'occupied' : ''}`}
                  key={item?.instanceId ?? `empty-${index}`}
                  aria-label={item?.instanceId === carriedId ? `Reserved inventory slot ${index + 1}` : undefined}
                  onClick={() => { if (carriedId) dropInventoryItem(carriedId); }}>
                  {item && item.instanceId !== carriedId && (
                    <ResultEquipmentTile
                      item={item}
                          marked={trashInventoryIds.includes(item.instanceId) ? 'trash' : sellInventoryIds.includes(item.instanceId) ? 'sell' : undefined}
                      carried={draggedId === item.instanceId}
                      onPointerDown={(event) => {
                        if (!trashMode && !sellMode && !props.loading) {
                          const bounds = event.currentTarget.getBoundingClientRect();
                          setCarryOffset({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
                          dragStart.current = { id: item.instanceId, x: event.clientX, y: event.clientY };
                        }
                      }}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (suppressClick.current) return;
                        if (trashMode || sellMode) toggleMarked(item, 'inventory');
                        else if (carriedId) dropInventoryItem(carriedId);
                        else {
                          const bounds = event.currentTarget.getBoundingClientRect();
                          setCarryOffset({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
                          setCarriedId(item.instanceId);
                          setCursor({ x: event.clientX, y: event.clientY });
                        }
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <div className="reward-resolution-buttons">
            <button
              disabled={props.loading || Boolean(carriedId) || keepAllCount > inventoryCapacity + vaultSpace}
              onClick={() => resolve(true)}
              type="button"
            >
              Keep All
            </button>
            <button
              disabled={props.loading || Boolean(carriedId) || vaultOverflow > vaultSpace}
              onClick={() => resolve(false)}
              type="button"
            >
              Confirm
            </button>
          </div>
          {vaultOverflow > 0 && vaultOverflow <= vaultSpace &&
            <p>{vaultOverflow} reward item{vaultOverflow === 1 ? '' : 's'} will go to your Vault.</p>}
          {vaultOverflow > vaultSpace && <p className="error">
            {props.stage.vault ? 'Inventory and Vault are full. Trash enough equipment.'
              : 'Trash enough equipment to fit the 60-slot inventory.'}
          </p>}
        </>
      )}
      {(trashMode || sellMode || carriedId || draggedId) && cursor && (
        <span
          aria-hidden="true"
          className={`reward-mode-cursor ${trashMode || sellMode ? '' : 'carried-equipment-cursor'}`}
          style={trashMode || sellMode
            ? { left: cursor.x, top: cursor.y }
            : { left: cursor.x - carryOffset.x, top: cursor.y - carryOffset.y }}
        >
          {trashMode ? <TrashIcon /> : sellMode ? '♛' : (
            <EquipmentIcon item={props.stage.inventory.find((item) => item.instanceId === (carriedId ?? draggedId))!} />
          )}
        </span>
      )}
    </section>
  );
}

function ResultEquipmentTile(props: {
  item: EquipmentInventoryItemView;
  marked: 'trash' | 'sell' | undefined;
  carried?: boolean;
  onPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      aria-label={`${props.item.name}${props.marked ? `, marked for ${props.marked}` : ''}`}
      aria-pressed={Boolean(props.marked)}
      className={[
        'equipment-tile',
        'result-equipment-tile',
        `rarity-${props.item.rarity}`,
        props.marked ? 'marked-for-trash' : '',
        props.carried ? 'dragging' : '',
      ].filter(Boolean).join(' ')}
      onClick={props.onClick}
      onPointerDown={props.onPointerDown}
      title={equipmentTooltipText(props.item)}
      type="button"
    >
      <EquipmentIcon item={props.item} />
      {props.marked && <span className="trash-mark">{props.marked === 'trash' ? <TrashIcon /> : '♛'}</span>}
    </button>
  );
}

function TrashIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M8 3h8l1 2h4v2H3V5h4l1-2Zm-2 6h12l-1 12H7L6 9Zm3 2v7h2v-7H9Zm4 0v7h2v-7h-2Z" />
    </svg>
  );
}
