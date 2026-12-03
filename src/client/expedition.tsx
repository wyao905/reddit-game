import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { applyPlaybackAction, playbackDuration } from './combat-playback.js';
import { EquipmentIcon, equipmentTooltipText } from './equipment-icon.js';
import { PreparationScreen } from './preparation.js';
import { AreaSelectionScreen, MainMenu } from './menu.js';
import { PracticeScreen, readPracticeRun } from './practice.js';
import { destinationAfterPlay, destinationAfterResults } from './navigation.js';
import type {
  ApiErrorResponse,
  CombatActionView,
  CombatActionRequest,
  CombatantView,
  CombatSkillView,
  EquipmentInventoryItemView,
  EquipmentLoadoutRequest,
  EquipmentRewardResolutionRequest,
  EquipmentSlotView,
  ExpeditionMemberView,
  ExpeditionStageView,
  ExpeditionView,
  PreparationView,
  WorldView,
} from '../shared/api.js';
import type { PracticeRun } from '../shared/practice.js';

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

type GameScreen = 'title' | 'loading' | 'faction' | 'menu' | 'areas' | 'squad' | 'practice' | 'expedition';
type SquadOrigin = 'menu' | 'areas' | 'practice';

function App() {
  const [expedition, setExpedition] = useState<ExpeditionView>();
  const [preparation, setPreparation] = useState<PreparationView>();
  const [practiceRun, setPracticeRun] = useState<PracticeRun>();
  const [screen, setScreen] = useState<GameScreen>('title');
  const [squadOrigin, setSquadOrigin] = useState<SquadOrigin>('menu');
  const [selectedAreaId, setSelectedAreaId] = useState<string>();
  const [world, setWorld] = useState<WorldView>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [details, setDetails] = useState<CombatantDetails>();
  const [playback, setPlayback] = useState<PlaybackState>();
  const [selectedSkillId, setSelectedSkillId] = useState<string>();
  const [skipAnimations, setSkipAnimations] = useState(loadSkipAnimations);

  async function loadCurrent(): Promise<void> {
    setScreen('loading');
    setError(undefined);
    try {
      const [expeditionResponse, equipmentResponse, worldResponse] = await Promise.all([
        fetch('/api/expeditions/current', { method: 'POST' }),
        fetch('/api/equipment'),
        fetch('/api/world'),
      ]);
      const nextWorld = await readWorld(worldResponse);
      setWorld(nextWorld);
      if (expeditionResponse.status !== 404) {
        const current = await readExpedition(expeditionResponse);
        setExpedition(current);
        setScreen(destinationAfterPlay(nextWorld.factionChoice.status === 'selected', current));
      } else {
        setScreen(destinationAfterPlay(nextWorld.factionChoice.status === 'selected'));
      }
      setPreparation(await readPreparation(equipmentResponse));
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function chooseFaction(factionId: string): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/faction/choose', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ factionId }),
      });
      setWorld(await readWorld(response));
      setSelectedAreaId(undefined);
      setScreen('menu');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function updateEquipment(body: EquipmentLoadoutRequest): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/equipment/loadout', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      setPreparation(await readPreparation(response));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function startExpedition(areaId: string): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/expeditions/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ areaId }),
      });
      setExpedition(await readExpedition(response));
      setScreen('expedition');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function startPractice(): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/practice/start', { method: 'POST' });
      setPracticeRun(await readPracticeRun(response));
      setScreen('practice');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function openSquad(origin: SquadOrigin): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/equipment');
      setPreparation(await readPreparation(response));
      setSquadOrigin(origin);
      setScreen('squad');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function openAreas(): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      setWorld(await readWorld(await fetch('/api/world')));
      setSelectedAreaId(undefined);
      setScreen('areas');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function resolveEquipmentRewards(
    body: EquipmentRewardResolutionRequest
  ): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/expeditions/rewards/resolve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      setPreparation(await readPreparation(response));
      setScreen(destinationAfterResults(world?.factionChoice.status === 'selected'));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function closeResults(): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/expeditions/results/close', { method: 'POST' });
      const body = (await response.json()) as { closed?: boolean } | ApiErrorResponse;
      if (!response.ok || 'message' in body) {
        throw new Error('message' in body ? body.message : 'Unable to close results.');
      }
      setScreen(destinationAfterResults(world?.factionChoice.status === 'selected'));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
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

  const currentActorId =
    expedition?.stage.kind === 'combat'
      ? expedition.stage.combat.currentActorId
      : undefined;
  const currentCombatVersion =
    expedition?.stage.kind === 'combat'
      ? expedition.stage.combat.version
      : undefined;
  useEffect(() => {
    setSelectedSkillId(undefined);
  }, [currentActorId, currentCombatVersion]);

  if (screen === 'title') {
    return <main className="game-shell title-screen"><h1>Veiled Frontier</h1><p>Beyond the known world, a secret waits.</p><button onClick={() => void loadCurrent()} type="button">Play</button></main>;
  }
  if (screen === 'loading') return <Landing message="Checking for an active expedition…" error={error} />;
  if (screen === 'faction' && world) {
    return (
      <main className="game-shell">
        <h1>Choose your faction</h1>
        <p>{world.factionChoice.status === 'selected'
          ? 'Development account: choose a faction to test.'
          : 'Each faction explores a different frontier. Your choice is permanent.'}</p>
        {error && <p role="alert">{error}</p>}
        <div className="faction-choices">
          {world.factions.map((faction) => (
            <section className="faction-choice" key={faction.id}>
              <h2>{faction.name}</h2><p>{faction.description}</p>
              <button disabled={loading} onClick={() => void chooseFaction(faction.id)} type="button">
                Join {faction.name}
              </button>
            </section>
          ))}
        </div>
        {world.factionChoice.status === 'selected' && (
          <button disabled={loading} onClick={() => setScreen('menu')} type="button">Back</button>
        )}
      </main>
    );
  }
  if (screen === 'menu' && world) {
    return <MainMenu
      world={world}
      loading={loading}
      error={error}
      onSquad={() => void openSquad('menu')}
      onAreas={() => void openAreas()}
      onPractice={() => void openSquad('practice')}
      onSwitchFaction={() => setScreen('faction')}
    />;
  }
  if (screen === 'practice' && practiceRun) {
    return <PracticeScreen initialRun={practiceRun} onBack={() => setScreen('menu')}
      onPrepare={() => void openSquad('practice')} />;
  }
  if (screen === 'areas' && world) {
    return <AreaSelectionScreen
      world={world}
      selectedAreaId={selectedAreaId}
      loading={loading}
      error={error}
      onSelect={setSelectedAreaId}
      onStart={(areaId) => void startExpedition(areaId)}
      onPrepare={() => void openSquad('areas')}
      onBack={() => setScreen('menu')}
    />;
  }
  if (screen === 'squad' && preparation) {
    const area = world?.areas.find((entry) => entry.id === selectedAreaId);
    return (
      <PreparationScreen
        preparation={preparation}
        areaName={squadOrigin === 'areas' ? area?.name : undefined}
        loading={loading}
        error={error}
        onSave={(request) => void updateEquipment(request)}
        onStart={squadOrigin === 'practice'
          ? () => void startPractice()
          : squadOrigin === 'areas' && area
            ? () => void startExpedition(area.id)
            : undefined}
        startLabel={squadOrigin === 'practice' ? 'Start practice run' : undefined}
        onBack={() => setScreen(squadOrigin === 'practice' ? 'menu' : squadOrigin)}
      />
    );
  }
  if (screen !== 'expedition' || !expedition) {
    return <Landing message="Unable to load the game." error={error} />;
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
        actions={stage.kind === 'combat' ? stage.combat.skills : []}
        activeActorId={activeActorId}
        loading={loading}
        onTarget={(targetId) => {
          if (stage.kind !== 'combat' || !selectedSkillId) return;
          const skill = stage.combat.skills.find(
            (candidate) => candidate.id === selectedSkillId
          );
          if (!skill || skill.targeting.side === 'enemy') return;
          void update(
            '/api/expeditions/action',
            {
              position: expedition.position,
              action: {
                kind: 'skill',
                actorId: stage.combat.currentActorId,
                skillId: skill.id,
                targetId,
                version: stage.combat.version,
              },
            },
            true
          );
        }}
        onDetails={setDetails}
        onSelectSkill={setSelectedSkillId}
        selectedSkillId={selectedSkillId}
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
          selectedSkillId={selectedSkillId}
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
        <ExpeditionResults
          loading={loading}
          onContinue={() => void closeResults()}
          onResolve={(request) => void resolveEquipmentRewards(request)}
          stage={stage}
          status={expedition.status}
        />
      )}

      {error && <p className="error">{error}</p>}
      {details && (
        <DetailsModal details={details} onClose={() => setDetails(undefined)} />
      )}
    </main>
  );
}

