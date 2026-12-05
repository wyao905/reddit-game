import express from 'express';
import type { UiResponse } from '@devvit/web/shared';
import {
  context,
  createServer,
  getServerPort,
  reddit,
  redis,
  settings,
} from '@devvit/web/server';
import { randomInt, randomUUID } from 'node:crypto';
import {
  advanceAutoExpedition,
  acknowledgeExpeditionResults,
  chooseExpeditionBuff,
  createAutoExpeditionSession,
  migrateAutoExpeditionSession,
  resolveExpeditionEvent,
  type AutoExpeditionSession,
} from '../game/expedition/session.js';
import { prototypeEventRegistry } from '../game/expedition/events/registry.js';
import { prototypeEquipmentDropArea } from '../game/expedition/prototype-content.js';
import { prototypeSquad } from '../game/combat/fixtures.js';
import {
  createDefinitionLoadoutSnapshot,
  createStarterEquipmentProfile,
  highestEquippedItemLevel,
  migrateEquipmentProfile,
  replaceLoadouts,
  type EquipmentProfile,
  type InstanceLoadout,
} from '../game/equipment/profile.js';
import { prototypeEquipmentRegistry } from '../game/equipment/registry.js';
import { createVaultProfile, depositVaultItems, parseVaultProfile, resolveRewardsIntoVault, withdrawVaultItem,
  VAULT_CAPACITY, type VaultProfile } from '../game/equipment/vault.js';
import type { EquipmentSlot } from '../game/equipment/types.js';
import {
  createProgressionProfile,
  migrateProgressionProfile,
  chooseFaction,
  renameSquadMember,
  replaceAttributeAllocations,
  type ProgressionProfile,
} from '../game/progression/profile.js';
import {
  grantExpeditionRewards,
  markEquipmentRewardsResolved,
} from '../game/rewards/expedition-grant.js';
import { rollEquipmentDrops } from '../game/rewards/equipment-drop.js';
import { createSeededRandom, deriveSeed } from '../game/random.js';
import { createAutoCombatSquadSnapshot } from '../game/auto-combat/squad.js';
import { AUTO_COMBAT_BUFF_IDS } from '../shared/auto-combat.js';
import { factions, getArea, isFactionId, type FactionId } from '../game/world/areas.js';
import { createFactionProgress, initiativeCompleted, listFactionAreas, migrateFactionProgress,
  type FactionProgress } from '../game/world/access.js';
import { contributeToFaction } from '../game/world/contribution.js';
import type {
  ApiErrorResponse,
  AttributeAllocationRequest,
  EquipmentLoadoutRequest,
  EquipmentRewardResolutionRequest,
  ExpeditionActionRequest,
  ExpeditionAdvanceRequest,
  FactionContributionRequest,
  VaultDepositRequest,
  VaultWithdrawalRequest,
  WorldView,
} from '../shared/api.js';
import { createPreparationView } from './equipment-view.js';
import { createExpeditionView } from './expedition-view.js';
import { createFactionWorksView } from './faction-works-view.js';
import { createVaultView } from './vault-view.js';
import {
  isDevCatalogSubreddit,
  seedDevCatalogInventory,
} from './dev-catalog-profile.js';

const app = express();
app.use(express.json());

