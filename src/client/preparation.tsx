import { pointerIntersection } from '@dnd-kit/collision';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { getWebViewMode } from '@devvit/web/client';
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
import { EquipmentIcon } from './equipment-icon.js';
import { SquadSprite } from './squad-sprite.js';
import type { VisualEquipment } from '../shared/auto-combat.js';
import { allocatedAttributePoints, attributeIds, attributePointsAtLevel,
  type AttributeAllocation, type AttributeId } from '../shared/attributes.js';
import type {
  AttributeAllocationRequest,
  EquipmentInventoryItemView,
  EquipmentLoadoutRequest,
  EquipmentSlotView,
  PreparationMemberView,
  PreparationView,
  VaultStatusView,
} from '../shared/api.js';
import { adjustAttributeDraft, createAttributeDraft,
  createAttributeRequest } from './attribute-interactions.js';
import {
  canEquipItem,
  changedPreviewStats,
  createDraftInventoryOrder,
  createDraftLoadouts,
  createLoadoutRequest,
  createMemberPreview,
  findPrimaryDisplacedItem,
  inventoryOrdersEqual,
  moveDraftItem,
  reconcileVaultDeposit,
  updateDraftInventoryOrder,
  type DraftInventoryOrder,
  type DraftLoadouts,
  type EquipmentDestination,
  type MemberEquipmentPreview,
  type PreviewStat,
} from './equipment-interactions.js';

interface EquipmentDragData {
  kind: 'equipment';
  instanceId: string;
}

interface EquipmentTooltipState {
  itemId: string;
  x: number;
  y: number;
  placement: 'above' | 'below';
}

interface EquipmentCarryPointer {
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
}

type SelectEquipment = (
  instanceId: string | undefined,
  pointer?: EquipmentCarryPointer
) => void;

const inventoryCapacity = 60;
const equipmentSlotOrder: EquipmentSlotView['slot'][] = [
  'head', 'chest', 'leggings', 'mainHand', 'secondary', 'accessory',
];
const attributeLabels: Record<AttributeId, string> = {
  maxHealth: 'Health', attack: 'Attack', defense: 'Defense',
  magic: 'Magic', resistance: 'Resistance',
};

const equipmentPointerSensor = PointerSensor.configure({
  activationConstraints: [
    new PointerActivationConstraints.Distance({ value: 6 }),
  ],
});

