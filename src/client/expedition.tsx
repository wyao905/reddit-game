import './index.css';
import './fantasy-theme.css';

import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { combatBuffs } from '../shared/auto-combat-buffs.js';
import type { AutoCombatAction } from '../shared/auto-combat.js';
import type { ApiErrorResponse, AttributeAllocationRequest, EquipmentLoadoutRequest, EquipmentRewardResolutionRequest,
  ExpeditionView, FactionContributionRequest, FactionContributionResponse, FactionWorksView, PreparationView,
  ShopVisitView,
  VaultDepositRequest, VaultDepositResponse, VaultStatusView, VaultWithdrawalRequest, VaultView,
  WorldView } from '../shared/api.js';
import type { BattlefieldControl, BattlefieldScene } from './auto-battlefield.js';
import { ExpeditionResults } from './expedition-results.js';
import { PreparationScreen } from './preparation.js';
import { GameHeader } from './game-header.js';
import { FactionWorksScreen } from './faction-works.js';
import { ShopScreen } from './shop.js';
import { VaultScreen } from './vault.js';
import { AreaSelectionScreen, MainMenu } from './menu.js';
import { destinationAfterPlay, destinationAfterResults } from './navigation.js';

type Screen = 'title' | 'loading' | 'menu' | 'works' | 'shop' | 'building' | 'areas' | 'squad' | 'vault' | 'discoveries' | 'expedition';
type SquadOrigin = 'menu' | 'areas';

