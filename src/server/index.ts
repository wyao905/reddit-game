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
  advanceExpedition,
  acknowledgeExpeditionResults,
  createPrototypeExpeditionSession,
  migrateExpeditionSession,
  resolveExpeditionEncounter,
  type ExpeditionSession,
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
import type { EquipmentSlot } from '../game/equipment/types.js';
import {
  createProgressionProfile,
  migrateProgressionProfile,
  chooseFaction,
  type ProgressionProfile,
} from '../game/progression/profile.js';
import {
  grantExpeditionRewards,
  markEquipmentRewardsResolved,
} from '../game/rewards/expedition-grant.js';
import { rollEquipmentDrops } from '../game/rewards/equipment-drop.js';
import { resolvePendingEquipmentRewards } from '../game/rewards/pending-equipment.js';
import { createSeededRandom, deriveSeed } from '../game/random.js';
import { choosePracticeBuff, createPracticeRun } from '../game/practice/run.js';
import { createPracticeSquadSnapshot } from '../game/practice/squad.js';
import { PRACTICE_BUFF_IDS, type PracticeRun } from '../shared/practice.js';
import { factions, getArea, isFactionId, type FactionId } from '../game/world/areas.js';
import { createFactionProgress, listFactionAreas, type FactionProgress } from '../game/world/access.js';
import type {
  ApiErrorResponse,
  EquipmentLoadoutRequest,
  EquipmentRewardResolutionRequest,
  ExpeditionActionRequest,
  ExpeditionAdvanceRequest,
  WorldView,
} from '../shared/api.js';
import { createPrototypeEncounterPreview } from './encounter-preview.js';
import { createPreparationView } from './equipment-view.js';
import { createExpeditionView } from './expedition-view.js';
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
        ? migrateExpeditionSession(JSON.parse(storedExpedition))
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

app.post('/api/encounters/preview', (_request, response) => {
  try {
    response.json(createPrototypeEncounterPreview(randomInt(0, 2 ** 31)));
  } catch (error) {
    console.error('Failed to create encounter preview:', error);
    response.status(500).json({
      message: 'Unable to start the encounter.',
    } satisfies ApiErrorResponse);
  }
});

const PRACTICE_SESSION_MS = 60 * 60 * 1000;

