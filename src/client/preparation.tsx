import { pointerIntersection } from '@dnd-kit/collision';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import {
  DragDropProvider,
  DragOverlay,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
} from '@dnd-kit/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  EquipmentInventoryItemView,
  EquipmentLoadoutRequest,
  EquipmentSlotView,
  PreparationMemberView,
  PreparationView,
} from '../shared/api.js';
import {
  canEquipItem,
  changedPreviewStats,
  createDraftLoadouts,
  createLoadoutRequest,
  createMemberPreview,
  draftsEqual,
  findDraftLocation,
  moveDraftItem,
  type DraftLoadouts,
  type EquipmentDestination,
  type MemberEquipmentPreview,
  type PreviewStat,
} from './equipment-interactions.js';

interface EquipmentDragData {
  kind: 'equipment';
  instanceId: string;
}

const equipmentPointerSensor = PointerSensor.configure({
  activationConstraints: [
    new PointerActivationConstraints.Distance({ value: 6 }),
  ],
});

export function PreparationScreen(props: {
  preparation: PreparationView;
  loading: boolean;
  error?: string | undefined;
  onSave: (request: EquipmentLoadoutRequest) => void;
  onStart: () => void;
}) {
  const [selectedItemId, setSelectedItemId] = useState<string>();
  const [draggedItemId, setDraggedItemId] = useState<string>();
  const [mobileMemberId, setMobileMemberId] = useState(
    props.preparation.members[0]?.id
  );
  const savedDraft = useMemo(
    () => createDraftLoadouts(props.preparation),
    [props.preparation]
  );
  const [draft, setDraft] = useState<DraftLoadouts>(savedDraft);
  const [flashingStats, setFlashingStats] = useState<
    Record<string, PreviewStat[]>
  >({});
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inventoryById = useMemo(
    () => new Map(
      props.preparation.inventory.map((item) => [item.instanceId, item])
    ),
    [props.preparation.inventory]
  );
  const memberIds = useMemo(
    () => props.preparation.members.map((member) => member.id),
    [props.preparation.members]
  );
  const selectedItem = selectedItemId
    ? inventoryById.get(selectedItemId)
    : undefined;
  const draggedItem = draggedItemId
    ? inventoryById.get(draggedItemId)
    : undefined;
  const dirty = !draftsEqual(savedDraft, draft, memberIds);

  useEffect(() => {
    setDraft(savedDraft);
    setSelectedItemId(undefined);
    setFlashingStats({});
  }, [savedDraft]);

  useEffect(() => () => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
  }, []);

  function moveItem(
    item: EquipmentInventoryItemView,
    destination: EquipmentDestination
  ) {
    if (props.loading) return;
    const next = moveDraftItem(
      draft,
      item,
      destination,
      props.preparation.inventory
    );
    if (next === draft) return;

    const changed = Object.fromEntries(props.preparation.members.flatMap(
      (member) => {
        const before = createMemberPreview(
          member,
          draft,
          props.preparation.inventory
        ).stats;
        const after = createMemberPreview(
          member,
          next,
          props.preparation.inventory
        ).stats;
        const stats = changedPreviewStats(before, after);
        return stats.length > 0 ? [[member.id, stats]] : [];
      }
    ));
    setDraft(next);
    setSelectedItemId(undefined);
    setFlashingStats(changed);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashingStats({}), 500);
  }

  function handleDragStart(event: DragStartEvent) {
    const source = event.operation.source?.data as EquipmentDragData | undefined;
    setDraggedItemId(source?.kind === 'equipment' ? source.instanceId : undefined);
  }

  function handleDragEnd(event: DragEndEvent) {
    setDraggedItemId(undefined);
    if (event.canceled) return;
    const source = event.operation.source?.data as EquipmentDragData | undefined;
    const destination = event.operation.target?.data as
      | EquipmentDestination
      | undefined;
    if (!source || source.kind !== 'equipment' || !destination) return;
    const item = inventoryById.get(source.instanceId);
    if (item) moveItem(item, destination);
  }

  return (
    <DragDropProvider
      onDragEnd={handleDragEnd}
      onDragStart={handleDragStart}
      sensors={[equipmentPointerSensor]}
    >
      <main className="game-shell preparation-shell">
        <header>
          <div>
            <p className="eyebrow">Expedition preparation</p>
            <h1>Veiled Frontier</h1>
          </div>
          <div className="preparation-header-actions">
            <strong>{props.preparation.supplies} supplies</strong>
            <button
              className="save-loadout-button"
              disabled={props.loading || !dirty}
              onClick={() => props.onSave(createLoadoutRequest(
                props.preparation.revision,
                draft,
                memberIds
              ))}
              type="button"
            >
              {props.loading && dirty ? 'Saving...' : 'Save Loadout'}
            </button>
            <button disabled={props.loading} onClick={props.onStart} type="button">
              {props.loading ? 'Preparing...' : 'Begin expedition'}
            </button>
          </div>
        </header>
        <p className="preparation-intro">
          Drag equipment into a compatible slot, or select an item and then a
          slot. Save the complete loadout when you are satisfied with the draft.
        </p>
        <nav className="member-tabs" aria-label="Squad members">
          {props.preparation.members.map((member) => (
            <button
              aria-pressed={mobileMemberId === member.id}
              className={mobileMemberId === member.id ? 'selected' : ''}
              key={member.id}
              onClick={() => setMobileMemberId(member.id)}
              type="button"
            >
              {member.name}
            </button>
          ))}
        </nav>
        <section className="preparation-grid">
          {props.preparation.members.map((member) => (
            <MemberLoadout
              activeOnMobile={mobileMemberId === member.id}
              inventoryById={inventoryById}
              key={member.id}
              loadout={draft[member.id] ?? {}}
              loading={props.loading}
              member={member}
              onMove={moveItem}
              onSelect={setSelectedItemId}
              preview={createMemberPreview(
                member,
                draft,
                props.preparation.inventory
              )}
              selectedItem={selectedItem}
              selectedItemId={selectedItemId}
              flashingStats={flashingStats[member.id] ?? []}
            />
          ))}
        </section>
        <InventoryPanel
          inventory={props.preparation.inventory}
          loadouts={draft}
          loading={props.loading}
          onMove={moveItem}
          onSelect={setSelectedItemId}
          selectedItem={selectedItem}
          selectedItemId={selectedItemId}
        />
        {props.error && <p className="error">{props.error}</p>}
      </main>
      <DragOverlay dropAnimation={null}>
        {draggedItem ? <EquipmentDragPreview item={draggedItem} /> : null}
      </DragOverlay>
    </DragDropProvider>
  );
}