export function PreparationScreen(props: {
  preparation: PreparationView;
  areaName?: string | undefined;
  loading: boolean;
  error?: string | undefined;
  onSave: (request: EquipmentLoadoutRequest) => void;
  onSaveAttributes: (request: AttributeAllocationRequest) => void;
  vaultStatus: VaultStatusView;
  onSendToVault: (instanceIds: string[]) => void;
  onRename: (memberId: string, name: string, revision: number) => void;
  onBack: () => void;
}) {
  const [selectedItemId, setSelectedItemId] = useState<string>();
  const [draggedItemId, setDraggedItemId] = useState<string>();
  const [carryPointer, setCarryPointer] = useState<EquipmentCarryPointer>({
    x: 0,
    y: 0,
    offsetX: 0,
    offsetY: 0,
  });
  const [carryVisible, setCarryVisible] = useState(false);
  const [tooltip, setTooltip] = useState<EquipmentTooltipState>();
  const [interactionError, setInteractionError] = useState<string>();
  const [vaultMode, setVaultMode] = useState(false);
  const [markedVaultIds, setMarkedVaultIds] = useState<string[]>([]);
  const pendingVaultDeposit = useRef<string[] | undefined>(undefined);
  const [selectedMemberId, setSelectedMemberId] = useState(
    props.preparation.members[0]?.id
  );
  const savedDraft = useMemo(
    () => createDraftLoadouts(props.preparation),
    [props.preparation.revision]
  );
  const savedInventoryOrder = useMemo(
    () => createDraftInventoryOrder(props.preparation),
    [props.preparation.revision]
  );
  const savedAttributeKey = JSON.stringify(props.preparation.members.map((member) =>
    [member.id, member.attributePoints]));
  const savedAttributes = useMemo(
    () => createAttributeDraft(props.preparation),
    [savedAttributeKey]
  );
  const [attributeDraft, setAttributeDraft] = useState(savedAttributes);
  const [draft, setDraft] = useState<DraftLoadouts>(savedDraft);
  const [inventoryOrder, setInventoryOrder] = useState<DraftInventoryOrder>(
    savedInventoryOrder
  );
  const [flashingStats, setFlashingStats] = useState<
    Record<string, PreviewStat[]>
  >({});
  const [expandedView, setExpandedView] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const draggedRef = useRef(false);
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
  const carrying = Boolean(selectedItem && carryVisible && !draggedItem);

  useEffect(() => {
    const syncViewMode = () => {
      try { setExpandedView(getWebViewMode() === 'expanded'); }
      catch { setExpandedView(false); }
    };
    syncViewMode();
    window.addEventListener('focus', syncViewMode);
    window.addEventListener('resize', syncViewMode);
    return () => {
      window.removeEventListener('focus', syncViewMode);
      window.removeEventListener('resize', syncViewMode);
    };
  }, []);

  useEffect(() => {
    const deposited = pendingVaultDeposit.current;
    pendingVaultDeposit.current = undefined;
    if (deposited) {
      const reconciled = reconcileVaultDeposit(draft, inventoryOrder, deposited);
      setDraft(reconciled.draft);
      setInventoryOrder(reconciled.inventoryOrder);
    } else {
      setDraft(savedDraft);
      setInventoryOrder(savedInventoryOrder);
    }
    setMarkedVaultIds([]);
    setVaultMode(false);
    setSelectedItemId(undefined);
    setCarryVisible(false);
    setTooltip(undefined);
    setInteractionError(undefined);
    setFlashingStats({});
  }, [savedDraft, savedInventoryOrder]);

  useEffect(() => {
    if (props.error) pendingVaultDeposit.current = undefined;
  }, [props.error]);

  useEffect(() => setAttributeDraft(savedAttributes), [savedAttributes]);

  useEffect(() => {
    function followPointer(event: PointerEvent) {
      setCarryPointer((current) => ({
        ...current,
        x: event.clientX,
        y: event.clientY,
      }));
    }
    window.addEventListener('pointermove', followPointer);
    return () => window.removeEventListener('pointermove', followPointer);
  }, []);

  useEffect(() => {
    if (!carrying) return;
    document.body.classList.add('equipment-carry-active');
    return () => document.body.classList.remove('equipment-carry-active');
  }, [carrying]);

  useEffect(() => () => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
  }, []);

  function moveItem(
    item: EquipmentInventoryItemView,
    destination: EquipmentDestination,
    carryDisplaced = false
  ) {
    if (props.loading) return;
    const next = moveDraftItem(
      draft,
      item,
      destination,
      props.preparation.inventory
    );
    const displacedItemId = carryDisplaced
      ? findPrimaryDisplacedItem(
          draft,
          item,
          destination,
          props.preparation.inventory
        )
      : undefined;
    const nextInventoryOrder = updateDraftInventoryOrder(
      inventoryOrder,
      draft,
      next,
      item.instanceId,
      destination,
      displacedItemId
    );
    if (
      next === draft &&
      inventoryOrdersEqual(inventoryOrder, nextInventoryOrder)
    ) return;
    if (nextInventoryOrder.length > inventoryCapacity) {
      setInteractionError('Inventory is full. Free a slot before unequipping another item.');
      return;
    }

    const changed = Object.fromEntries(props.preparation.members.flatMap(
      (member) => {
        const before = createMemberPreview(
          member,
          draft,
          props.preparation.inventory,
          attributeDraft[member.id]
        ).stats;
        const after = createMemberPreview(
          member,
          next,
          props.preparation.inventory,
          attributeDraft[member.id]
        ).stats;
        const stats = changedPreviewStats(before, after);
        return stats.length > 0 ? [[member.id, stats]] : [];
      }
    ));
    setDraft(next);
    setMarkedVaultIds((current) => current.filter((id) => id !== item.instanceId));
    setInventoryOrder(nextInventoryOrder);
    setInteractionError(undefined);
    setSelectedItemId(displacedItemId);
    setCarryVisible(Boolean(displacedItemId));
    setTooltip(undefined);
    setFlashingStats(changed);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashingStats({}), 500);
  }

  function adjustAttribute(memberId: string, attribute: AttributeId, delta: -1 | 1): void {
    if (props.loading) return;
    const next = adjustAttributeDraft(attributeDraft, memberId, attribute, delta,
      props.preparation.squadLevel);
    if (next === attributeDraft) return;
    const member = props.preparation.members.find((entry) => entry.id === memberId)!;
    const before = createMemberPreview(member, draft, props.preparation.inventory,
      attributeDraft[memberId]).stats;
    const after = createMemberPreview(member, draft, props.preparation.inventory,
      next[memberId]).stats;
    setAttributeDraft(next);
    setFlashingStats({ [memberId]: changedPreviewStats(before, after) });
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashingStats({}), 500);
  }

  function handleDragStart(event: DragStartEvent) {
    const source = event.operation.source?.data as EquipmentDragData | undefined;
    const activator = event.operation.activatorEvent;
    const element = event.operation.source?.element;
    if (activator instanceof PointerEvent && element) {
      const bounds = element.getBoundingClientRect();
      setCarryPointer({
        x: activator.clientX,
        y: activator.clientY,
        offsetX: activator.clientX - bounds.left,
        offsetY: activator.clientY - bounds.top,
      });
    }
    draggedRef.current = true;
    setSelectedItemId(undefined);
    setCarryVisible(false);
    setTooltip(undefined);
    setDraggedItemId(source?.kind === 'equipment' ? source.instanceId : undefined);
  }

  function handleDragEnd(event: DragEndEvent) {
    setDraggedItemId(undefined);
    window.setTimeout(() => { draggedRef.current = false; }, 0);
    if (event.canceled) return;
    const source = event.operation.source?.data as EquipmentDragData | undefined;
    const destination = event.operation.target?.data as
      | EquipmentDestination
      | undefined;
    if (!source || source.kind !== 'equipment') return;
    const item = inventoryById.get(source.instanceId);
    if (!item) return;
    if (!destination) {
      setSelectedItemId(item.instanceId);
      setCarryVisible(true);
      return;
    }
    moveItem(item, destination);
  }

  function selectItem(
    instanceId: string | undefined,
    pointer?: EquipmentCarryPointer
  ) {
    if (draggedRef.current) return;
    setSelectedItemId(instanceId);
    setCarryVisible(Boolean(instanceId && pointer));
    setTooltip(undefined);
    if (pointer) setCarryPointer(pointer);
  }

  function returnSelectedToInventory() {
    if (!selectedItem) return;
    moveItem(selectedItem, { kind: 'inventory' });
    setSelectedItemId(undefined);
    setCarryVisible(false);
  }

  function sendMarkedToVault() {
    if (props.loading || !props.vaultStatus.unlocked || !markedVaultIds.length) return;
    if (props.vaultStatus.stored + markedVaultIds.length > props.vaultStatus.capacity) {
      setInteractionError('Vault is full. Unmark enough equipment.');
      return;
    }
    pendingVaultDeposit.current = markedVaultIds;
    setInteractionError(undefined);
    props.onSendToVault(markedVaultIds);
  }

  function showTooltip(itemId: string, element: HTMLElement) {
    const bounds = element.getBoundingClientRect();
    const x = Math.max(130, Math.min(window.innerWidth - 130, bounds.left + bounds.width / 2));
    const placement = bounds.top > 190 ? 'above' : 'below';
    setTooltip({
      itemId,
      x,
      y: placement === 'above' ? bounds.top - 8 : bounds.bottom + 8,
      placement,
    });
  }

  return (
    <DragDropProvider
      onDragEnd={handleDragEnd}
      onDragStart={handleDragStart}
      sensors={[equipmentPointerSensor]}
    >
      <main className={`game-shell preparation-shell ${expandedView ? 'expanded-view' : ''}`}>
        <header>
          <div>
            <p className="eyebrow">Squad setup</p>
            <h1>{props.areaName ? `Prepare for ${props.areaName}` : 'Your squad'}</h1>
          </div>
          <div className="preparation-header-actions">
            <strong>
              {props.preparation.crowns} Crowns · Squad Lv. {props.preparation.squadLevel}
              {' · '}{props.preparation.experienceToNextLevel === null
                ? 'Max level'
                : `${props.preparation.experienceIntoLevel}/${props.preparation.experienceToNextLevel} XP`}
            </strong>
            <button
              className="save-loadout-button"
              disabled={props.loading}
              onClick={() => props.onSave(createLoadoutRequest(
                props.preparation.revision,
                draft,
                inventoryOrder,
                memberIds
              ))}
              type="button"
            >
              {props.loading ? 'Saving...' : 'Save Loadout'}
            </button>
            <button
              className="save-loadout-button"
              disabled={props.loading}
              onClick={() => props.onSaveAttributes(createAttributeRequest(
                props.preparation.progressionRevision, attributeDraft, memberIds
              ))}
              type="button"
            >
              {props.loading ? 'Saving...' : 'Save Attributes'}
            </button>
            <button disabled={props.loading} onClick={props.onBack} type="button">Back</button>
          </div>
        </header>
        <p className="preparation-intro">
          Drag equipment into a compatible slot, or select an item and then a
          slot. Allocate points for each member. Save loadout and attributes when ready.
        </p>
        <nav className="member-tabs" aria-label="Squad members">
          {props.preparation.members.map((member) => (
            <button
              aria-pressed={selectedMemberId === member.id}
              className={selectedMemberId === member.id ? 'selected' : ''}
              key={member.id}
              onClick={() => setSelectedMemberId(member.id)}
              type="button"
            >
              {member.name}
            </button>
          ))}
        </nav>
        <section className="preparation-grid">
          {props.preparation.members.map((member) => (
            <MemberLoadout
              activeTab={selectedMemberId === member.id}
              inventoryById={inventoryById}
              key={member.id}
              loadout={draft[member.id] ?? {}}
              loading={props.loading}
              member={member}
              squadLevel={props.preparation.squadLevel}
              onMove={moveItem}
              onRename={(name) => props.onRename(member.id, name, props.preparation.progressionRevision)}
              onDismissTooltip={() => setTooltip(undefined)}
              onInspect={showTooltip}
              onSelect={selectItem}
              preview={createMemberPreview(
                member,
                draft,
                props.preparation.inventory,
                attributeDraft[member.id]
              )}
              attributePoints={attributeDraft[member.id] ?? member.attributePoints}
              attributePointsAvailable={attributePointsAtLevel(props.preparation.squadLevel) -
                allocatedAttributePoints(attributeDraft[member.id] ?? member.attributePoints)}
              onAdjustAttribute={(attribute, delta) => adjustAttribute(member.id, attribute, delta)}
              selectedItem={selectedItem}
              selectedItemId={selectedItemId}
              flashingStats={flashingStats[member.id] ?? []}
              vaultMode={vaultMode}
              markedVaultIds={markedVaultIds}
              onToggleVaultMark={(id) => setMarkedVaultIds((current) => current.includes(id)
                ? current.filter((entry) => entry !== id) : [...current, id])}
            />
          ))}
        </section>
        <InventoryPanel
          inventory={props.preparation.inventory}
          inventoryOrder={inventoryOrder}
          loadouts={draft}
          loading={props.loading}
          onMove={moveItem}
          onDismissTooltip={() => setTooltip(undefined)}
          onInspect={showTooltip}
          onReturnSelected={returnSelectedToInventory}
          onSelect={selectItem}
          selectedItem={selectedItem}
          selectedItemId={selectedItemId}
          vaultUnlocked={props.vaultStatus.unlocked}
          vaultStored={props.vaultStatus.stored}
          vaultCapacity={props.vaultStatus.capacity}
          vaultMode={vaultMode}
          markedVaultIds={markedVaultIds}
          onToggleVaultMode={() => {
            setSelectedItemId(undefined);
            setCarryVisible(false);
            setVaultMode((current) => !current);
          }}
          onToggleVaultMark={(id) => setMarkedVaultIds((current) => current.includes(id)
            ? current.filter((entry) => entry !== id) : [...current, id])}
          onSendToVault={sendMarkedToVault}
        />
        {(props.error || interactionError) && (
          <p className="error">{props.error ?? interactionError}</p>
        )}
      </main>
      <DragOverlay dropAnimation={null}>
        {draggedItem ? <EquipmentDragPreview item={draggedItem} /> : null}
      </DragOverlay>
      {carrying && selectedItem && (
        <div
          className={`equipment-tile rarity-${selectedItem.rarity} carried-equipment`}
          style={{
            left: carryPointer.x - carryPointer.offsetX,
            top: carryPointer.y - carryPointer.offsetY,
          }}
        >
          <EquipmentIcon item={selectedItem} />
        </div>
      )}
      {tooltip && inventoryById.get(tooltip.itemId) && (
        <ItemTooltip
          item={inventoryById.get(tooltip.itemId)!}
          placement={tooltip.placement}
          x={tooltip.x}
          y={tooltip.y}
        />
      )}
    </DragDropProvider>
  );
}

