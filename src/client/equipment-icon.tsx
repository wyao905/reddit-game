import type { EquipmentInventoryItemView } from '../shared/api.js';

const equipmentIcons = import.meta.glob<string>(
  './assets/equipment/*.png',
  { eager: true, import: 'default' }
);

export function EquipmentIcon(props: { item: EquipmentInventoryItemView }) {
  return <EquipmentSprite definitionId={props.item.definitionId} />;
}

export function EquipmentSprite(props: { definitionId: string }) {
  const icon = equipmentIcons[
    `./assets/equipment/${props.definitionId.replace(/^vendor-/, '')}.png`
  ];
  return icon ? (
    <img
      alt=""
      className="equipment-icon"
      draggable={false}
      src={icon}
    />
  ) : (
    <span className="equipment-glyph" aria-hidden="true">?</span>
  );
}

export function equipmentTooltipText(
  item: EquipmentInventoryItemView
): string {
  const bonuses = Object.entries(item.bonuses)
    .filter(([, value]) => value !== 0)
    .map(([stat, value]) => `${humanize(stat)} ${value > 0 ? '+' : ''}${value}`)
    .join(', ') || 'No stat bonuses';
  const skills = item.skills.length > 0
    ? item.skills.map((skill) => skill.name).join(', ')
    : 'None';
  return [
    item.name,
    `${humanize(item.rarity)} · Item level ${item.itemLevel}`,
    item.description,
    bonuses,
    `Skills: ${skills}`,
  ].join('\n');
}

function humanize(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (letter) => letter.toUpperCase());
}