function MemberLoadout(props: {
  activeOnMobile: boolean;
  member: PreparationMemberView;
  loadout: DraftLoadouts[string];
  preview: MemberEquipmentPreview;
  flashingStats: PreviewStat[];
  inventoryById: Map<string, EquipmentInventoryItemView>;
  selectedItem?: EquipmentInventoryItemView | undefined;
  selectedItemId?: string | undefined;
  loading: boolean;
  onMove: (
    item: EquipmentInventoryItemView,
    destination: EquipmentDestination
  ) => void;
  onSelect: (instanceId: string | undefined) => void;
}) {
  return (
    <article className={`loadout-card ${props.activeOnMobile ? 'mobile-active' : ''}`}>
      <h2>{props.member.name}</h2>
      <div className="equipment-figure" aria-label={`${props.member.name} equipment`}>
        <div className="member-silhouette" aria-hidden="true">
          <span className="silhouette-head" />
          <span className="silhouette-body" />
          <span className="silhouette-legs" />
        </div>
        {props.member.equipment.map((slot) => (
          <EquipmentSlot
            instanceId={props.loadout[slot.slot]}
            inventoryById={props.inventoryById}
            key={slot.slot}
            loading={props.loading}
            memberId={props.member.id}
            onMove={props.onMove}
            onSelect={props.onSelect}
            selectedItem={props.selectedItem}
            selectedItemId={props.selectedItemId}
            slot={slot}
          />
        ))}
      </div>
      <dl className="loadout-stats">
        <StatRow label="Health" stat="maxHealth" value={props.preview.stats.maxHealth} flashing={props.flashingStats} />
        <StatRow label="Attack" stat="attack" value={props.preview.stats.attack} flashing={props.flashingStats} />
        <StatRow label="Magic" stat="magic" value={props.preview.stats.magic} flashing={props.flashingStats} />
        <StatRow label="Defense" stat="defense" value={props.preview.stats.defense} flashing={props.flashingStats} />
        <StatRow label="Resistance" stat="resistance" value={props.preview.stats.resistance} flashing={props.flashingStats} />
        <StatRow label="Speed" stat="speed" value={props.preview.stats.speed} flashing={props.flashingStats} />
        <StatRow label="Crit" stat="criticalChance" value={props.preview.stats.criticalChance} flashing={props.flashingStats} percent />
        <StatRow label="Crit damage" stat="criticalDamage" value={props.preview.stats.criticalDamage} flashing={props.flashingStats} percent />
        <StatRow label="Block" stat="blockChance" value={props.preview.stats.blockChance} flashing={props.flashingStats} percent />
      </dl>
      <div className="loadout-skills">
        <strong>Weapon skills</strong>
        <span>{props.preview.skills.length > 0
          ? props.preview.skills.map((skill) => skill.name).join(', ')
          : 'None'}</span>
      </div>
    </article>
  );
}

