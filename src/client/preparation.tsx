import type {
  EquipmentSlotView,
  PreparationMemberView,
  PreparationView,
} from '../shared/api.js';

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
  return (
    <main className="game-shell preparation-shell">
      <header>
        <div><p className="eyebrow">Expedition preparation</p><h1>Veiled Frontier</h1></div>
        <div className="preparation-header-actions">
          <strong>{props.preparation.supplies} supplies</strong>
          <button disabled={props.loading} onClick={props.onStart} type="button">
            {props.loading ? 'Preparing…' : 'Begin expedition'}
          </button>
        </div>
      </header>
      <p className="preparation-intro">
        Equipment changes apply to the next expedition. Replaced items remain
        in the shared squad inventory.
      </p>
      <section className="preparation-grid">
        {props.preparation.members.map((member) => (
          <MemberLoadout
            inventory={props.preparation.inventory}
            key={member.id}
            loading={props.loading}
            member={member}
            onEquip={props.onEquip}
            onUnequip={props.onUnequip}
          />
        ))}
      </section>
      <section className="inventory-panel">
        <p className="eyebrow">Shared inventory</p><h2>Owned equipment</h2>
        <div className="inventory-list">
          {props.preparation.inventory.map((item) => (
            <article key={item.instanceId}>
              <strong>{item.name}</strong>
              <span>{formatBonuses(item.bonuses)}</span>
              <small>{item.equipped
                ? `${item.equipped.memberName} — ${slotLabel(item.equipped.slot)}`
                : 'Unequipped'}</small>
            </article>
          ))}
        </div>
      </section>
      {props.error && <p className="error">{props.error}</p>}
    </main>
  );
}

function MemberLoadout(props: {
  member: PreparationMemberView;
  inventory: PreparationView['inventory'];
  loading: boolean;
  onEquip: (memberId: string, slot: EquipmentSlotView['slot'], instanceId: string) => void;
  onUnequip: (memberId: string, slot: EquipmentSlotView['slot']) => void;
}) {
  const member = props.member;
  return (
    <article className="loadout-card">
      <h2>{member.name}</h2>
      <dl className="loadout-stats">
        <div><dt>Health</dt><dd>{member.maxHealth}</dd></div>
        <div><dt>Attack</dt><dd>{member.attack}</dd></div>
        <div><dt>Magic</dt><dd>{member.magic}</dd></div>
        <div><dt>Defense</dt><dd>{member.defense}</dd></div>
        <div><dt>Resistance</dt><dd>{member.resistance}</dd></div>
        <div><dt>Speed</dt><dd>{member.speed}</dd></div>
        <div><dt>Crit chance</dt><dd>{Math.round(member.criticalChance * 100)}%</dd></div>
        <div><dt>Crit damage</dt><dd>{Math.round(member.criticalDamage * 100)}%</dd></div>
        <div><dt>Block</dt><dd>{Math.round(member.blockChance * 100)}%</dd></div>
      </dl>
      <div className="loadout-slots">
        {member.equipment.map((slot) => (
          <label key={slot.slot}>
            <span>{slot.label}</span>
            <select
              disabled={props.loading}
              onChange={(event) => event.target.value
                ? props.onEquip(member.id, slot.slot, event.target.value)
                : props.onUnequip(member.id, slot.slot)}
              value={slot.item?.instanceId ?? ''}
            >
              <option value="">Empty</option>
              {props.inventory
                .filter((item) => item.allowedSlots.includes(slot.slot))
                .map((item) => (
                  <option key={item.instanceId} value={item.instanceId}>
                    {item.name}{item.handUsage === 2 ? ' (Two-handed)' : ''}
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
      <div className="loadout-skills">
        <strong>Weapon skills</strong>
        <span>{member.skills.length > 0
          ? member.skills.map((skill) => skill.name).join(', ')
          : 'None'}</span>
      </div>
    </article>
  );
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
