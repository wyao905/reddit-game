import {
  DragDropProvider,
  useDraggable,
  useDroppable,
  type DragEndEvent,
} from '@dnd-kit/react';
import { useMemo, useState } from 'react';
import type {
  EquipmentInventoryItemView,
  EquipmentSlotView,
  PreparationMemberView,
  PreparationView,
} from '../shared/api.js';
import {
  canEquipItem,
  resolveEquipmentInteraction,
  type EquipmentDestination,
  type EquipmentInteraction,
} from './equipment-interactions.js';

interface EquipmentDragData {
  kind: 'equipment';
  instanceId: string;
}

export function PreparationScreen(props: {
  preparation: PreparationView;
  loading: boolean;
  error?: string | undefined;
  onEquip: (
    memberId: string,
    slot: EquipmentSlotView['slot'],
    instanceId: string
  ) => void;
  onUnequip: (
    memberId: string,
    slot: EquipmentSlotView['slot']
  ) => void;
  onStart: () => void;
}) {
  const [selectedItemId, setSelectedItemId] = useState<string>();
  const [mobileMemberId, setMobileMemberId] = useState(
    props.preparation.members[0]?.id
  );
  const inventoryById = useMemo(
    () => new Map(
      props.preparation.inventory.map((item) => [item.instanceId, item])
    ),
    [props.preparation.inventory]
  );
  const selectedItem = selectedItemId
    ? inventoryById.get(selectedItemId)
    : undefined;

  function applyInteraction(interaction: EquipmentInteraction | undefined) {
    if (!interaction || props.loading) return;
    setSelectedItemId(undefined);
    if (interaction.action === 'equip') {
      props.onEquip(
        interaction.memberId,
        interaction.slot,
        interaction.instanceId
      );
    } else {
      props.onUnequip(interaction.memberId, interaction.slot);
    }
  }

  function moveItem(
    item: EquipmentInventoryItemView,
    destination: EquipmentDestination
  ) {
    applyInteraction(resolveEquipmentInteraction(item, destination));
  }

  function handleDragEnd(event: DragEndEvent) {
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
    <DragDropProvider onDragEnd={handleDragEnd}>
      <main className="game-shell preparation-shell">
        <header>
          <div>
            <p className="eyebrow">Expedition preparation</p>
            <h1>Veiled Frontier</h1>
          </div>
          <div className="preparation-header-actions">
            <strong>{props.preparation.supplies} supplies</strong>
            <button disabled={props.loading} onClick={props.onStart} type="button">
              {props.loading ? 'Preparing...' : 'Begin expedition'}
            </button>
          </div>
        </header>
        <p className="preparation-intro">
          Drag equipment into a compatible slot, or select an item and then a
          slot. Equipment changes apply to the next expedition.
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
              loading={props.loading}
              member={member}
              onMove={moveItem}
              onSelect={setSelectedItemId}
              selectedItem={selectedItem}
              selectedItemId={selectedItemId}
            />
          ))}
        </section>
        <InventoryPanel
          inventory={props.preparation.inventory}
          loading={props.loading}
          onMove={moveItem}
          onSelect={setSelectedItemId}
          selectedItem={selectedItem}
          selectedItemId={selectedItemId}
        />
        {props.error && <p className="error">{props.error}</p>}
      </main>
    </DragDropProvider>
  );
}

function MemberLoadout(props: {
  activeOnMobile: boolean;
  member: PreparationMemberView;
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
        <div><dt>Health</dt><dd>{props.member.maxHealth}</dd></div>
        <div><dt>Attack</dt><dd>{props.member.attack}</dd></div>
        <div><dt>Magic</dt><dd>{props.member.magic}</dd></div>
        <div><dt>Defense</dt><dd>{props.member.defense}</dd></div>
        <div><dt>Resistance</dt><dd>{props.member.resistance}</dd></div>
        <div><dt>Speed</dt><dd>{props.member.speed}</dd></div>
        <div><dt>Crit</dt><dd>{Math.round(props.member.criticalChance * 100)}%</dd></div>
        <div><dt>Crit damage</dt><dd>{Math.round(props.member.criticalDamage * 100)}%</dd></div>
        <div><dt>Block</dt><dd>{Math.round(props.member.blockChance * 100)}%</dd></div>
      </dl>
      <div className="loadout-skills">
        <strong>Weapon skills</strong>
        <span>{props.member.skills.length > 0
          ? props.member.skills.map((skill) => skill.name).join(', ')
          : 'None'}</span>
      </div>
    </article>
  );
}

function EquipmentSlot(props: {
  memberId: string;
  slot: EquipmentSlotView;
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
    accept: (source) => {
      const data = source.data as EquipmentDragData;
      const item = props.inventoryById.get(data.instanceId);
      return item ? canEquipItem(item, props.slot.slot) : false;
    },
  });
  const item = props.slot.item?.instanceId
    ? props.inventoryById.get(props.slot.item.instanceId)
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
    ].filter(Boolean).join(' ')}>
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
        ref={ref}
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
    accept: (source) => {
      const data = source.data as EquipmentDragData;
      return Boolean(props.inventory.find(
        (item) => item.instanceId === data.instanceId
      )?.equipped);
    },
  });
  const unequipped = props.inventory.filter((item) => !item.equipped);

  return (
    <section
      className={`inventory-panel ${isDropTarget ? 'drop-target' : ''}`}
      ref={ref}
    >
      <div className="inventory-heading">
        <div><p className="eyebrow">Shared inventory</p><h2>Owned equipment</h2></div>
        {props.selectedItem?.equipped && (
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

function ItemDetails(props: { item: EquipmentInventoryItemView }) {
  return (
    <aside className="item-details" aria-live="polite">
      <strong>{props.item.name}</strong>
      <span>{formatBonuses(props.item.bonuses)}</span>
      <small>
        {props.item.handUsage === 2 ? 'Two-handed. ' : ''}
        Fits {props.item.allowedSlots.map(slotLabel).join(' or ')}.
        {props.item.equipped
          ? ` Equipped by ${props.item.equipped.memberName}.`
          : ''}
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
    const display = name.toLowerCase().includes('chance')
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