function MemberLoadout(props: {
  activeTab: boolean;
  member: PreparationMemberView;
  squadLevel: number;
  loadout: DraftLoadouts[string];
  preview: MemberEquipmentPreview;
  attributePoints: AttributeAllocation;
  attributePointsAvailable: number;
  onAdjustAttribute: (attribute: AttributeId, delta: -1 | 1) => void;
  flashingStats: PreviewStat[];
  inventoryById: Map<string, EquipmentInventoryItemView>;
  selectedItem?: EquipmentInventoryItemView | undefined;
  selectedItemId?: string | undefined;
  loading: boolean;
  onMove: (
    item: EquipmentInventoryItemView,
    destination: EquipmentDestination,
    carryDisplaced?: boolean
  ) => void;
  onSelect: SelectEquipment;
  onInspect: (itemId: string, element: HTMLElement) => void;
  onDismissTooltip: () => void;
  onRename: (name: string) => void;
  vaultMode: boolean;
  markedVaultIds: string[];
  onToggleVaultMark: (instanceId: string) => void;
}) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(props.member.name);
  const visualEquipment = Object.fromEntries(Object.entries(props.loadout).flatMap(([slot, instanceId]) => {
    const id = instanceId ? props.inventoryById.get(instanceId)?.definitionId : undefined;
    return id ? [[slot, id]] : [];
  })) as VisualEquipment;
  const orderedSlots = [...props.member.equipment].sort((left, right) =>
    equipmentSlotOrder.indexOf(left.slot) - equipmentSlotOrder.indexOf(right.slot));
  useEffect(() => { if (!editingName) setDraftName(props.member.name); }, [props.member.name, editingName]);
  return (
    <article className={`loadout-card ${props.activeTab ? 'tab-active' : ''}`}>
      <div className="member-name-control">
        {editingName ? <form onSubmit={(event) => {
          event.preventDefault();
          if (!draftName.trim() || draftName.trim().length > 24) return;
          props.onRename(draftName.trim());
          setEditingName(false);
        }}>
          <input aria-label={`Name for ${props.member.name}`} autoFocus maxLength={24}
            onChange={(event) => setDraftName(event.target.value)} value={draftName} />
          <button disabled={props.loading || !draftName.trim()} type="submit">Save</button>
          <button onClick={() => { setDraftName(props.member.name); setEditingName(false); }} type="button">Cancel</button>
        </form> : <><h2>{props.member.name}</h2><button aria-label={`Rename ${props.member.name}`}
          disabled={props.loading} onClick={() => setEditingName(true)} type="button">✎</button></>}
      </div>
      <div className="equipment-layout" aria-label={`${props.member.name} equipment`}>
        <div className="equipment-slot-list">
          {orderedSlots.map((slot) => (
            <EquipmentSlot
              instanceId={props.loadout[slot.slot]}
              inventoryById={props.inventoryById}
              key={slot.slot}
              loading={props.loading}
              memberId={props.member.id}
              squadLevel={props.squadLevel}
              onMove={props.onMove}
              onDismissTooltip={props.onDismissTooltip}
              onInspect={props.onInspect}
              onSelect={props.onSelect}
              selectedItem={props.selectedItem}
              selectedItemId={props.selectedItemId}
              slot={slot}
              vaultMode={props.vaultMode}
              markedVaultIds={props.markedVaultIds}
              onToggleVaultMark={props.onToggleVaultMark}
            />
          ))}
        </div>
        <div className="equipment-visual-preview" aria-label={`${props.member.name} combat appearance`}>
          <SquadSprite memberId={props.member.id} equipment={visualEquipment} />
        </div>
      </div>
      <div className="member-attributes">
        <div className="member-attributes-heading">
          <strong>Attributes</strong>
          <span>{props.attributePointsAvailable} available</span>
        </div>
        <p className="attribute-help">Health +5 per point; others +1.</p>
        {attributeIds.map((attribute) => (
          <div className="attribute-row" key={attribute}>
            <span>{attributeLabels[attribute]}</span>
            <button aria-label={`Remove ${attributeLabels[attribute]} point from ${props.member.name}`}
              disabled={props.loading || props.attributePoints[attribute] === 0}
              onClick={() => props.onAdjustAttribute(attribute, -1)} type="button">−</button>
            <span className="attribute-count">{props.attributePoints[attribute]}</span>
            <button aria-label={`Add ${attributeLabels[attribute]} point to ${props.member.name}`}
              disabled={props.loading || props.attributePointsAvailable === 0}
              onClick={() => props.onAdjustAttribute(attribute, 1)} type="button">+</button>
          </div>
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
  squadLevel: number;
  slot: EquipmentSlotView;
  instanceId?: string | undefined;
  inventoryById: Map<string, EquipmentInventoryItemView>;
  selectedItem?: EquipmentInventoryItemView | undefined;
  selectedItemId?: string | undefined;
  loading: boolean;
  onMove: (
    item: EquipmentInventoryItemView,
    destination: EquipmentDestination,
    carryDisplaced?: boolean
  ) => void;
  onSelect: SelectEquipment;
  onInspect: (itemId: string, element: HTMLElement) => void;
  onDismissTooltip: () => void;
  vaultMode: boolean;
  markedVaultIds: string[];
  onToggleVaultMark: (instanceId: string) => void;
}) {
  const secondaryClick = useRef(false);
  const destination: EquipmentDestination = {
    kind: 'slot',
    memberId: props.memberId,
    slot: props.slot.slot,
  };
  const compatible = props.selectedItem
    ? canEquipItem(props.selectedItem, props.slot.slot, props.squadLevel)
    : false;
  const { isDropTarget, ref } = useDroppable({
    id: `slot:${props.memberId}:${props.slot.slot}`,
    data: destination,
    disabled: props.loading || props.vaultMode,
    collisionDetector: pointerIntersection,
    accept: (source) => {
      const data = source.data as EquipmentDragData;
      const item = props.inventoryById.get(data.instanceId);
      return item
        ? canEquipItem(item, props.slot.slot, props.squadLevel)
        : false;
    },
  });
  const item = props.instanceId
    ? props.inventoryById.get(props.instanceId)
    : undefined;

  function equipSelected() {
    if (props.selectedItem && compatible) {
      props.onMove(props.selectedItem, destination, true);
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
        ref={ref}
        onClick={equipSelected}
        onPointerDownCapture={(event) => {
          secondaryClick.current = Boolean(item && event.pointerType === 'mouse' && event.button === 2);
          if (secondaryClick.current) event.stopPropagation();
        }}
        onClickCapture={(event) => {
          if (secondaryClick.current || (item && event.button !== 0)) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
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
            onDismissTooltip={props.onDismissTooltip}
            onInspect={props.onInspect}
            onSelect={props.vaultMode
              ? () => props.onToggleVaultMark(item.instanceId)
              : props.onSelect}
            onSecondaryAction={() => {
              if (!props.vaultMode) props.onMove(item, { kind: 'inventory' });
            }}
            selected={props.selectedItemId === item.instanceId}
            markedForVault={props.markedVaultIds.includes(item.instanceId)}
            dragDisabled={props.vaultMode}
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
  inventoryOrder: DraftInventoryOrder;
  loadouts: DraftLoadouts;
  selectedItem?: EquipmentInventoryItemView | undefined;
  selectedItemId?: string | undefined;
  loading: boolean;
  onMove: (
    item: EquipmentInventoryItemView,
    destination: EquipmentDestination
  ) => void;
  onSelect: SelectEquipment;
  onInspect: (itemId: string, element: HTMLElement) => void;
  onDismissTooltip: () => void;
  onReturnSelected: () => void;
  vaultUnlocked: boolean;
  vaultStored: number;
  vaultCapacity: number;
  vaultMode: boolean;
  markedVaultIds: string[];
  onToggleVaultMode: () => void;
  onToggleVaultMark: (instanceId: string) => void;
  onSendToVault: () => void;
}) {
  const destination: EquipmentDestination = { kind: 'inventory' };
  const canStowSelected = Boolean(
    props.selectedItem &&
    (
      props.inventoryOrder.includes(props.selectedItem.instanceId) ||
      props.inventoryOrder.length < inventoryCapacity
    )
  );
  const { isDropTarget, ref } = useDroppable({
    id: 'shared-inventory',
    data: destination,
    disabled: props.loading,
    collisionDetector: pointerIntersection,
    accept: (source) => {
      const data = source.data as EquipmentDragData;
      return props.inventoryOrder.includes(data.instanceId) ||
        props.inventoryOrder.length < inventoryCapacity;
    },
  });
  const inventoryById = new Map(
    props.inventory.map((item) => [item.instanceId, item])
  );
  const cells = Array.from({ length: inventoryCapacity }, (_, index) =>
    inventoryById.get(props.inventoryOrder[index] ?? '')
  );

  return (
    <section
      className={`inventory-panel ${isDropTarget ? 'drop-target' : ''}`}
      ref={ref}
    >
      <div className="inventory-heading">
        <div><p className="eyebrow">Shared inventory</p><h2>Owned equipment</h2></div>
        <strong>{props.inventoryOrder.length}/{inventoryCapacity}</strong>
      </div>
      {props.vaultUnlocked && <div className="vault-deposit-controls">
        <span>Vault {props.vaultStored}/{props.vaultCapacity}</span>
        <button aria-pressed={props.vaultMode} className={props.vaultMode ? 'active' : ''}
          disabled={props.loading} onClick={props.onToggleVaultMode} type="button">
          {props.vaultMode ? 'Stop marking' : 'Mark for Vault'}
        </button>
        <button disabled={props.loading || props.markedVaultIds.length === 0}
          onClick={props.onSendToVault} type="button">Send to Vault ({props.markedVaultIds.length})</button>
      </div>}
      <p className="inventory-hint">
        {props.vaultMode ? 'Select equipment in the inventory or squad slots to send to the Vault.'
          : 'Drop or place carried equipment into the shared inventory.'}
      </p>
      <div className="inventory-list">
        {cells.map((item, index) => (
          <div
            aria-label={
              item?.instanceId === props.selectedItemId
                ? `Reserved inventory slot ${index + 1}`
                : item
                  ? undefined
                  : `Empty inventory slot ${index + 1}`
            }
            className={[
              'inventory-slot',
              item && item.instanceId !== props.selectedItemId ? 'occupied' : '',
              canStowSelected ? 'can-stow' : '',
            ].filter(Boolean).join(' ')}
            key={item?.instanceId ?? `empty-${index}`}
            onClick={() => {
              if (canStowSelected) props.onReturnSelected();
            }}
          >
            {item && item.instanceId !== props.selectedItemId && (
              <EquipmentTile
                item={item}
                loading={props.loading}
                onDismissTooltip={props.onDismissTooltip}
                onInspect={props.onInspect}
                onSelect={canStowSelected
                  ? () => props.onReturnSelected()
                  : props.vaultMode
                    ? () => props.onToggleVaultMark(item.instanceId)
                    : props.onSelect}
                selected={props.selectedItemId === item.instanceId}
                markedForVault={props.markedVaultIds.includes(item.instanceId)}
                dragDisabled={props.vaultMode}
              />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function EquipmentTile(props: {
  item: EquipmentInventoryItemView;
  loading: boolean;
  selected: boolean;
  onSelect: SelectEquipment;
  onSecondaryAction?: () => void;
  onInspect: (itemId: string, element: HTMLElement) => void;
  onDismissTooltip: () => void;
  markedForVault?: boolean;
  dragDisabled?: boolean;
}) {
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tooltipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const suppressClick = useRef(false);
  const pressStart = useRef<{ x: number; y: number } | undefined>(undefined);
  const { handleRef, isDragging, ref } = useDraggable({
    id: `equipment:${props.item.instanceId}`,
    data: { kind: 'equipment', instanceId: props.item.instanceId },
    disabled: Boolean(props.loading || props.dragDisabled),
  });

  useEffect(() => () => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
  }, []);

  return (
    <button
      aria-pressed={Boolean(props.selected || props.markedForVault)}
      className={[
        'equipment-tile',
        `rarity-${props.item.rarity}`,
        props.selected ? 'selected' : '',
        props.markedForVault ? 'marked-for-vault' : '',
        isDragging ? 'dragging' : '',
      ].filter(Boolean).join(' ')}
      disabled={props.loading}
      onClick={(event) => {
        event.stopPropagation();
        if (props.onSecondaryAction && event.button !== 0) {
          event.preventDefault();
          return;
        }
        if (suppressClick.current) {
          suppressClick.current = false;
          return;
        }
        const bounds = event.currentTarget.getBoundingClientRect();
        props.onSelect(props.selected ? undefined : props.item.instanceId, {
          x: event.clientX,
          y: event.clientY,
          offsetX: event.clientX - bounds.left,
          offsetY: event.clientY - bounds.top,
        });
      }}
      onContextMenu={(event) => {
        if (!props.onSecondaryAction || event.button !== 2 || props.loading) return;
        event.preventDefault();
        event.stopPropagation();
        props.onSecondaryAction();
      }}
      onBlur={props.onDismissTooltip}
      onFocus={(event) => props.onInspect(props.item.instanceId, event.currentTarget)}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') {
          props.onInspect(props.item.instanceId, event.currentTarget);
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') props.onDismissTooltip();
      }}
      onPointerCancel={() => {
        if (longPressTimer.current) clearTimeout(longPressTimer.current);
      }}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse') return;
        pressStart.current = { x: event.clientX, y: event.clientY };
        const element = event.currentTarget;
        longPressTimer.current = setTimeout(() => {
          suppressClick.current = true;
          props.onInspect(props.item.instanceId, element);
          tooltipTimer.current = setTimeout(props.onDismissTooltip, 2500);
        }, 500);
      }}
      onPointerMove={(event) => {
        const start = pressStart.current;
        if (
          event.pointerType !== 'mouse' &&
          longPressTimer.current &&
          start &&
          Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6
        ) {
          clearTimeout(longPressTimer.current);
        }
      }}
      onPointerUp={() => {
        if (longPressTimer.current) clearTimeout(longPressTimer.current);
      }}
      ref={(element) => {
        ref(element);
        handleRef(element);
      }}
      type="button"
    >
      <EquipmentIcon item={props.item} />
    </button>
  );
}

function EquipmentDragPreview(props: { item: EquipmentInventoryItemView }) {
  return (
    <div
      className={`equipment-tile rarity-${props.item.rarity} drag-preview`}
      aria-hidden="true"
    >
      <EquipmentIcon item={props.item} />
    </div>
  );
}

function ItemTooltip(props: {
  item: EquipmentInventoryItemView;
  placement: 'above' | 'below';
  x: number;
  y: number;
}) {
  return (
    <aside
      className={`equipment-tooltip ${props.placement}`}
      role="tooltip"
      style={{ left: props.x, top: props.y }}
    >
      <strong>{props.item.name}</strong>
      <span className={`rarity-label rarity-${props.item.rarity}`}>
        {humanize(props.item.rarity)} · Item level {props.item.itemLevel}
      </span>
      <span>{props.item.description}</span>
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

function slotLabel(slot: EquipmentSlotView['slot']): string {
  return {
    mainHand: 'Main Hand', secondary: 'Secondary', head: 'Head',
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
