import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { applyPlaybackAction, playbackDuration } from './combat-playback.js';
import type {
  ApiErrorResponse,
  CombatActionView,
  CombatActionRequest,
  CombatantView,
  EquipmentSlotView,
  ExpeditionMemberView,
  ExpeditionView,
} from '../shared/api.js';

interface CombatantDetails {
  combatant: CombatantView;
  health: number;
  blockChance?: number;
  equipment?: EquipmentSlotView[];
}

interface PlaybackState {
  health: Record<string, number>;
  activeActorId?: string;
  actions: CombatActionView[];
}

function App() {
  const [expedition, setExpedition] = useState<ExpeditionView>();
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [details, setDetails] = useState<CombatantDetails>();
  const [playback, setPlayback] = useState<PlaybackState>();
  const [skipAnimations, setSkipAnimations] = useState(loadSkipAnimations);

  useEffect(() => { void loadCurrent(); }, []);

  async function loadCurrent(): Promise<void> {
    try {
      const response = await fetch('/api/expeditions/current', { method: 'POST' });
      if (response.status !== 404) setExpedition(await readExpedition(response));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setChecking(false);
    }
  }

  async function update(
    endpoint: string,
    body?: object,
    animateCombat = false
  ): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch(
        endpoint,
        body
          ? {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(body),
            }
          : { method: 'POST' }
      );
      const next = await readExpedition(response);
      if (
        animateCombat &&
        !skipAnimations &&
        expedition?.stage.kind === 'combat' &&
        next.playback.length > 0
      ) {
        let health = Object.fromEntries(
          expedition.stage.combat.combatants.map((unit) => [unit.id, unit.health])
        );
        const actions: CombatActionView[] = [];
        for (const action of next.playback) {
          health = applyPlaybackAction(health, action);
          actions.push(action);
          setPlayback({
            health: { ...health },
            activeActorId: action.actorId,
            actions: [...actions],
          });
          await wait(playbackDuration(action));
        }
      }
      setExpedition(next);
      setPlayback(undefined);
    } catch (requestError) {
      setPlayback(undefined);
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  if (checking) return <Landing message="Checking for an active expedition…" />;
  if (!expedition) {
    return (
      <Landing
        message="Lead Mara, Oren, and Tavi through seven connected encounters. Health carries until the expedition ends."
        actionLabel={loading ? 'Preparing…' : 'Begin expedition'}
        onAction={() => update('/api/expeditions/start')}
        disabled={loading}
        error={error}
      />
    );
  }

  const stage = expedition.stage;
  const displayedSquad = expedition.squad.map((member) => ({
    ...member,
    health: playback?.health[member.id] ?? member.health,
  }));
  const activeActorId =
    playback?.activeActorId ??
    (stage.kind === 'combat' ? stage.combat.currentActorId : undefined);
  return (
    <main className="game-shell">
      <header>
        <div><p className="eyebrow">Active expedition</p><h1>Veiled Frontier</h1></div>
        <div className="header-controls">
          <p className="round-counter">Encounter {expedition.position} / {expedition.encounterCount}</p>
          <label className="animation-toggle">
            <input
              checked={skipAnimations}
              disabled={loading}
              onChange={(event) => {
                const enabled = event.target.checked;
                setSkipAnimations(enabled);
                saveSkipAnimations(enabled);
              }}
              type="checkbox"
            />
            Skip combat animations
          </label>
          <button
            className="expand-button"
            onClick={(event) => {
              try {
                requestExpandedMode(event.nativeEvent as PointerEvent, 'game');
              } catch (requestError) {
                setError(errorMessage(requestError));
              }
            }}
          >
            Expand Game
          </button>
        </div>
      </header>

      <Progress expedition={expedition} />
      <Squad
        activeActorId={activeActorId}
        onDetails={setDetails}
        squad={displayedSquad}
      />

      {stage.kind === 'combat' && (
        <Combat
          expedition={expedition}
          activeActorId={activeActorId}
          health={playback?.health}
          loading={loading}
          playbackActions={playback?.actions}
          onDetails={setDetails}
          act={(action) => update(
            '/api/expeditions/action',
            {
              position: expedition.position,
              action,
            },
            true
          )}
        />
      )}

      {stage.kind === 'event' && (
        <section className="story-card">
          <p className="eyebrow">Event</p><h2>{stage.title}</h2><p>{stage.description}</p>
          <div className="choice-list">
            {stage.options.map((option) => (
              <button key={option.action} disabled={loading} onClick={() =>
                update('/api/expeditions/action', {
                  position: expedition.position,
                  action: option.action,
                })
              }>
                <strong>{option.label}</strong><span>{option.description}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {stage.kind === 'summary' && (
        <section className="story-card summary-card">
          <p className="eyebrow">Encounter summary</p><h2>{stage.title}</h2><p>{stage.description}</p>
            {expedition.playback.length > 0 && (
              <ActionLog actions={expedition.playback} />
            )}
          <ul>{stage.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
          <button disabled={loading} onClick={() => update('/api/expeditions/advance', {
            position: expedition.position,
          })}>{loading ? 'Continuing…' : 'Continue'}</button>
        </section>
      )}

      {stage.kind === 'complete' && (
        <section className={`story-card result-${expedition.status}`}>
          <p className="eyebrow">Expedition complete</p>
          <h2>{expedition.status === 'success' ? 'The squad returned victorious' : 'The expedition was forced to retreat'}</h2>
          <p>Rewards earned: {stage.supplies} supplies</p>
          {stage.rareRewards.length > 0 && <p>Rare discoveries: {stage.rareRewards.join(', ')}</p>}
          {expedition.status === 'failure' && <p>Rare rewards were lost; 20% of basic supplies were recovered.</p>}
          <button disabled={loading} onClick={() => update('/api/expeditions/start')}>
            {loading ? 'Preparing…' : 'Start new expedition'}
          </button>
        </section>
      )}

      {error && <p className="error">{error}</p>}
      {details && (
        <DetailsModal details={details} onClose={() => setDetails(undefined)} />
      )}
    </main>
  );
}

function Landing(props: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  disabled?: boolean;
  error?: string | undefined;
}) {
  return (
    <main className="landing-shell"><section className="landing-card">
      <p className="eyebrow">Expedition prototype</p><h1>Veiled Frontier</h1><p>{props.message}</p>
      {props.actionLabel && <button onClick={props.onAction} disabled={props.disabled}>{props.actionLabel}</button>}
      {props.error && <p className="error">{props.error}</p>}
    </section></main>
  );
}

function Progress({ expedition }: { expedition: ExpeditionView }) {
  return (
    <div className="expedition-progress" aria-label="Expedition progress">
      {Array.from({ length: expedition.encounterCount }, (_, index) => (
        <span key={index} className={
          index + 1 < expedition.position ? 'completed' :
            index + 1 === expedition.position ? 'current' : ''
        }>{index + 1}</span>
      ))}
    </div>
  );
}

function Squad(props: {
  squad: ExpeditionMemberView[];
  activeActorId?: string | undefined;
  onDetails: (details: CombatantDetails) => void;
}) {
  return (
    <section className="squad-status"><h2>Expedition squad</h2><div className="combatant-list squad-list">
      {props.squad.map((member) => (
        <Combatant
          active={props.activeActorId === member.id}
          combatant={member}
          equipment={member.equipment}
          health={member.health}
          key={member.id}
          onDetails={() => props.onDetails({
            combatant: member,
            health: member.health,
            blockChance: member.blockChance,
            equipment: member.equipment,
          })}
        />
      ))}
    </div></section>
  );
}

function Combat(props: {
  expedition: ExpeditionView;
  activeActorId?: string | undefined;
  health?: Record<string, number> | undefined;
  loading: boolean;
  playbackActions?: CombatActionView[] | undefined;
  onDetails: (details: CombatantDetails) => void;
  act: (action: CombatActionRequest) => void;
}) {
  if (props.expedition.stage.kind !== 'combat') return null;
  const combat = props.expedition.stage.combat;
  const [selectedSkillId, setSelectedSkillId] = useState<string>();
  const actor = combat.combatants.find(
    (unit) => unit.id === combat.currentActorId
  );
  const actingCombatant = combat.combatants.find(
    (unit) => unit.id === props.activeActorId
  );
  const enemies = combat.combatants.filter((unit) => unit.side === 'enemy');
  const squad = combat.combatants.filter((unit) => unit.side === 'squad');
  const selectedSkill = combat.skills.find(
    (skill) => skill.id === selectedSkillId
  );
  const targetsEnemies =
    !selectedSkill || selectedSkill.targeting.side === 'enemy';
  const friendlyTargets = selectedSkill?.targeting.side === 'ally'
    ? squad.filter(
        (member) =>
          (!selectedSkill.targeting.livingOnly || member.health > 0) &&
          (selectedSkill.targeting.canTargetSelf || member.id !== actor?.id)
      )
    : selectedSkill?.targeting.side === 'self'
      ? squad.filter((member) => member.id === actor?.id)
      : [];

  useEffect(() => {
    setSelectedSkillId(undefined);
  }, [combat.currentActorId]);

  function useAction(targetId: string): void {
    if (selectedSkill) {
      props.act({
        kind: 'skill',
        actorId: combat.currentActorId,
        skillId: selectedSkill.id,
        targetId,
        version: combat.version,
      });
      return;
    }
    props.act({
      kind: 'basic-attack',
      actorId: combat.currentActorId,
      targetId,
      version: combat.version,
    });
  }

  return (
    <section className="combat-stage">
      <div className="combat-heading">
        <div><p className="eyebrow">Combat</p><h2>{combat.name}</h2></div>
        <span>Round {combat.round}</span>
      </div>
      <div className="combat-actions">
        <button
          className={selectedSkillId === undefined ? 'selected' : ''}
          disabled={props.loading}
          onClick={() => setSelectedSkillId(undefined)}
        >
          Basic Attack
        </button>
        {combat.skills.map((skill) => (
          <button
            className={selectedSkillId === skill.id ? 'selected' : ''}
            disabled={props.loading || skill.cooldownRemaining > 0}
            key={skill.id}
            onClick={() => setSelectedSkillId(skill.id)}
            title={skill.description}
          >
            {skill.name}
            {skill.cooldownRemaining > 0
              ? ` (${skill.cooldownRemaining} rounds)`
              : ''}
          </button>
        ))}
      </div>
      <section className="enemy-grid">
        {enemies.map((target) => (
          <article className="target-card" key={target.id}>
            <Combatant
              active={props.activeActorId === target.id}
              combatant={target}
              equipment={props.expedition.squad.find(
                (member) => member.id === target.id
              )?.equipment}
              health={props.health?.[target.id] ?? target.health}
              onDetails={() => {
                const member = props.expedition.squad.find(
                  (candidate) => candidate.id === target.id
                );
                props.onDetails({
                  combatant: target,
                  health: props.health?.[target.id] ?? target.health,
                  ...(member
                    ? {
                        blockChance: member.blockChance,
                        equipment: member.equipment,
                      }
                    : {}),
                });
              }}
            />
            {targetsEnemies &&
              (props.health?.[target.id] ?? target.health) > 0 && (
              <button
                disabled={props.loading}
                onClick={() => useAction(target.id)}
              >
                {selectedSkill
                  ? `${selectedSkill.name}: ${target.name}`
                  : `Attack with ${actor?.name ?? 'squad member'}`}
              </button>
            )}
          </article>
        ))}
      </section>
      {friendlyTargets.length > 0 && (
        <section className="friendly-targets">
          <p className="eyebrow">Choose an ally</p>
          <div className="enemy-grid">
            {friendlyTargets.map((target) => {
              const member = props.expedition.squad.find(
                (candidate) => candidate.id === target.id
              );
              return (
                <article className="target-card" key={target.id}>
                  <Combatant
                    active={props.activeActorId === target.id}
                    combatant={target}
                    equipment={member?.equipment}
                    health={props.health?.[target.id] ?? target.health}
                    onDetails={() => props.onDetails({
                      combatant: target,
                      health: props.health?.[target.id] ?? target.health,
                      ...(member
                        ? {
                            blockChance: member.blockChance,
                            equipment: member.equipment,
                          }
                        : {}),
                    })}
                  />
                  <button disabled={props.loading} onClick={() => useAction(target.id)}>
                    {selectedSkill?.name}: {target.name}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}
      <section className="combat-log" aria-live="polite">
        <h2>
          {props.playbackActions
            ? `${actingCombatant?.name ?? 'Combatant'} is acting`
            : `${actor?.name ?? 'Squad member'} is awaiting orders`}
        </h2>
        {(props.playbackActions ?? combat.recentActions).length === 0
          ? <p>Choose a living target.</p>
          : <ActionLog
              actions={props.playbackActions ?? combat.recentActions}
            />}
      </section>
    </section>
  );
}

function Combatant(props: {
  combatant: CombatantView;
  health: number;
  active?: boolean;
  equipment?: EquipmentSlotView[] | undefined;
  onDetails: () => void;
}) {
  const { combatant, health } = props;
  const percent = Math.max(0, Math.round((health / combatant.maxHealth) * 100));
  const mainHand = props.equipment?.find((item) => item.slot === 'mainHand');
  const offHand = props.equipment?.find((item) => item.slot === 'offHand');
  return (
    <article className={`combatant-card ${health === 0 ? 'downed' : ''} ${props.active ? 'active-turn' : ''}`}>
      <div className="combatant-heading">
        <strong>{combatant.name}</strong>
        <button
          aria-label={`View ${combatant.name} details`}
          className="details-button"
          onClick={props.onDetails}
          type="button"
        >
          !
        </button>
        <span>{health}/{combatant.maxHealth} HP</span>
      </div>
      <div className="health-track"><div className="health-fill" style={{ width: `${percent}%` }} /></div>
      {props.equipment && (
        <div className="hand-equipment">
          <span>Main: {mainHand?.item?.name ?? 'Empty'}</span>
          <span>Off: {offHand?.item?.name ?? 'Empty'}</span>
        </div>
      )}
    </article>
  );
}

function DetailsModal(props: {
  details: CombatantDetails;
  onClose: () => void;
}) {
  const { combatant, health } = props.details;
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') props.onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [props.onClose]);
  return (
    <div className="modal-backdrop" onClick={props.onClose} role="presentation">
      <section
        aria-label={`${combatant.name} details`}
        aria-modal="true"
        className="details-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="modal-heading">
          <div><p className="eyebrow">Combatant details</p><h2>{combatant.name}</h2></div>
          <button autoFocus aria-label="Close details" onClick={props.onClose}>×</button>
        </div>
        <p>{health}/{combatant.maxHealth} HP</p>
        <dl className="details-stats">
          <div><dt>Attack</dt><dd>{combatant.attack}</dd></div>
          <div><dt>Magic</dt><dd>{combatant.magic}</dd></div>
          <div><dt>Defense</dt><dd>{combatant.defense}</dd></div>
          <div><dt>Resistance</dt><dd>{combatant.resistance}</dd></div>
          <div><dt>Speed</dt><dd>{combatant.speed}</dd></div>
          <div><dt>Critical chance</dt><dd>{Math.round(combatant.criticalChance * 100)}%</dd></div>
          <div><dt>Critical damage</dt><dd>{Math.round(combatant.criticalDamage * 100)}%</dd></div>
          {props.details.blockChance !== undefined && (
            <div><dt>Block chance</dt><dd>{Math.round(props.details.blockChance * 100)}%</dd></div>
          )}
        </dl>
        {props.details.equipment && (
          <dl className="details-equipment">
            {props.details.equipment.map((item) => (
              <div key={item.slot}><dt>{item.label}</dt><dd>{item.item?.name ?? 'Empty'}</dd></div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}

function ActionLog(props: {
  actions: CombatActionView[];
}) {
  return (
    <ol className="action-log">
      {props.actions.map((action, index) => (
        <li
          className={action.critical || action.blocked ? 'critical' : ''}
          key={`${action.actorId}-${index}`}
        >
          {action.message}
        </li>
      ))}
    </ol>
  );
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

const skipAnimationsKey = 'veiled-frontier:skip-animations';

function loadSkipAnimations(): boolean {
  try {
    return localStorage.getItem(skipAnimationsKey) === 'true';
  } catch {
    return false;
  }
}

function saveSkipAnimations(enabled: boolean): void {
  try {
    localStorage.setItem(skipAnimationsKey, String(enabled));
  } catch {
    // The preference remains active for this view when storage is unavailable.
  }
}

async function readExpedition(response: Response): Promise<ExpeditionView> {
  const body = (await response.json()) as ExpeditionView | ApiErrorResponse;
  if (!response.ok || 'message' in body) throw new Error('message' in body ? body.message : 'Request failed.');
  return body;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to update the expedition.';
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