app.get('/api/world', async (_request, response) => {
  try {
    const equipment = await loadOrCreateEquipmentProfile();
    const profile = await loadOrCreateProgressionProfile(equipment);
    response.json(await createWorldView(profile));
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/api/faction/choose', async (request, response) => {
  try {
    const factionId: unknown = request.body?.factionId;
    if (!isFactionId(factionId)) throw new Error('Choose a valid faction.');
    const equipment = await loadOrCreateEquipmentProfile();
    await loadOrCreateProgressionProfile(equipment);
    const profileKey = progressionProfileKey();
    const activeKey = expeditionKey();
    const transaction = await redis.watch(profileKey, activeKey);
    try {
      const [storedProfile, storedExpedition, devSwitch] = await Promise.all([
        redis.get(profileKey), redis.get(activeKey), canSwitchFaction(),
      ]);
      if (!storedProfile) throw new Error('Progression profile is missing.');
      const profile = parseProgressionProfile(storedProfile, equipment);
      const active = storedExpedition
        ? migrateAutoExpeditionSession(JSON.parse(storedExpedition))
        : undefined;
      if (active && (active.phase !== 'complete' || !active.resultsAcknowledged || active.pendingEquipmentRewards.length > 0)) {
        throw new Error('Finish the expedition and resolve rewards first.');
      }
      const updated = chooseFaction(profile, factionId, devSwitch);
      await transaction.multi();
      await transaction.set(profileKey, JSON.stringify(updated));
      const result = await transaction.exec();
      if (result.length === 0) throw new Error('Faction changed. Refresh and try again.');
      response.json(await createWorldView(updated));
    } catch (error) {
      try { await transaction.unwatch(); } catch { /* Already closed. */ }
      throw error;
    }
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.get('/api/faction/works', async (_request, response) => {
  try {
    const equipment = await loadOrCreateEquipmentProfile();
    const profile = await loadOrCreateProgressionProfile(equipment);
    if (profile.factionChoice.status !== 'selected') throw new Error('Choose a faction first.');
    const progress = await loadOrCreateFactionProgress(profile.factionChoice.factionId);
    response.json(createFactionWorksView(profile, progress));
  } catch (error) { handleExpeditionError(response, error); }
});

app.post('/api/faction/works/contribute', async (request, response) => {
  try {
    const body = request.body as Partial<FactionContributionRequest>;
    if (!Number.isSafeInteger(body?.progressionRevision) || body.progressionRevision! < 0) {
      throw new Error('Refresh faction works and try again.');
    }
    const equipment = await loadOrCreateEquipmentProfile();
    const initialProfile = await loadOrCreateProgressionProfile(equipment);
    if (initialProfile.factionChoice.status !== 'selected') throw new Error('Choose a faction first.');
    const factionId = initialProfile.factionChoice.factionId;
    await loadOrCreateFactionProgress(factionId);
    const profileKey = progressionProfileKey();
    const progressKey = `faction:progress:${factionId}`;
    const transaction = await redis.watch(profileKey, progressKey);
    try {
      const [storedProfile, storedProgress] = await Promise.all([
        redis.get(profileKey), redis.get(progressKey),
      ]);
      if (!storedProfile || !storedProgress) throw new Error('Faction progress is unavailable.');
      const profile = parseProgressionProfile(storedProfile, equipment);
      const progress = migrateFactionProgress(JSON.parse(storedProgress), factionId);
      const result = contributeToFaction(profile, progress, {
        initiativeId: body.initiativeId as string,
        requestedCrowns: body.requestedCrowns as number,
        requestId: body.requestId as string,
      });
      if (result.duplicate) {
        await transaction.unwatch();
        response.json({ works: createFactionWorksView(profile, progress), chargedCrowns: result.chargedCrowns });
        return;
      }
      if (profile.revision !== body.progressionRevision) throw new Error('Squad changed. Refresh and try again.');
      await transaction.multi();
      await transaction.set(profileKey, JSON.stringify(result.profile));
      await transaction.set(progressKey, JSON.stringify(result.progress));
      const committed = await transaction.exec();
      if (committed.length === 0) throw new Error('Faction funding changed. Refresh and try again.');
      response.json({ works: createFactionWorksView(result.profile, result.progress),
        chargedCrowns: result.chargedCrowns });
    } catch (error) {
      try { await transaction.unwatch(); } catch { /* Already closed. */ }
      throw error;
    }
  } catch (error) { handleExpeditionError(response, error); }
});

app.get('/api/vault', async (_request, response) => {
  try {
    const equipment = await loadOrCreateEquipmentProfile();
    const progression = await loadOrCreateProgressionProfile(equipment);
    if (progression.factionChoice.status !== 'selected') throw new Error('Choose a faction first.');
    const progress = await loadOrCreateFactionProgress(progression.factionChoice.factionId);
    const vault = await loadOrCreateVaultProfile();
    response.json(createVaultView(equipment, vault, initiativeCompleted(progress, 'vault')));
  } catch (error) { handleExpeditionError(response, error); }
});

app.get('/api/vault/status', async (_request, response) => {
  try {
    const equipment = await loadOrCreateEquipmentProfile();
    const progression = await loadOrCreateProgressionProfile(equipment);
    if (progression.factionChoice.status !== 'selected') throw new Error('Choose a faction first.');
    const progress = await loadOrCreateFactionProgress(progression.factionChoice.factionId);
    const vault = await loadOrCreateVaultProfile();
    response.json({ unlocked: initiativeCompleted(progress, 'vault'),
      capacity: VAULT_CAPACITY, stored: vault.items.length, revision: vault.revision });
  } catch (error) { handleExpeditionError(response, error); }
});

app.post('/api/vault/withdraw', async (request, response) => {
  try {
    const body = request.body as Partial<VaultWithdrawalRequest>;
    if (typeof body?.instanceId !== 'string' || !body.instanceId ||
      !Number.isSafeInteger(body.vaultRevision) || !Number.isSafeInteger(body.equipmentRevision)) {
      throw new Error('Choose equipment to withdraw.');
    }
    const updated = await updateVault(body.equipmentRevision!, body.vaultRevision!,
      (equipment, vault) => withdrawVaultItem(equipment, vault, body.instanceId!));
    response.json(createVaultView(updated.equipment, updated.vault, true));
  } catch (error) { handleExpeditionError(response, error); }
});

app.post('/api/vault/deposit', async (request, response) => {
  try {
    const body = request.body as Partial<VaultDepositRequest>;
    if (!Array.isArray(body?.instanceIds) || !Number.isSafeInteger(body.vaultRevision) ||
      !Number.isSafeInteger(body.equipmentRevision)) {
      throw new Error('Choose equipment to send to the Vault.');
    }
    const updated = await updateVault(body.equipmentRevision!, body.vaultRevision!,
      (equipment, vault) => depositVaultItems(equipment, vault, body.instanceIds!));
    const progression = await loadOrCreateProgressionProfile(updated.equipment);
    response.json({ preparation: createPreparationView(updated.equipment, progression),
      vaultRevision: updated.vault.revision });
  } catch (error) { handleExpeditionError(response, error); }
});

app.post('/api/expeditions/current', async (_request, response) => {
  try {
    const session = await loadExpedition();
    if (!session) {
      response.status(404).json({ message: 'No expedition found.' });
      return;
    }

    const equipment = session.phase === 'complete'
      ? await loadOrCreateEquipmentProfile()
      : undefined;
    response.json(await createStoredExpeditionView(session, equipment));
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/api/expeditions/start', async (request, response) => {
  try {
    const areaId: unknown = request.body?.areaId;
    if (typeof areaId !== 'string') throw new Error('Choose an expedition area.');
    const area = getArea(areaId);
    const initialEquipment = await loadOrCreateEquipmentProfile();
    await loadOrCreateProgressionProfile(initialEquipment);
    const activeKey = expeditionKey();
    const progressionKey = progressionProfileKey();
    const equipmentKey = equipmentProfileKey();
    const transaction = await redis.watch(activeKey, progressionKey, equipmentKey);
    try {
      const [storedExpedition, storedProgression, storedEquipment] = await Promise.all([
        redis.get(activeKey), redis.get(progressionKey), redis.get(equipmentKey),
      ]);
      if (!storedProgression) throw new Error('Progression profile is missing.');
      if (!storedEquipment) throw new Error('Equipment profile is missing.');
      const profile = parseEquipmentProfile(storedEquipment);
      const progression = parseProgressionProfile(storedProgression, profile);
      if (progression.factionChoice.status !== 'selected') throw new Error('Choose a faction first.');
      const progress = await loadOrCreateFactionProgress(progression.factionChoice.factionId);
      const access = listFactionAreas(progression, progress).find((entry) => entry.area.id === area.id);
      if (!access?.available) throw new Error('This area is not accessible yet.');
      if (!('planConfig' in area)) throw new Error('This area is not ready for expeditions yet.');
      const existing = storedExpedition
        ? migrateAutoExpeditionSession(JSON.parse(storedExpedition))
        : undefined;
      if (existing && existing.phase !== 'complete') throw new Error('Finish the active expedition first.');
      if (existing && !existing.resultsAcknowledged) throw new Error('Close expedition results first.');
      if (existing && existing.pendingEquipmentRewards.length > 0) throw new Error('Resolve pending equipment rewards first.');
      const session = createAutoExpeditionSession(
        randomInt(0, 2 ** 31),
        prototypeEventRegistry,
        createAutoCombatSquadSnapshot(profile, progression),
        createDefinitionLoadoutSnapshot(profile),
        area
      );
      await transaction.multi();
      await transaction.set(activeKey, JSON.stringify(session));
      const result = await transaction.exec();
      if (result.length === 0) throw new Error('Expedition changed. Refresh and try again.');
      response.json(createExpeditionView(session, profile));
    } catch (error) {
      try { await transaction.unwatch(); } catch { /* Already closed. */ }
      throw error;
    }
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.get('/api/equipment', async (_request, response) => {
  try {
    const equipment = await loadOrCreateEquipmentProfile();
    const progression = await loadOrCreateProgressionProfile(equipment);
    response.json(createPreparationView(equipment, progression));
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.put('/api/squad/member/name', async (request, response) => {
  try {
    const { memberId, name, revision } = request.body ?? {};
    if (typeof memberId !== 'string' || typeof name !== 'string' || !Number.isInteger(revision)) {
      throw new Error('Choose a squad member and a valid name.');
    }
    const equipment = await loadOrCreateEquipmentProfile();
    await loadOrCreateProgressionProfile(equipment);
    const profileKey = progressionProfileKey();
    const activeKey = expeditionKey();
    const transaction = await redis.watch(profileKey, activeKey);
    try {
      const [storedProfile, storedExpedition] = await Promise.all([redis.get(profileKey), redis.get(activeKey)]);
      if (!storedProfile) throw new Error('Progression profile is missing.');
      const current = parseProgressionProfile(storedProfile, equipment);
      if (current.revision !== revision) throw new Error('Squad changed. Refresh and try again.');
      const active = storedExpedition ? migrateAutoExpeditionSession(JSON.parse(storedExpedition)) : undefined;
      if (active && active.phase !== 'complete') throw new Error('Finish the expedition before renaming a squad member.');
      const updated = renameSquadMember(current, memberId, name);
      await transaction.multi();
      await transaction.set(profileKey, JSON.stringify(updated));
      const result = await transaction.exec();
      if (result.length === 0) throw new Error('Squad changed. Refresh and try again.');
      response.json(createPreparationView(equipment, updated));
    } catch (error) {
      try { await transaction.unwatch(); } catch { /* Already closed. */ }
      throw error;
    }
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.put('/api/squad/attributes', async (request, response) => {
  try {
    const body = request.body as Partial<AttributeAllocationRequest>;
    if (!Number.isSafeInteger(body?.revision) || body.revision! < 0 || !Array.isArray(body?.members)) {
      throw new Error('Provide attributes for all three squad members.');
    }
    const equipment = await loadOrCreateEquipmentProfile();
    await loadOrCreateProgressionProfile(equipment);
    const profileKey = progressionProfileKey();
    const activeKey = expeditionKey();
    const transaction = await redis.watch(profileKey, activeKey);
    try {
      const [storedProfile, storedExpedition] = await Promise.all([redis.get(profileKey), redis.get(activeKey)]);
      if (!storedProfile) throw new Error('Progression profile is missing.');
      const current = parseProgressionProfile(storedProfile, equipment);
      const active = storedExpedition ? migrateAutoExpeditionSession(JSON.parse(storedExpedition)) : undefined;
      if (active && active.phase !== 'complete') throw new Error('Finish the expedition before changing attributes.');
      const updated = replaceAttributeAllocations(current, body.members);
      if (updated === current) {
        await transaction.unwatch();
        response.json(createPreparationView(equipment, current));
        return;
      }
      if (current.revision !== body.revision) throw new Error('Squad changed. Refresh and try again.');
      await transaction.multi();
      await transaction.set(profileKey, JSON.stringify(updated));
      const result = await transaction.exec();
      if (result.length === 0) throw new Error('Squad changed. Refresh and try again.');
      response.json(createPreparationView(equipment, updated));
    } catch (error) {
      try { await transaction.unwatch(); } catch { /* Already closed. */ }
      throw error;
    }
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.put('/api/equipment/loadout', async (request, response) => {
  try {
    const body = request.body as Partial<EquipmentLoadoutRequest>;
    const memberIds = prototypeSquad.map((member) => member.id);
    const loadouts = requireCompleteLoadouts(body.members, memberIds);
    const inventoryOrder = requireInventoryOrder(body.inventoryOrder);
    const currentEquipment = await loadOrCreateEquipmentProfile();
    const progression = await loadOrCreateProgressionProfile(currentEquipment);
    const profile = await updateEquipmentProfile(body.revision, (current) =>
      replaceLoadouts(
        current,
        loadouts,
        memberIds,
        prototypeEquipmentRegistry,
        progression.squadLevel,
        inventoryOrder
      )
    );
    response.json(
      createPreparationView(profile, progression)
    );
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/api/expeditions/action', async (request, response) => {
  try {
    const body = request.body as Partial<ExpeditionActionRequest>;
    if (typeof body.action !== 'string') throw new Error('Choose an event option.');
    const updated = await updateExpedition(
      body.position,
      (session) =>
        resolveExpeditionEvent(
          session,
          body.action as string,
          prototypeEventRegistry
        )
    );
    response.json(createExpeditionView(updated));
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/api/expeditions/choose', async (request, response) => {
  try {
    const position: unknown = request.body?.position;
    const buffId: unknown = request.body?.buffId;
    if (typeof buffId !== 'string' || !AUTO_COMBAT_BUFF_IDS.includes(buffId as typeof AUTO_COMBAT_BUFF_IDS[number])) {
      throw new Error('Choose a valid upgrade.');
    }
    const updated = await updateExpedition(position as number,
      (session) => chooseExpeditionBuff(session, buffId as typeof AUTO_COMBAT_BUFF_IDS[number], prototypeEventRegistry));
    response.json(createExpeditionView(updated));
  } catch (error) { handleExpeditionError(response, error); }
});

app.post('/api/expeditions/advance', async (request, response) => {
  try {
    const body = request.body as Partial<ExpeditionAdvanceRequest>;
    const updated = await advanceExpeditionAndGrantRewards(body.position);
    const equipment = updated.phase === 'complete'
      ? await loadOrCreateEquipmentProfile()
      : undefined;
    response.json(await createStoredExpeditionView(updated, equipment));
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/api/expeditions/rewards/resolve', async (request, response) => {
  try {
    const body = request.body as Partial<EquipmentRewardResolutionRequest>;
    const result = await resolvePendingRewards({
      equipmentRevision: requireNonNegativeInteger(
        body.equipmentRevision,
        'Refresh the results screen and try again.'
      ),
      inventoryOrder: requireInstanceIds(body.inventoryOrder, 'Inventory order'),
      trashRewardInstanceIds: requireInstanceIds(
        body.trashRewardInstanceIds,
        'Reward trash selection'
      ),
      trashInventoryInstanceIds: requireInstanceIds(
        body.trashInventoryInstanceIds,
        'Inventory trash selection'
      ),
    });
    const progression = await loadOrCreateProgressionProfile(result.equipment);
    response.json(createPreparationView(result.equipment, progression));
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/api/expeditions/results/close', async (_request, response) => {
  try {
    const key = expeditionKey();
    const transaction = await redis.watch(key);
    try {
      const stored = await redis.get(key);
      if (!stored) throw new Error('Expedition results are missing.');
      const current = migrateAutoExpeditionSession(JSON.parse(stored));
      if (!current) throw new Error('Expedition results are missing.');
      const closed = acknowledgeExpeditionResults(current);
      if (current.resultsAcknowledged) {
        await transaction.unwatch();
        response.json({ closed: true });
        return;
      }
      await transaction.multi();
      await transaction.set(key, JSON.stringify(closed));
      const result = await transaction.exec();
      if (result.length === 0) throw new Error('Expedition changed. Refresh and try again.');
      response.json({ closed: true });
    } catch (error) {
      try { await transaction.unwatch(); } catch { /* Already closed. */ }
      throw error;
    }
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/internal/menu/post-create', async (_request, response) => {
  try {
    const post = await reddit.submitCustomPost({
      title: 'Veiled Frontier — Expedition',
      entry: 'default',
    });

    response.json({
      navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
    } satisfies UiResponse);
  } catch (error) {
    console.error('Failed to create encounter post:', error);
    response.status(400).json({
      showToast: 'Failed to create encounter post',
    } satisfies UiResponse);
  }
});

async function loadExpedition(): Promise<AutoExpeditionSession | undefined> {
  const stored = await redis.get(expeditionKey());
  return stored ? migrateAutoExpeditionSession(JSON.parse(stored)) : undefined;
}

async function canSwitchFaction(): Promise<boolean> {
  if (context.subredditName !== 'veiled_frontier_dev' || !context.userId) return false;
  const devUserId = await settings.get<string>('devRedditUserId');
  return !!devUserId && context.userId === devUserId;
}

async function loadOrCreateFactionProgress(factionId: FactionId): Promise<FactionProgress> {
  const key = `faction:progress:${factionId}`;
  let stored = await redis.get(key);
  if (!stored) {
    await redis.set(key, JSON.stringify(createFactionProgress(factionId)), { nx: true });
    stored = await redis.get(key);
  }
  if (!stored) throw new Error('Faction progress is unavailable.');
  return migrateFactionProgress(JSON.parse(stored), factionId);
}

async function loadOrCreateVaultProfile(): Promise<VaultProfile> {
  const key = vaultProfileKey();
  let stored = await redis.get(key);
  if (!stored) {
    await redis.set(key, JSON.stringify(createVaultProfile()), { nx: true });
    stored = await redis.get(key);
  }
  if (!stored) throw new Error('Vault is unavailable.');
  return parseVaultProfile(JSON.parse(stored));
}

async function updateVault(equipmentRevision: number, vaultRevision: number,
  update: (equipment: EquipmentProfile, vault: VaultProfile) =>
    { equipment: EquipmentProfile; vault: VaultProfile }
): Promise<{ equipment: EquipmentProfile; vault: VaultProfile }> {
  const initialEquipment = await loadOrCreateEquipmentProfile();
  const initialProgression = await loadOrCreateProgressionProfile(initialEquipment);
  if (initialProgression.factionChoice.status !== 'selected') throw new Error('Choose a faction first.');
  const factionId = initialProgression.factionChoice.factionId;
  await loadOrCreateFactionProgress(factionId);
  await loadOrCreateVaultProfile();
  const equipmentKey = equipmentProfileKey();
  const vaultKey = vaultProfileKey();
  const activeKey = expeditionKey();
  const progressionKey = progressionProfileKey();
  const progressKey = `faction:progress:${factionId}`;
  const transaction = await redis.watch(equipmentKey, vaultKey, activeKey, progressionKey, progressKey);
  try {
    const [storedEquipment, storedVault, storedActive, storedProgression, storedProgress] = await Promise.all([
      redis.get(equipmentKey), redis.get(vaultKey), redis.get(activeKey),
      redis.get(progressionKey), redis.get(progressKey),
    ]);
    if (!storedEquipment || !storedVault || !storedProgression || !storedProgress) {
      throw new Error('Vault is unavailable.');
    }
    const equipment = parseEquipmentProfile(storedEquipment);
    const vault = parseVaultProfile(JSON.parse(storedVault));
    const progression = parseProgressionProfile(storedProgression, equipment);
    if (progression.factionChoice.status !== 'selected' || progression.factionChoice.factionId !== factionId ||
      !initiativeCompleted(migrateFactionProgress(JSON.parse(storedProgress), factionId), 'vault')) {
      throw new Error('Your faction has not built the Vault.');
    }
    const active = storedActive ? migrateAutoExpeditionSession(JSON.parse(storedActive)) : undefined;
    if (active && (active.phase !== 'complete' || active.pendingEquipmentRewards.length > 0)) {
      throw new Error('Finish the expedition and resolve rewards first.');
    }
    if (equipment.revision !== equipmentRevision || vault.revision !== vaultRevision) {
      throw new Error('Equipment changed. Refresh and try again.');
    }
    const updated = update(equipment, vault);
    await transaction.multi();
    await transaction.set(equipmentKey, JSON.stringify(updated.equipment));
    await transaction.set(vaultKey, JSON.stringify(updated.vault));
    if ((await transaction.exec()).length === 0) throw new Error('Vault changed. Refresh and try again.');
    return updated;
  } catch (error) {
    try { await transaction.unwatch(); } catch { /* Already closed. */ }
    throw error;
  }
}

async function createStoredExpeditionView(session: AutoExpeditionSession,
  equipment?: EquipmentProfile) {
  if (session.phase !== 'complete' || !equipment) return createExpeditionView(session, equipment);
  const progression = await loadOrCreateProgressionProfile(equipment);
  if (progression.factionChoice.status !== 'selected') return createExpeditionView(session, equipment);
  const progress = await loadOrCreateFactionProgress(progression.factionChoice.factionId);
  if (!initiativeCompleted(progress, 'vault')) return createExpeditionView(session, equipment);
  const vault = await loadOrCreateVaultProfile();
  return createExpeditionView(session, equipment, { capacity: VAULT_CAPACITY, stored: vault.items.length });
}

async function createWorldView(profile: ProgressionProfile): Promise<WorldView> {
  const factionId = profile.factionChoice.status === 'selected'
    ? profile.factionChoice.factionId
    : undefined;
  const progress = factionId ? await loadOrCreateFactionProgress(factionId) : undefined;
  return {
    factionChoice: profile.factionChoice,
    factions: Object.entries(factions).map(([id, faction]) => ({ id, ...faction })),
    areas: progress
      ? listFactionAreas(profile, progress).map(({ area, available, missing }) => ({
          id: area.id, name: area.name, description: area.description,
          levelRange: area.levelRange,
          ...('unlockProjectName' in area ? {
            project: {
              name: area.unlockProjectName,
              percent: Math.floor(100 * (progress.funding[area.unlockProjectId]?.contributedCrowns ?? 0) /
                (progress.funding[area.unlockProjectId]?.targetCrowns ?? 1)),
            },
          } : {}),
          available, playable: 'planConfig' in area, missing,
        }))
      : [],
    canSwitchFaction: await canSwitchFaction(),
  };
}

async function loadOrCreateEquipmentProfile(): Promise<EquipmentProfile> {
  const key = equipmentProfileKey();
  const existing = await redis.get(key);
  if (existing) {
    const parsed = prepareEquipmentProfile(parseEquipmentProfile(existing));
    if (JSON.stringify(parsed) !== existing) {
      await redis.set(key, JSON.stringify(parsed));
    }
    return parsed;
  }

  const starter = prepareEquipmentProfile(createStarterEquipmentProfile());
  await redis.set(key, JSON.stringify(starter), { nx: true });
  const stored = await redis.get(key);
  if (!stored) throw new Error('Unable to create the equipment profile.');
  return parseEquipmentProfile(stored);
}

async function updateEquipmentProfile(
  revision: number | undefined,
  update: (profile: EquipmentProfile) => EquipmentProfile
): Promise<EquipmentProfile> {
  if (revision === undefined || !Number.isSafeInteger(revision) || revision < 0) {
    throw new Error('Refresh the equipment screen and try again.');
  }
  await loadOrCreateEquipmentProfile();
  const profileKey = equipmentProfileKey();
  const activeKey = expeditionKey();
  const transaction = await redis.watch(profileKey, activeKey);
  try {
    const [storedProfile, storedExpedition] = await Promise.all([
      redis.get(profileKey),
      redis.get(activeKey),
    ]);
    if (!storedProfile) throw new Error('Equipment profile is missing.');
    const profile = parseEquipmentProfile(storedProfile);
    if (storedExpedition) {
      const expedition = migrateAutoExpeditionSession(JSON.parse(storedExpedition));
      if (expedition && expedition.phase !== 'complete') {
        throw new Error('Equipment cannot change during an expedition.');
      }
      if (expedition && expedition.pendingEquipmentRewards.length > 0) {
        throw new Error('Resolve pending equipment rewards first.');
      }
    }

    const updated = update(profile);
    if (updated === profile) {
      await transaction.unwatch();
      return profile;
    }
    if (profile.revision !== revision) {
      throw new Error('Equipment changed. Refresh and try again.');
    }
    await transaction.multi();
    await transaction.set(profileKey, JSON.stringify(updated));
    const results = await transaction.exec();
    if (results.length === 0) {
      throw new Error('Equipment changed. Refresh and try again.');
    }
    return updated;
  } catch (error) {
    try {
      await transaction.unwatch();
    } catch {
      // The transaction was already closed by exec or a Redis failure.
    }
    throw error;
  }
}

function parseEquipmentProfile(stored: string): EquipmentProfile {
  return migrateEquipmentProfile(JSON.parse(stored));
}

function prepareEquipmentProfile(
  profile: EquipmentProfile
): EquipmentProfile {
  return isDevCatalogSubreddit(context.subredditName)
    ? seedDevCatalogInventory(profile)
    : profile;
}

async function loadOrCreateProgressionProfile(
  equipment?: EquipmentProfile
): Promise<ProgressionProfile> {
  const key = progressionProfileKey();
  const existing = await redis.get(key);
  if (existing) {
    const profile = equipment ?? await loadOrCreateEquipmentProfile();
    const parsed = parseProgressionProfile(existing, profile);
    if (JSON.stringify(parsed) !== existing) {
      await redis.set(key, JSON.stringify(parsed));
    }
    return parsed;
  }

  const starter = createProgressionProfile();
  await redis.set(key, JSON.stringify(starter), { nx: true });
  const stored = await redis.get(key);
  if (!stored) throw new Error('Unable to create the progression profile.');
  return parseProgressionProfile(
    stored,
    equipment ?? await loadOrCreateEquipmentProfile()
  );
}

function parseProgressionProfile(
  stored: string,
  equipment: EquipmentProfile
): ProgressionProfile {
  return migrateProgressionProfile(
    JSON.parse(stored),
    highestEquippedItemLevel(equipment, prototypeEquipmentRegistry)
  );
}

async function advanceExpeditionAndGrantRewards(
  position: number | undefined
): Promise<AutoExpeditionSession> {
  const equipment = await loadOrCreateEquipmentProfile();
  await loadOrCreateProgressionProfile(equipment);
  const activeKey = expeditionKey();
  const progressionKey = progressionProfileKey();
  const transaction = await redis.watch(activeKey, progressionKey);

  try {
    const [storedExpedition, storedProgression] = await Promise.all([
      redis.get(activeKey),
      redis.get(progressionKey),
    ]);
    if (!storedExpedition) throw new Error('Start an expedition first.');
    if (!storedProgression) throw new Error('Progression profile is missing.');
    const expedition = migrateAutoExpeditionSession(JSON.parse(storedExpedition));
    if (!expedition) throw new Error('The old expedition has ended. Start a new one.');
    if (position !== expedition.currentIndex + 1) {
      throw new Error(
        'The expedition has already advanced. Refresh and try again.'
      );
    }

    const advanced = advanceAutoExpedition(expedition, prototypeEventRegistry);
    const currentProgression = parseProgressionProfile(
      storedProgression,
      equipment
    );
    const rewardResult =
      advanced.phase === 'complete'
        ? grantExpeditionRewards(
            advanced,
            currentProgression,
            createPendingEquipmentRewards(advanced)
          )
        : {
            expedition: advanced,
            progression: currentProgression,
            granted: false,
          };

    await transaction.multi();
    await transaction.set(activeKey, JSON.stringify(rewardResult.expedition));
    if (rewardResult.granted) {
      await transaction.set(
        progressionKey,
        JSON.stringify(rewardResult.progression)
      );
    }
    const results = await transaction.exec();
    if (results.length === 0) {
      throw new Error('The expedition changed. Refresh and try again.');
    }
    return rewardResult.expedition;
  } catch (error) {
    try {
      await transaction.unwatch();
    } catch {
      // The transaction was already closed by exec or a Redis failure.
    }
    throw error;
  }
}

function createPendingEquipmentRewards(
  expedition: AutoExpeditionSession
) {
  if (expedition.rewardsGranted) return [];
  return rollEquipmentDrops(
    {
      expeditionSucceeded: expedition.status === 'success',
      area: expedition.area?.equipmentDrops ?? prototypeEquipmentDropArea,
    },
    createSeededRandom(deriveSeed(expedition.seed, 'equipment-drops')),
    prototypeEquipmentRegistry
  ).map((definitionId) => ({
    instanceId: randomUUID(),
    definitionId,
  }));
}

async function resolvePendingRewards(
  resolution: EquipmentRewardResolutionRequest
): Promise<{ equipment: EquipmentProfile; expedition: AutoExpeditionSession }> {
  const initialEquipment = await loadOrCreateEquipmentProfile();
  const initialProgression = await loadOrCreateProgressionProfile(initialEquipment);
  if (initialProgression.factionChoice.status !== 'selected') throw new Error('Choose a faction first.');
  const factionId = initialProgression.factionChoice.factionId;
  await loadOrCreateFactionProgress(factionId);
  await loadOrCreateVaultProfile();
  const equipmentKey = equipmentProfileKey();
  const activeKey = expeditionKey();
  const vaultKey = vaultProfileKey();
  const progressionKey = progressionProfileKey();
  const progressKey = `faction:progress:${factionId}`;
  const transaction = await redis.watch(equipmentKey, activeKey, vaultKey, progressionKey, progressKey);
  try {
    const [storedEquipment, storedExpedition, storedVault, storedProgression, storedProgress] = await Promise.all([
      redis.get(equipmentKey), redis.get(activeKey), redis.get(vaultKey),
      redis.get(progressionKey), redis.get(progressKey),
    ]);
    if (!storedEquipment || !storedVault || !storedProgression || !storedProgress) {
      throw new Error('Equipment or Vault is missing.');
    }
    if (!storedExpedition) throw new Error('Expedition results are missing.');

    const equipment = parseEquipmentProfile(storedEquipment);
    const vault = parseVaultProfile(JSON.parse(storedVault));
    const progression = parseProgressionProfile(storedProgression, equipment);
    if (progression.factionChoice.status !== 'selected' || progression.factionChoice.factionId !== factionId) {
      throw new Error('Faction changed. Refresh the results screen.');
    }
    const progress = migrateFactionProgress(JSON.parse(storedProgress), factionId);
    const expedition = migrateAutoExpeditionSession(JSON.parse(storedExpedition));
    if (!expedition) throw new Error('Expedition results are missing.');
    if (equipment.revision !== resolution.equipmentRevision) {
      throw new Error('Equipment changed. Refresh the results screen.');
    }
    const resolved = resolveRewardsIntoVault(
      equipment,
      vault,
      expedition.pendingEquipmentRewards,
      resolution,
      initiativeCompleted(progress, 'vault')
    );
    const updatedExpedition = markEquipmentRewardsResolved(expedition);

    await transaction.multi();
    await transaction.set(equipmentKey, JSON.stringify(resolved.equipment));
    await transaction.set(activeKey, JSON.stringify(updatedExpedition));
    if (resolved.vault !== vault) await transaction.set(vaultKey, JSON.stringify(resolved.vault));
    const results = await transaction.exec();
    if (results.length === 0) {
      throw new Error('Rewards changed. Refresh and try again.');
    }
    return { equipment: resolved.equipment, expedition: updatedExpedition };
  } catch (error) {
    try {
      await transaction.unwatch();
    } catch {
      // The transaction was already closed by exec or a Redis failure.
    }
    throw error;
  }
}

async function updateExpedition(
  position: number | undefined,
  update: (session: AutoExpeditionSession) => AutoExpeditionSession
): Promise<AutoExpeditionSession> {
  const key = expeditionKey();
  const transaction = await redis.watch(key);

  try {
    const stored = await redis.get(key);
    if (!stored) throw new Error('Start an expedition first.');
    const session = migrateAutoExpeditionSession(JSON.parse(stored));
    if (!session) throw new Error('The old expedition has ended. Start a new one.');
    if (position !== session.currentIndex + 1) {
      throw new Error(
        'The expedition has already advanced. Refresh and try again.'
      );
    }

    const updated = update(session);
    await transaction.multi();
    await transaction.set(key, JSON.stringify(updated));
    const results = await transaction.exec();
    if (results.length === 0) {
      throw new Error('The expedition changed. Refresh and try again.');
    }
    return updated;
  } catch (error) {
    try {
      await transaction.unwatch();
    } catch {
      // The transaction was already closed by exec or a Redis failure.
    }
    throw error;
  }
}

function expeditionKey(): string {
  if (!context.userId) throw new Error('Sign in to play an expedition.');
  return `expedition:active:${context.userId}`;
}

function equipmentProfileKey(): string {
  if (!context.userId) throw new Error('Sign in to manage equipment.');
  return `equipment:profile:${context.userId}`;
}

function vaultProfileKey(): string {
  if (!context.userId) throw new Error('Sign in to access the Vault.');
  return `vault:profile:${context.userId}`;
}

function progressionProfileKey(): string {
  if (!context.userId) throw new Error('Sign in to access progression.');
  return `progression:profile:${context.userId}`;
}

const equipmentSlots = new Set<EquipmentSlot>([
  'mainHand',
  'secondary',
  'head',
  'chest',
  'leggings',
  'accessory',
]);

function requireEquipmentSlot(slot: unknown): EquipmentSlot {
  if (typeof slot !== 'string' || !equipmentSlots.has(slot as EquipmentSlot)) {
    throw new Error('A valid equipment slot is required.');
  }
  return slot as EquipmentSlot;
}

function requireCompleteLoadouts(
  value: unknown,
  memberIds: readonly string[]
): Record<string, InstanceLoadout> {
  if (!Array.isArray(value) || value.length !== memberIds.length) {
    throw new Error('A complete squad loadout is required.');
  }
  const allowedMembers = new Set(memberIds);
  const loadouts: Record<string, InstanceLoadout> = {};

  for (const rawMember of value) {
    if (!rawMember || typeof rawMember !== 'object') {
      throw new Error('A valid squad loadout is required.');
    }
    const member = rawMember as Record<string, unknown>;
    const memberId = member.memberId;
    if (
      typeof memberId !== 'string' ||
      !allowedMembers.has(memberId) ||
      loadouts[memberId]
    ) {
      throw new Error('A valid squad member is required once per loadout.');
    }
    if (!Array.isArray(member.equipment)) {
      throw new Error('Equipment entries are required for every squad member.');
    }

    const loadout: InstanceLoadout = {};
    for (const rawEntry of member.equipment) {
      if (!rawEntry || typeof rawEntry !== 'object') {
        throw new Error('A valid equipment entry is required.');
      }
      const entry = rawEntry as Record<string, unknown>;
      const slot = requireEquipmentSlot(entry.slot);
      if (loadout[slot]) {
        throw new Error('An equipment slot can only appear once.');
      }
      if (typeof entry.instanceId !== 'string' || !entry.instanceId) {
        throw new Error('An equipment item is required.');
      }
      loadout[slot] = entry.instanceId;
    }
    loadouts[memberId] = loadout;
  }

  return loadouts;
}

function requireInventoryOrder(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.some((instanceId) => typeof instanceId !== 'string' || !instanceId)
  ) {
    throw new Error('A valid inventory order is required.');
  }
  return value;
}

function requireNonNegativeInteger(value: unknown, message: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new Error(message);
  }
  return value as number;
}

function requireInstanceIds(value: unknown, label: string): string[] {
  if (
    !Array.isArray(value) ||
    value.some((instanceId) => typeof instanceId !== 'string' || !instanceId)
  ) {
    throw new Error(`${label} is invalid.`);
  }
  return value;
}

function handleExpeditionError(
  response: express.Response,
  error: unknown
): void {
  console.error('Expedition request failed:', error);
  response.status(400).json({
    message:
      error instanceof Error ? error.message : 'Unable to update the expedition.',
  } satisfies ApiErrorResponse);
}

app.use((_request, response) => {
  response.status(404).json({ message: 'Not found.' } satisfies ApiErrorResponse);
});

createServer(app).listen(getServerPort());