app.get('/api/practice/current', async (_request, response) => {
  try {
    const stored = await redis.get(practiceKey());
    if (!stored) {
      response.status(404).json({ message: 'No practice run found.' } satisfies ApiErrorResponse);
      return;
    }
    const run = JSON.parse(stored) as PracticeRun;
    if (run.schemaVersion !== 2) {
      response.status(404).json({ message: 'Start a new practice run.' } satisfies ApiErrorResponse);
      return;
    }
    response.json(run);
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/api/practice/start', async (_request, response) => {
  try {
    const equipment = await loadOrCreateEquipmentProfile();
    const run = createPracticeRun(
      createPracticeSquadSnapshot(equipment), randomInt(0, 2 ** 31), randomUUID()
    );
    await redis.set(practiceKey(), JSON.stringify(run), {
      expiration: new Date(Date.now() + PRACTICE_SESSION_MS),
    });
    response.json(run);
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/api/practice/choose', async (request, response) => {
  try {
    const buffId: unknown = request.body?.buffId;
    const runId: unknown = request.body?.runId;
    const version: unknown = request.body?.version;
    if (typeof buffId !== 'string' || !PRACTICE_BUFF_IDS.includes(buffId as typeof PRACTICE_BUFF_IDS[number])) {
      throw new Error('Choose a valid upgrade.');
    }
    if (typeof runId !== 'string' || !Number.isInteger(version)) {
      throw new Error('The practice run request is invalid.');
    }
    const key = practiceKey();
    const transaction = await redis.watch(key);
    try {
      const stored = await redis.get(key);
      if (!stored) throw new Error('Practice run expired. Start again.');
      const current = JSON.parse(stored) as PracticeRun;
      if (current.schemaVersion !== 2) throw new Error('Practice run expired. Start again.');
      if (current.id !== runId) throw new Error('The practice run has changed. Refresh and try again.');
      const next = choosePracticeBuff(current, buffId as typeof PRACTICE_BUFF_IDS[number], version as number,
        randomInt(0, 2 ** 31));
      await transaction.multi();
      await transaction.set(key, JSON.stringify(next), {
        expiration: new Date(Date.now() + PRACTICE_SESSION_MS),
      });
      const result = await transaction.exec();
      if (result.length === 0) throw new Error('The practice run changed. Refresh and try again.');
      response.json(next);
    } catch (error) {
      try { await transaction.unwatch(); } catch { /* Already closed. */ }
      throw error;
    }
  } catch (error) {
    handleExpeditionError(response, error);
  }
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
    response.json(createExpeditionView(session, equipment));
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
        ? migrateExpeditionSession(JSON.parse(storedExpedition))
        : undefined;
      if (existing && existing.phase !== 'complete') throw new Error('Finish the active expedition first.');
      if (existing && !existing.resultsAcknowledged) throw new Error('Close expedition results first.');
      if (existing && existing.pendingEquipmentRewards.length > 0) throw new Error('Resolve pending equipment rewards first.');
      const session = createPrototypeExpeditionSession(
        randomInt(0, 2 ** 31),
        prototypeEventRegistry,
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
    if (body.action === undefined) {
      throw new Error('An expedition action is required.');
    }
    const updated = await updateExpedition(
      body.position,
      (session) =>
        resolveExpeditionEncounter(
          session,
          body.action!,
          prototypeEventRegistry
        )
    );
    response.json(createExpeditionView(updated));
  } catch (error) {
    handleExpeditionError(response, error);
  }
});

app.post('/api/expeditions/advance', async (request, response) => {
  try {
    const body = request.body as Partial<ExpeditionAdvanceRequest>;
    const updated = await advanceExpeditionAndGrantRewards(body.position);
    const equipment = updated.phase === 'complete'
      ? await loadOrCreateEquipmentProfile()
      : undefined;
    response.json(createExpeditionView(updated, equipment));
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
      const current = migrateExpeditionSession(JSON.parse(stored));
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
      title: 'Veiled Frontier — Expedition Prototype',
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

async function loadExpedition(): Promise<ExpeditionSession | undefined> {
  const stored = await redis.get(expeditionKey());
  return stored ? migrateExpeditionSession(JSON.parse(stored)) : undefined;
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
  const progress = JSON.parse(stored) as FactionProgress;
  if (progress.factionId !== factionId || !Array.isArray(progress.completedProjectIds)) {
    throw new Error('Faction progress is invalid.');
  }
  return progress;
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
              percent: progress.completedProjectIds.includes(area.unlockProjectId) ? 100 : 0,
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
  if (!Number.isInteger(revision)) {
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
    if (profile.revision !== revision) {
      throw new Error('Equipment changed. Refresh and try again.');
    }
    if (storedExpedition) {
      const expedition = migrateExpeditionSession(JSON.parse(storedExpedition));
      if (expedition.phase !== 'complete') {
        throw new Error('Equipment cannot change during an expedition.');
      }
      if (expedition.pendingEquipmentRewards.length > 0) {
        throw new Error('Resolve pending equipment rewards first.');
      }
    }

    const updated = update(profile);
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
): Promise<ExpeditionSession> {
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
    const expedition = migrateExpeditionSession(JSON.parse(storedExpedition));
    if (position !== expedition.currentIndex + 1) {
      throw new Error(
        'The expedition has already advanced. Refresh and try again.'
      );
    }

    const advanced = advanceExpedition(expedition, prototypeEventRegistry);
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
  expedition: ExpeditionSession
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
): Promise<{ equipment: EquipmentProfile; expedition: ExpeditionSession }> {
  await loadOrCreateEquipmentProfile();
  const equipmentKey = equipmentProfileKey();
  const activeKey = expeditionKey();
  const transaction = await redis.watch(equipmentKey, activeKey);
  try {
    const [storedEquipment, storedExpedition] = await Promise.all([
      redis.get(equipmentKey),
      redis.get(activeKey),
    ]);
    if (!storedEquipment) throw new Error('Equipment profile is missing.');
    if (!storedExpedition) throw new Error('Expedition results are missing.');

    const equipment = parseEquipmentProfile(storedEquipment);
    const expedition = migrateExpeditionSession(JSON.parse(storedExpedition));
    if (equipment.revision !== resolution.equipmentRevision) {
      throw new Error('Equipment changed. Refresh the results screen.');
    }
    const updatedEquipment = resolvePendingEquipmentRewards(
      equipment,
      expedition.pendingEquipmentRewards,
      resolution
    );
    const updatedExpedition = markEquipmentRewardsResolved(expedition);

    await transaction.multi();
    await transaction.set(equipmentKey, JSON.stringify(updatedEquipment));
    await transaction.set(activeKey, JSON.stringify(updatedExpedition));
    const results = await transaction.exec();
    if (results.length === 0) {
      throw new Error('Rewards changed. Refresh and try again.');
    }
    return { equipment: updatedEquipment, expedition: updatedExpedition };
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
  update: (session: ExpeditionSession) => ExpeditionSession
): Promise<ExpeditionSession> {
  const key = expeditionKey();
  const transaction = await redis.watch(key);

  try {
    const stored = await redis.get(key);
    if (!stored) throw new Error('Start an expedition first.');
    const session = migrateExpeditionSession(JSON.parse(stored));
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

function practiceKey(): string {
  if (!context.userId) throw new Error('Sign in to play a practice run.');
  return `practice:run:${context.userId}`;
}

function equipmentProfileKey(): string {
  if (!context.userId) throw new Error('Sign in to manage equipment.');
  return `equipment:profile:${context.userId}`;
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