function StatRow(props: {
  label: string;
  stat: PreviewStat;
  value: number;
  percent?: boolean;
  flashing: PreviewStat[];
}) {
  return (
    <div className={props.flashing.includes(props.stat) ? 'stat-updated' : ''}>
      <dt>{props.label}</dt>
      <dd>{props.percent ? `${Math.round(props.value * 100)}%` : props.value}</dd>
    </div>
  );
}

function EquipmentSlot(props: {
  memberId: string;
  slot: EquipmentSlotView;
  instanceId?: string | undefined;
  inventoryById: Map<string, EquipmentInventoryItemView>;
  selectedItem?: EquipmentInventoryItemView | undefined;
  selectedItemId?: string | undefined;
  loading: boolean;
  onMove: (
    item: EquipmentInventoryItemView,
    destination: EquipmentDestination
  ) => void;
  onSelect: (instanceId: string | undefined) => void;
}) {
  const destination: EquipmentDestination = {
    kind: 'slot',
    memberId: props.memberId,
    slot: props.slot.slot,
  };
  const compatible = props.selectedItem
    ? canEquipItem(props.selectedItem, props.slot.slot)
    : false;
  const { isDropTarget, ref } = useDroppable({
    id: `slot:${props.memberId}:${props.slot.slot}`,
    data: destination,
    disabled: props.loading,
    collisionDetector: pointerIntersection,
    accept: (source) => {
      const data = source.data as EquipmentDragData;
      const item = props.inventoryById.get(data.instanceId);
      return item ? canEquipItem(item, props.slot.slot) : false;
    },
  });
  const item = props.instanceId
    ? props.inventoryById.get(props.instanceId)
    : undefined;

  function equipSelected() {
    if (props.selectedItem && compatible) {
      props.onMove(props.selectedItem, destination);
    }
  }

  return (
    <div className={[
      'equipment-slot-wrap',
      `slot-${props.slot.slot}`,
      compatible ? 'compatible' : '',
      isDropTarget ? 'drop-target' : '',
    ].filter(Boolean).join(' ')} ref={ref}>
      <span className="equipment-slot-label">{props.slot.label}</span>
      <div
        aria-label={`${props.slot.label}: ${item?.name ?? 'Empty'}`}
        className="equipment-slot"
        onClick={equipSelected}
        onClickCapture={(event) => {
          if (
            props.selectedItem &&
            props.selectedItem.instanceId !== item?.instanceId &&
            compatible
          ) {
            event.stopPropagation();
            equipSelected();
          }
        }}
        onKeyDown={(event) => {
          if (compatible && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            equipSelected();
          }
        }}
        role={compatible ? 'button' : undefined}
        tabIndex={compatible ? 0 : undefined}
      >
        {item ? (
          <EquipmentTile
            item={item}
            loading={props.loading}
            onSelect={props.onSelect}
            selected={props.selectedItemId === item.instanceId}
          />
        ) : (
          <span className="empty-slot" aria-hidden="true">+</span>
        )}
      </div>
    </div>
  );
}

function InventoryPanel(props: {
  inventory: EquipmentInventoryItemView[];
  loadouts: DraftLoadouts;
  selectedItem?: EquipmentInventoryItemView | undefined;
  selectedItemId?: string | undefined;
  loading: boolean;
  onMove: (
    item: EquipmentInventoryItemView,
    destination: EquipmentDestination
  ) => void;
  onSelect: (instanceId: string | undefined) => void;
}) {
  const destination: EquipmentDestination = { kind: 'inventory' };
  const { isDropTarget, ref } = useDroppable({
    id: 'shared-inventory',
    data: destination,
    disabled: props.loading,
    collisionDetector: pointerIntersection,
    accept: (source) => {
      const data = source.data as EquipmentDragData;
      return Boolean(findDraftLocation(props.loadouts, data.instanceId));
    },
  });
  const unequipped = props.inventory.filter(
    (item) => !findDraftLocation(props.loadouts, item.instanceId)
  );
  const selectedLocation = props.selectedItem
    ? findDraftLocation(props.loadouts, props.selectedItem.instanceId)
    : undefined;

  return (
    <section
      className={`inventory-panel ${isDropTarget ? 'drop-target' : ''}`}
      ref={ref}
    >
      <div className="inventory-heading">
        <div><p className="eyebrow">Shared inventory</p><h2>Owned equipment</h2></div>
        {selectedLocation && props.selectedItem && (
          <button
            className="unequip-button"
            disabled={props.loading}
            onClick={() => props.onMove(props.selectedItem!, destination)}
            type="button"
          >
            Unequip selected
          </button>
        )}
      </div>
      <p className="inventory-hint">Drop equipped items here to unequip them.</p>
      <div className="inventory-list">
        {unequipped.length > 0 ? unequipped.map((item) => (
          <EquipmentTile
            item={item}
            key={item.instanceId}
            loading={props.loading}
            onSelect={props.onSelect}
            selected={props.selectedItemId === item.instanceId}
            showName
          />
        )) : <p className="empty-inventory">No unequipped items.</p>}
      </div>
      {props.selectedItem && <ItemDetails item={props.selectedItem} />}
    </section>
  );
}