function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [world, setWorld] = useState<WorldView>();
  const [preparation, setPreparation] = useState<PreparationView>();
  const [vault, setVault] = useState<VaultView>();
  const [vaultStatus, setVaultStatus] = useState<VaultStatusView>();
  const [works, setWorks] = useState<FactionWorksView>();
  const [shop, setShop] = useState<ShopVisitView>();
  const shopActionInFlight = useRef(false);
  const [buildingId, setBuildingId] = useState<'archive' | 'marketplace'>('archive');
  const [discoveryOrigin, setDiscoveryOrigin] = useState<'menu' | 'building'>('menu');
  const [discoveryList, setDiscoveryList] = useState<Array<{ id: string; name: string; description: string; found: boolean }>>([]);
  const [contributionMessage, setContributionMessage] = useState<string>();
  const pendingContribution = useRef<FactionContributionRequest | undefined>(undefined);
  const [expedition, setExpedition] = useState<ExpeditionView>();
  const [selectedAreaId, setSelectedAreaId] = useState<string>();
  const [squadOrigin, setSquadOrigin] = useState<SquadOrigin>('menu');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmAbort, setConfirmAbort] = useState(false);

  async function request<T>(url: string, method = 'GET', body?: object): Promise<T> {
    const response = await fetch(url, { method,
      ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    const result = await response.json() as T | ApiErrorResponse;
    if (!response.ok || (result && typeof result === 'object' && 'message' in result)) {
      throw new Error(result && typeof result === 'object' && 'message' in result ? result.message : 'Request failed.');
    }
    return result as T;
  }

  async function run(action: () => Promise<void>): Promise<void> {
    setLoading(true); setError(undefined);
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to update the expedition.'); }
    finally { setLoading(false); }
  }

  function play(): void {
    setScreen('loading');
    void run(async () => {
      const [nextWorld, nextPreparation] = await Promise.all([
        request<WorldView>('/api/world'), request<PreparationView>('/api/equipment'),
      ]);
      setWorld(nextWorld); setPreparation(nextPreparation);
      const current = await fetch('/api/expeditions/current', { method: 'POST' });
      if (current.status === 404) {
        setScreen(destinationAfterPlay());
      } else {
        const next = await current.json() as ExpeditionView | ApiErrorResponse;
        if (!current.ok || 'message' in next) throw new Error('message' in next ? next.message : 'Unable to load expedition.');
        setExpedition(next);
        setScreen(destinationAfterPlay(next));
      }
    });
  }

  function openSquad(origin: SquadOrigin): void {
    void run(async () => {
      const [nextPreparation, nextVaultStatus] = await Promise.all([
        request<PreparationView>('/api/equipment'), request<VaultStatusView>('/api/vault/status'),
      ]);
      setPreparation(nextPreparation);
      setVaultStatus(nextVaultStatus);
      setSquadOrigin(origin); setScreen('squad');
    });
  }

  function openAreas(): void {
    void run(async () => {
      setWorld(await request<WorldView>('/api/world'));
      setSelectedAreaId(undefined); setScreen('areas');
    });
  }

  function openVault(): void {
    void run(async () => {
      setVault(await request<VaultView>('/api/vault'));
      setScreen('vault');
    });
  }

  function withdrawVaultItem(instanceId: string): void {
    if (!vault || loading) return;
    void run(async () => setVault(await request<VaultView>('/api/vault/withdraw', 'POST', {
      instanceId, vaultRevision: vault.vaultRevision,
      equipmentRevision: vault.equipmentRevision,
    } satisfies VaultWithdrawalRequest)));
  }

  function sendToVault(instanceIds: string[]): void {
    if (!preparation || !vaultStatus || loading) return;
    void run(async () => {
      const result = await request<VaultDepositResponse>('/api/vault/deposit', 'POST', {
        instanceIds, equipmentRevision: preparation.revision, vaultRevision: vaultStatus.revision,
      } satisfies VaultDepositRequest);
      setPreparation(result.preparation);
      setVaultStatus({ ...vaultStatus, stored: vaultStatus.stored + instanceIds.length,
        revision: result.vaultRevision });
    });
  }

  function openWorks(): void {
    void run(async () => {
      setWorks(await request<FactionWorksView>('/api/settlement'));
      setContributionMessage(undefined);
      setScreen('works');
    });
  }

  const shopStorageKey = 'veiled-frontier:shop-visit';
  function currentShopVisit(): { shopId: ShopVisitView['shopId']; visitId: string } | undefined {
    try { const stored = sessionStorage.getItem(shopStorageKey);
      return stored ? JSON.parse(stored) as { shopId: ShopVisitView['shopId']; visitId: string } : undefined;
    } catch { return undefined; }
  }

  async function loadShop(shopId: ShopVisitView['shopId']): Promise<void> {
      const existing = currentShopVisit();
      const visitId = existing?.shopId === shopId ? existing.visitId : crypto.randomUUID();
      const next = await request<ShopVisitView>('/api/shop/open', 'POST', { shopId, visitId });
      try { sessionStorage.setItem(shopStorageKey, JSON.stringify({ shopId, visitId })); } catch { /* Visit stays active in memory. */ }
      setShop(next);
      setScreen('shop');
  }

  function openShop(shopId: ShopVisitView['shopId']): void {
    void run(() => loadShop(shopId));
  }

  function closeShop(destination: 'works' | 'title'): void {
    const visit = currentShopVisit();
    try { sessionStorage.removeItem(shopStorageKey); } catch { /* No browser storage. */ }
    setShop(undefined);
    if (visit) void request<{ closed: boolean }>('/api/shop/close', 'POST', { visitId: visit.visitId })
      .catch(() => { /* The server expiry also clears abandoned visits. */ });
    if (destination === 'works') openWorks();
    else setScreen('title');
  }

  function openBuilding(id: string): void {
    if (/^(armourer|tailor|weaponsmith|spellforge)-1$/.test(id)) {
      openShop(id.replace(/-1$/, '') as ShopVisitView['shopId']);
    } else if (id === 'vault') openVault();
    else if (id === 'marketplace' || id === 'archive') {
      setBuildingId(id); setScreen('building');
    }
  }

  function shopAction(action: 'buy' | 'sell' | 'buyback' | 'reorder', itemId?: string,
    inventoryOrder?: string[]): void {
    if (!shop || loading || shopActionInFlight.current) return;
    const visit = currentShopVisit();
    if (!visit) { setError('Shop visit expired. Reopen the shop.'); return; }
    shopActionInFlight.current = true;
    void run(async () => {
      try {
        const next = await request<ShopVisitView>('/api/shop/action', 'POST', {
          visitId: visit.visitId, action, itemId, inventoryOrder,
          equipmentRevision: shop.equipmentRevision, progressionRevision: shop.progressionRevision,
        });
        setShop(next);
        setWorks((current) => current && { ...current, crowns: next.crowns,
          progressionRevision: next.progressionRevision, equipmentRevision: next.equipmentRevision });
      } finally { shopActionInFlight.current = false; }
    });
  }

  function openDiscoveries(origin: 'menu' | 'building' = 'menu'): void {
    void run(async () => {
      setDiscoveryList(await request<typeof discoveryList>('/api/discoveries'));
      setDiscoveryOrigin(origin);
      setScreen('discoveries');
    });
  }

  function refreshWorks(): void {
    void run(async () => setWorks(await request<FactionWorksView>('/api/settlement')));
  }

  function contribute(initiativeId: string, requestedCrowns: number): void {
    if (!works || loading) return;
    const previous = pendingContribution.current;
    const command: FactionContributionRequest = previous &&
      previous.initiativeId === initiativeId && previous.requestedCrowns === requestedCrowns &&
      previous.progressionRevision === works.progressionRevision
      ? previous
      : { initiativeId, requestedCrowns, progressionRevision: works.progressionRevision,
          requestId: globalThis.crypto.randomUUID() };
    pendingContribution.current = command;
    void run(async () => {
      const result = await request<FactionContributionResponse>('/api/settlement/fund', 'POST', command);
      pendingContribution.current = undefined;
      setWorks(result.works);
      setWorld(await request<WorldView>('/api/world'));
      setContributionMessage(`Contributed ${result.chargedCrowns} Crowns.`);
      const funded = result.works.initiatives.find((entry) => entry.id === initiativeId);
      if (screen === 'shop' && shop) {
        const visit = currentShopVisit();
        if (visit) setShop(await request<ShopVisitView>('/api/shop/open', 'POST', visit));
      } else if (funded?.kind === 'building' && funded.contributedCrowns >= funded.targetCrowns) {
        if (/^(armourer|tailor|weaponsmith|spellforge)-1$/.test(initiativeId)) {
          await loadShop(initiativeId.replace(/-1$/, '') as ShopVisitView['shopId']);
        } else if (initiativeId === 'vault') {
          setVault(await request<VaultView>('/api/vault')); setScreen('vault');
        } else if (initiativeId === 'archive' || initiativeId === 'marketplace') {
          setBuildingId(initiativeId); setScreen('building');
        }
      }
    });
  }

  function startExpedition(areaId: string, kind: 'normal' | 'boss' = 'normal'): void {
    void run(async () => {
      setExpedition(await request<ExpeditionView>('/api/expeditions/start', 'POST', { areaId, kind }));
      setScreen('expedition');
    });
  }

  function abortExpedition(): void {
    if (loading) return;
    void run(async () => {
      await request<{ aborted: boolean }>('/api/expeditions/abort', 'POST');
      setExpedition(undefined);
      setConfirmAbort(false);
      setSelectedAreaId(undefined);
      setScreen('areas');
      setWorld(await request<WorldView>('/api/world'));
    });
  }

  function updateEquipment(body: EquipmentLoadoutRequest): void {
    void run(async () => setPreparation(await request<PreparationView>('/api/equipment/loadout', 'PUT', body)));
  }

  function updateAttributes(body: AttributeAllocationRequest): void {
    void run(async () => setPreparation(await request<PreparationView>('/api/squad/attributes', 'PUT', body)));
  }

  function renameMember(memberId: string, name: string, revision: number): void {
    void run(async () => setPreparation(await request<PreparationView>('/api/squad/member/name', 'PUT', {
      memberId, name, revision,
    })));
  }

  function updateExpedition(path: string, body: object): void {
    void run(async () => setExpedition(await request<ExpeditionView>(path, 'POST', body)));
  }

  function closeResults(): void {
    void run(async () => {
      await request<{ closed: boolean }>('/api/expeditions/results/close', 'POST');
      setScreen(destinationAfterResults());
    });
  }

  function resolveResults(body: EquipmentRewardResolutionRequest): void {
    void run(async () => {
      setPreparation(await request<PreparationView>('/api/expeditions/rewards/resolve', 'POST', body));
      setScreen(destinationAfterResults());
    });
  }

  function renderScreen() {
  if (screen === 'title') return <main className="game-shell title-screen"><h1>Veiled Frontier</h1>
    <p>Beyond the known world, a secret waits.</p><div aria-hidden="true" className="title-landscape" />
    <button onClick={play} type="button">Play</button>{error && <p role="alert" className="error">{error}</p>}</main>;
  if (screen === 'loading') return <main className="game-shell"><h1>Loading</h1><p>Preparing your expedition…</p>{error && <p role="alert" className="error">{error}</p>}</main>;
  if (screen === 'menu' && world) return <MainMenu world={world} loading={loading} error={error}
    onSquad={() => openSquad('menu')} onAreas={openAreas} onWorks={openWorks}
    onDiscoveries={() => openDiscoveries()} />;
  if (screen === 'discoveries') return <main className="game-shell"><header><h1>Discoveries</h1>
    <button onClick={() => setScreen(discoveryOrigin)} type="button">Back</button></header>
    <div className="area-card-list">{discoveryList.map((item) => <section className="area-card" key={item.id}>
      <span className="discovery-tile" title={item.found ? item.name : 'Undiscovered'}>{item.found ? '✦' : '?'}</span>
      <h2>{item.found ? item.name : '???'}</h2><p>{item.found ? item.description : 'Undiscovered'}</p>
    </section>)}</div></main>;
  if (screen === 'works' && works) return <FactionWorksScreen works={works} loading={loading}
    error={error} message={contributionMessage} onContribute={contribute} onRefresh={refreshWorks}
    onOpenBuilding={openBuilding} onBack={() => setScreen('menu')} />;
  if (screen === 'shop' && shop) return <ShopScreen shop={shop} loading={loading} error={error}
    onAction={shopAction} onFund={contribute} onBack={() => closeShop('works')} />;
  if (screen === 'building') return <main className="game-shell"><header><div>
    <p className="eyebrow">Vanguard Settlement</p><h1>{buildingId === 'archive' ? 'Archive' : 'Marketplace'}</h1>
    </div><button onClick={() => setScreen('works')} type="button">Back</button></header>
    {buildingId === 'archive' ? <><p>The Vanguard keeps a record of strange finds from the frontier.</p>
      <p>Curious artifacts wait to be discovered.</p>
      <button onClick={() => openDiscoveries('building')} type="button">View Discoveries</button></>
      : <><p>Trade routes bring better prices to the settlement.</p>
        <p>Shop goods cost 5% less, sold equipment earns 5% more, and expedition rewards can be sold.</p></>}
    </main>;
  if (screen === 'areas' && world) return <AreaSelectionScreen world={world} selectedAreaId={selectedAreaId}
    loading={loading} error={error} onSelect={setSelectedAreaId} onStart={startExpedition}
    onPrepare={() => openSquad('areas')} onBack={() => setScreen('menu')} />;
  if (screen === 'vault' && vault) return <VaultScreen vault={vault} loading={loading}
    error={error} onWithdraw={withdrawVaultItem} onBack={() => setScreen('works')} />;
  if (screen === 'squad' && preparation && vaultStatus) {
    const area = world?.areas.find((entry) => entry.id === selectedAreaId);
    return <PreparationScreen preparation={preparation} areaName={squadOrigin === 'areas' ? area?.name : undefined}
      loading={loading} error={error} onSave={updateEquipment}
      onSaveAttributes={updateAttributes}
      vaultStatus={vaultStatus} onSendToVault={sendToVault}
      onRename={renameMember}
      onBack={() => setScreen(squadOrigin)} />;
  }
  if (screen !== 'expedition' || !expedition) return <main className="game-shell"><h1>Unable to load the game</h1>{error && <p role="alert">{error}</p>}</main>;

  const stage = expedition.stage;
  const sceneFight = 'fight' in stage ? stage.fight : undefined;
  const areaId = expedition.areaId ?? 'argent-frontier';
  const battlefieldScene: BattlefieldScene = sceneFight
    ? { kind: 'fight', fight: sceneFight, areaId }
    : { kind: 'idle', units: expedition.squad, areaId };
  const sceneKey = sceneFight ? `combat-${areaId}-${expedition.position}` : `idle-${areaId}-${expedition.position}-${stage.kind}`;
  return <main className="game-shell">
    <header><div><h1>Expedition</h1></div>
      <div className="header-controls"><span>Encounter {expedition.position} / {expedition.encounterCount}</span>
        {stage.kind !== 'complete' && <button disabled={loading} onClick={() => setConfirmAbort(true)} type="button">Abandon expedition</button>}</div></header>
    <div className="expedition-progress" aria-label="Expedition progress">
      {Array.from({ length: expedition.encounterCount }, (_, index) => <span key={index}
        className={index + 1 < expedition.position ? 'completed' : index + 1 === expedition.position ? 'current' : ''}>{index + 1}</span>)}
    </div>
    {stage.kind !== 'complete' && !sceneFight && <div className="expedition-health" aria-label="Squad health">
      {expedition.squad.map((member) => <span key={member.id}>{member.name}: {member.health}/{member.maxHealth} HP</span>)}
    </div>}
    <div className="expedition-scene">
    <AutoBattle key={sceneKey} scene={battlefieldScene} sceneKey={sceneKey}
      playback={stage.kind === 'auto-combat'} error={error}
      onContinue={() => updateExpedition('/api/expeditions/advance', { position: expedition.position })}
      pauseAdvance={confirmAbort} loading={loading} />
    {stage.kind !== 'auto-combat' && <div className={`expedition-scene-overlay ${stage.kind === 'complete' ? '' : 'choice-overlay'}`}>
    {stage.kind === 'event' && <section className="story-card expedition-choice-card"><p className="eyebrow">Event</p><h2>{stage.title}</h2><p>{stage.description}</p>
      <div className="choice-list">{stage.options.map((option) => <button key={option.action} disabled={loading}
        onClick={() => updateExpedition('/api/expeditions/action', { position: expedition.position, action: option.action })} type="button">
        <strong>{option.label}</strong><span>{option.description}</span></button>)}</div></section>}
    {stage.kind === 'summary' && <section className="story-card summary-card expedition-choice-card"><p className="eyebrow">Encounter summary</p><h2>{stage.title}</h2>
      <p>{stage.description}</p><ul>{stage.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
      <button disabled={loading} onClick={() => updateExpedition('/api/expeditions/advance', { position: expedition.position })} type="button">
        {expedition.status !== 'active' || expedition.position === expedition.encounterCount ? 'See results' : 'Continue'}
      </button></section>}
    {stage.kind === 'choose' && <section className="auto-combat-upgrades expedition-choice-card">{sceneFight && <p className="eyebrow">Victory</p>}
      {stage.summary && <><h2>{stage.summary.title}</h2><p>{stage.summary.description}</p>
        <p className="expedition-outcome-details">{stage.summary.details.join(' · ')}</p></>}
      <h3>Choose one upgrade</h3><div className="auto-combat-upgrade-grid">
      {stage.offers.map((id) => { const rank = (stage.buffs[id] ?? 0) + 1;
        return <button disabled={loading} key={id} onClick={() => updateExpedition('/api/expeditions/choose', { position: expedition.position, buffId: id })} type="button">
          <strong>{combatBuffs[id].name} · Rank {rank}</strong><span>{combatBuffs[id].description(rank)}</span></button>; })}
    </div></section>}
    {stage.kind === 'complete' && <ExpeditionResults stage={stage} status={expedition.status} loading={loading}
      onContinue={closeResults} onResolve={resolveResults} />}
    </div>}
    </div>
    {confirmAbort && stage.kind !== 'complete' && <div className="modal-backdrop"><section aria-labelledby="abort-title" aria-modal="true" className="details-modal abort-modal" role="dialog">
      <h2 id="abort-title">Abandon expedition?</h2>
      <p>This run will end. You will receive no rewards and lose all Crowns and XP earned during it. Abandoning does not use a daily expedition.</p>
      <div className="abort-actions"><button disabled={loading} onClick={() => setConfirmAbort(false)} type="button">Keep exploring</button>
        <button disabled={loading} onClick={abortExpedition} type="button">Abandon expedition</button></div>
    </section></div>}
    {error && <p role="alert" className="error">{error}</p>}
  </main>;
  }

  return <>
    {screen !== 'title' && <GameHeader busy={loading}
      onExit={() => { setError(undefined); if (screen === 'shop') closeShop('title'); else setScreen('title'); }} onError={setError} />}
    {renderScreen()}
  </>;
}

function AutoBattle(props: { scene: BattlefieldScene; sceneKey: string; playback: boolean;
  pauseAdvance: boolean; loading: boolean; error?: string | undefined; onContinue: () => void }) {
  const [done, setDone] = useState(false);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const [recent, setRecent] = useState<AutoCombatAction[]>([]);
  const skipRequested = useRef(false);
  const element = useRef<HTMLDivElement>(null);
  const control = useRef<BattlefieldControl | null>(null);
  const continued = useRef(false);
  const continueRef = useRef(props.onContinue);
  continueRef.current = props.onContinue;
  useEffect(() => {
    if (done && props.playback && !props.pauseAdvance && !props.loading && !props.error && !playbackFailed && !continued.current) {
      continued.current = true;
      continueRef.current();
    }
  }, [done, props.playback, props.pauseAdvance, props.loading, props.error, playbackFailed]);
  useEffect(() => {
    if (!element.current) return;
    let active = true;
    void import('./auto-battlefield.js').then(({ mountAutoCombatBattlefield }) =>
      mountAutoCombatBattlefield(element.current!, props.scene,
        (action) => { if (active && props.playback) setRecent((current) => [...current.slice(-3), action]); },
        () => { if (active) setDone(true); }
      )).then((mounted) => { if (active) { control.current = mounted;
        if (props.scene.kind === 'fight' && (skipRequested.current || !props.playback)) mounted.skip();
      } else mounted.destroy(); })
      .catch(() => { if (active) { setDone(true); setPlaybackFailed(true); } });
    return () => { active = false; control.current?.destroy(); control.current = null; };
  }, [props.sceneKey]);
  const fight = props.scene.kind === 'fight' ? props.scene.fight : undefined;
  return <section className="auto-combat-screen">
    {fight && <div className="auto-combat-status"><strong>{fight.name}</strong>
      <span>{done ? fight.result === 'victory' ? 'Victory' : fight.result === 'timeout' ? 'Time ran out' : 'Squad defeated' : 'Combat in progress…'}</span></div>}
    <div className="auto-combat-battlefield" ref={element} aria-label="Animated expedition battlefield" />
    {fight && <><div className="auto-combat-playback-controls"><span>{done ? `${(fight.duration / 1000).toFixed(1)}s` : 'Combat in progress…'}</span>
      {props.playback && !done && !playbackFailed && <button onClick={() => {
        skipRequested.current = true;
        control.current?.skip();
      }} type="button">Skip</button>}</div>
    <ol className="auto-combat-log" aria-live="polite">{recent.map((action, index) => <li key={`${action.at}-${index}`}>
      {fight.units.find((unit) => unit.id === action.actorId)?.name ?? action.label} → {fight.units.find((unit) => unit.id === action.targetId)?.name ?? action.targetId}: {action.effect === 'taunt' ? 'taunt' : `${action.effect === 'heal' ? '+' : '-'}${action.amount}`}
    </li>)}</ol></>}
    {props.playback && done && !props.loading && (props.error || playbackFailed) &&
      <button onClick={props.onContinue} type="button">Continue</button>}
  </section>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