type CompleteStage = Extract<ExpeditionStageView, { kind: 'complete' }>;

function ExpeditionResults(props: {
  stage: CompleteStage;
  status: ExpeditionView['status'];
  loading: boolean;
  onContinue: () => void;
  onResolve: (request: EquipmentRewardResolutionRequest) => void;
}) {
  const [trashMode, setTrashMode] = useState(false);
  const [trashRewardIds, setTrashRewardIds] = useState<string[]>([]);
  const [trashInventoryIds, setTrashInventoryIds] = useState<string[]>([]);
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
  const resolvedCount = props.stage.inventory.length - trashInventoryIds.length +
    props.stage.equipmentRewards.length - trashRewardIds.length;
  const keepAllCount =
    props.stage.inventory.length + props.stage.equipmentRewards.length;
  const inventoryCapacity = 60;

  useEffect(() => {
    if (!trashMode && !carriedId && !draggedId) {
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
  }, [trashMode, carriedId, draggedId]);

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
    if (!trashMode) return;
    const update = source === 'reward'
      ? setTrashRewardIds
      : setTrashInventoryIds;
    update((current) => current.includes(item.instanceId)
      ? current.filter((instanceId) => instanceId !== item.instanceId)
      : [...current, item.instanceId]
    );
  }

  function resolve(keepAll: boolean): void {
    if (props.stage.equipmentRevision === undefined) return;
    const rewardIds = keepAll ? [] : trashRewardIds;
    const inventoryIds = keepAll ? [] : trashInventoryIds;
    if (keepAll) {
      setTrashRewardIds([]);
      setTrashInventoryIds([]);
    }
    props.onResolve({
      equipmentRevision: props.stage.equipmentRevision,
      inventoryOrder: inventoryOrder.filter((id) => !inventoryIds.includes(id)),
      trashRewardInstanceIds: rewardIds,
      trashInventoryInstanceIds: inventoryIds,
    });
  }

  return (
    <section className={`story-card expedition-results result-${props.status}`}>
      <p className="eyebrow">Expedition complete</p>
      <h2>{props.status === 'success'
        ? 'The squad returned victorious'
        : 'The expedition was forced to retreat'}</h2>
      <p>Rewards earned: {props.stage.crowns} Crowns</p>
      {props.stage.rareRewards.length > 0 && (
        <p>Rare discoveries: {props.stage.rareRewards.join(', ')}</p>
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
                  setTrashMode((active) => !active);
                }}
                title="Mark items to trash"
                type="button"
              >
                <TrashIcon />
              </button>
            </div>
          </div>
          <div className="reward-items">
            {props.stage.equipmentRewards.map((item) => (
              <ResultEquipmentTile
                item={item}
                key={item.instanceId}
                marked={trashRewardIds.includes(item.instanceId)}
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
                <div className="inventory-slot" key={item?.instanceId ?? `empty-${index}`}
                  aria-label={item?.instanceId === carriedId ? `Reserved inventory slot ${index + 1}` : undefined}
                  onClick={() => { if (carriedId) dropInventoryItem(carriedId); }}>
                  {item && item.instanceId !== carriedId && (
                    <ResultEquipmentTile
                      item={item}
                      marked={trashInventoryIds.includes(item.instanceId)}
                      carried={draggedId === item.instanceId}
                      onPointerDown={(event) => {
                        if (!trashMode && !props.loading) {
                          const bounds = event.currentTarget.getBoundingClientRect();
                          setCarryOffset({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
                          dragStart.current = { id: item.instanceId, x: event.clientX, y: event.clientY };
                        }
                      }}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (suppressClick.current) return;
                        if (trashMode) toggleMarked(item, 'inventory');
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
              disabled={props.loading || Boolean(carriedId) || keepAllCount > inventoryCapacity}
              onClick={() => resolve(true)}
              type="button"
            >
              Keep All
            </button>
            <button
              disabled={props.loading || Boolean(carriedId) || resolvedCount > inventoryCapacity}
              onClick={() => resolve(false)}
              type="button"
            >
              Confirm
            </button>
          </div>
          {resolvedCount > inventoryCapacity && (
            <p className="error">Trash enough equipment to fit the 60-slot inventory.</p>
          )}
        </>
      )}
      {(trashMode || carriedId || draggedId) && cursor && (
        <span
          aria-hidden="true"
          className={`reward-mode-cursor ${trashMode ? '' : 'carried-equipment-cursor'}`}
          style={trashMode
            ? { left: cursor.x, top: cursor.y }
            : { left: cursor.x - carryOffset.x, top: cursor.y - carryOffset.y }}
        >
          {trashMode ? <TrashIcon /> : (
            <EquipmentIcon item={props.stage.inventory.find((item) => item.instanceId === (carriedId ?? draggedId))!} />
          )}
        </span>
      )}
    </section>
  );
}

function ResultEquipmentTile(props: {
  item: EquipmentInventoryItemView;
  marked: boolean;
  carried?: boolean;
  onPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      aria-label={`${props.item.name}${props.marked ? ', marked for trash' : ''}`}
      aria-pressed={props.marked}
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
      {props.marked && <span className="trash-mark"><TrashIcon /></span>}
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
  actions: CombatSkillView[];
  activeActorId?: string | undefined;
  loading: boolean;
  onDetails: (details: CombatantDetails) => void;
  onSelectSkill: (skillId: string | undefined) => void;
  onTarget: (targetId: string) => void;
  selectedSkillId?: string | undefined;
}) {
  const selectedSkill = props.actions.find(
    (skill) => skill.id === props.selectedSkillId
  );
  return (
    <section className="squad-status"><h2>Expedition squad</h2><div className="combatant-list squad-list">
      {props.squad.map((member) => (
        <Combatant
          active={props.activeActorId === member.id}
          actionControls={props.activeActorId === member.id
            ? (
                <ActionButtons
                  loading={props.loading}
                  onSelect={props.onSelectSkill}
                  selectedSkillId={props.selectedSkillId}
                  skills={props.actions}
                />
              )
            : undefined}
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
          targetAction={isFriendlyTarget(
            member,
            props.activeActorId,
            selectedSkill
          )
            ? (
                <TargetActionButton
                  disabled={props.loading}
                  label={selectedSkill?.name ?? 'Skill'}
                  onClick={() => props.onTarget(member.id)}
                />
              )
            : undefined}
        />
      ))}
    </div></section>
  );
}

function isFriendlyTarget(
  member: ExpeditionMemberView,
  activeActorId: string | undefined,
  skill: CombatSkillView | undefined
): boolean {
  if (!skill || skill.targeting.side === 'enemy') return false;
  if (skill.targeting.livingOnly && member.health <= 0) return false;
  if (skill.targeting.side === 'self') return member.id === activeActorId;
  return skill.targeting.canTargetSelf || member.id !== activeActorId;
}

function Combat(props: {
  expedition: ExpeditionView;
  activeActorId?: string | undefined;
  health?: Record<string, number> | undefined;
  loading: boolean;
  playbackActions?: CombatActionView[] | undefined;
  onDetails: (details: CombatantDetails) => void;
  selectedSkillId?: string | undefined;
  act: (action: CombatActionRequest) => void;
}) {
  if (props.expedition.stage.kind !== 'combat') return null;
  const combat = props.expedition.stage.combat;
  const actor = combat.combatants.find(
    (unit) => unit.id === combat.currentActorId
  );
  const actingCombatant = combat.combatants.find(
    (unit) => unit.id === props.activeActorId
  );
  const enemies = combat.combatants.filter((unit) => unit.side === 'enemy');
  const selectedSkill = combat.skills.find(
    (skill) => skill.id === props.selectedSkillId
  );
  const targetsEnemies =
    !selectedSkill || selectedSkill.targeting.side === 'enemy';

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
              targetAction={targetsEnemies &&
                (props.health?.[target.id] ?? target.health) > 0
                ? (
                    <TargetActionButton
                      disabled={props.loading}
                      label={selectedSkill?.name ?? 'Attack'}
                      onClick={() => useAction(target.id)}
                    />
                  )
                : undefined}
            />
          </article>
        ))}
      </section>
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

function ActionButtons(props: {
  skills: CombatSkillView[];
  selectedSkillId?: string | undefined;
  loading: boolean;
  onSelect: (skillId: string | undefined) => void;
}) {
  return (
    <div className="card-actions" aria-label="Combat actions">
      <button
        aria-label="Basic Attack"
        className={`action-icon-button ${props.selectedSkillId === undefined ? 'selected' : ''}`}
        data-tooltip="Basic Attack"
        disabled={props.loading}
        onClick={() => props.onSelect(undefined)}
        title="Basic Attack"
        type="button"
      >
        <ActionIcon iconKey="attack" />
      </button>
      {props.skills.map((skill) => (
        <button
          aria-label={skill.name}
          className={`action-icon-button ${props.selectedSkillId === skill.id ? 'selected' : ''}`}
          data-tooltip={skill.name}
          disabled={props.loading || skill.cooldownRemaining > 0}
          key={skill.id}
          onClick={() => props.onSelect(skill.id)}
          title={skill.name}
          type="button"
        >
          <ActionIcon iconKey={skill.iconKey} />
          {skill.cooldownRemaining > 0 && (
            <span className="cooldown-badge">{skill.cooldownRemaining}</span>
          )}
        </button>
      ))}
    </div>
  );
}

function ActionIcon(props: {
  iconKey: 'attack' | CombatSkillView['iconKey'];
}) {
  if (props.iconKey === 'heal') {
    return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" /></svg>;
  }
  if (props.iconKey === 'shield') {
    return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2 20 5v6c0 5.2-3.4 9.2-8 11-4.6-1.8-8-5.8-8-11V5zm0 3.2L7 7v4c0 3.5 2 6.4 5 7.9 3-1.5 5-4.4 5-7.9V7z" /></svg>;
  }
  if (props.iconKey === 'dagger') {
    return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m18.5 2-8.2 8.2 3.5 3.5L22 5.5V2zM8.9 11.6 6.5 14l-2-2L3 13.5l2 2L2 18.5 5.5 22l3-3 2 2 1.5-1.5-2-2 2.4-2.4z" /></svg>;
  }
  if (props.iconKey === 'slash') {
    return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.5 2 22 3.5 5 20.5 2 22l1.5-3z" /><path d="m4 4 16 16" fill="none" stroke="currentColor" strokeWidth="2" /></svg>;
  }
  if (props.iconKey === 'spark') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 5 14h6l-1 8 9-13h-6V2Z" /></svg>;
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m7 3 2-1 3 7 3-7 2 1-3 8 5 5-1.5 1.5-5-4.5-5 4.5L6 16l5-5z" /></svg>;
}

function Combatant(props: {
  combatant: CombatantView;
  health: number;
  active?: boolean;
  actionControls?: ReactNode | undefined;
  equipment?: EquipmentSlotView[] | undefined;
  onDetails: () => void;
  targetAction?: ReactNode | undefined;
}) {
  const { combatant, health } = props;
  const percent = Math.max(0, Math.round((health / combatant.maxHealth) * 100));
  const mainHand = props.equipment?.find((item) => item.slot === 'mainHand');
  const secondary = props.equipment?.find((item) => item.slot === 'secondary');
  return (
    <article className={`combatant-card ${health === 0 ? 'downed' : ''} ${props.active ? 'active-turn' : ''}`}>
      <div className="combatant-heading">
        <strong>{combatant.name}</strong>
        <span>{health}/{combatant.maxHealth} HP</span>
        <button
          aria-label={`View ${combatant.name} details`}
          className="details-button"
          onClick={props.onDetails}
          type="button"
        >
          !
        </button>
      </div>
      <div className="health-track"><div className="health-fill" style={{ width: `${percent}%` }} /></div>
      {props.equipment && (
        <div className="hand-equipment">
          <span>Main: {mainHand?.item?.name ?? 'Empty'}</span>
          <span>Secondary: {secondary?.item?.name ?? 'Empty'}</span>
        </div>
      )}
      {props.actionControls}
      {props.targetAction}
    </article>
  );
}

function TargetActionButton(props: {
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="target-action-button"
      disabled={props.disabled}
      onClick={props.onClick}
      type="button"
    >
      {props.label}
    </button>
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

async function readPreparation(response: Response): Promise<PreparationView> {
  const body = (await response.json()) as PreparationView | ApiErrorResponse;
  if (!response.ok || 'message' in body) {
    throw new Error('message' in body ? body.message : 'Request failed.');
  }
  return body;
}

async function readWorld(response: Response): Promise<WorldView> {
  const body = (await response.json()) as WorldView | ApiErrorResponse;
  if (!response.ok || 'message' in body) {
    throw new Error('message' in body ? body.message : 'Request failed.');
  }
  return body;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to update the expedition.';
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