function EquipmentTile(props: {
  item: EquipmentInventoryItemView;
  loading: boolean;
  selected: boolean;
  showName?: boolean;
  onSelect: (instanceId: string | undefined) => void;
}) {
  const { handleRef, isDragging, ref } = useDraggable({
    id: `equipment:${props.item.instanceId}`,
    data: { kind: 'equipment', instanceId: props.item.instanceId },
    disabled: props.loading,
  });

  return (
    <button
      aria-pressed={props.selected}
      className={[
        'equipment-tile',
        props.selected ? 'selected' : '',
        isDragging ? 'dragging' : '',
        props.showName ? 'with-name' : '',
      ].filter(Boolean).join(' ')}
      disabled={props.loading}
      onClick={(event) => {
        event.stopPropagation();
        props.onSelect(props.selected ? undefined : props.item.instanceId);
      }}
      ref={(element) => {
        ref(element);
        handleRef(element);
      }}
      title={`${props.item.name}: ${formatBonuses(props.item.bonuses)}`}
      type="button"
    >
      <span className="equipment-glyph" aria-hidden="true">
        {equipmentGlyph(props.item)}
      </span>
      {props.showName && <span className="equipment-name">{props.item.name}</span>}
    </button>
  );
}

function EquipmentDragPreview(props: { item: EquipmentInventoryItemView }) {
  return (
    <div className="equipment-tile drag-preview" aria-hidden="true">
      <span className="equipment-glyph">{equipmentGlyph(props.item)}</span>
    </div>
  );
}

function ItemDetails(props: { item: EquipmentInventoryItemView }) {
  return (
    <aside className="item-details" aria-live="polite">
      <strong>{props.item.name}</strong>
      <span>{formatBonuses(props.item.bonuses)}</span>
      <span>
        {props.item.skills.length > 0
          ? `Skills: ${props.item.skills.map((skill) => skill.name).join(', ')}`
          : 'Skills: None'}
      </span>
      <small>
        {props.item.handUsage === 2 ? 'Two-handed. ' : ''}
        Fits {props.item.allowedSlots.map(slotLabel).join(' or ')}.
      </small>
    </aside>
  );
}

function equipmentGlyph(item: EquipmentInventoryItemView): string {
  if (item.allowedSlots.includes('mainHand')) return item.handUsage === 2 ? 'LS' : 'W';
  if (item.allowedSlots.includes('offHand')) return 'S';
  if (item.allowedSlots.includes('head')) return 'H';
  if (item.allowedSlots.includes('chest')) return 'C';
  if (item.allowedSlots.includes('leggings')) return 'L';
  return 'A';
}

function slotLabel(slot: EquipmentSlotView['slot']): string {
  return {
    mainHand: 'Main Hand', offHand: 'Off Hand', head: 'Head',
    chest: 'Chest', leggings: 'Leggings', accessory: 'Accessory',
  }[slot];
}

function formatBonuses(bonuses: Record<string, number>): string {
  const entries = Object.entries(bonuses);
  if (entries.length === 0) return 'No stat bonuses';
  return entries.map(([name, value]) => {
    const normalized = name.toLowerCase();
    const display = normalized.includes('chance') || normalized === 'criticaldamage'
      ? `${Math.round(value * 100)}%`
      : value;
    return `${humanize(name)} +${display}`;
  }).join(' · ');
}

function humanize(value: string): string {
  return value.replace(/([A-Z])/g, ' $1').replace(
    /^./,
    (letter) => letter.toUpperCase()
  );
}
