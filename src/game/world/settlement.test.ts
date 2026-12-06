import { describe, expect, it } from 'vitest';
import { createProgressionProfile } from '../progression/profile.js';
import { createFactionProgress, createPersonalProgress, initiativeCompleted, legacyDonationRefund } from './access.js';
import { buildingBonuses } from './building-bonuses.js';
import { contributeToFaction } from './contribution.js';
import { getFactionInitiative } from './initiatives.js';
import { createStarterEquipmentProfile } from '../equipment/profile.js';
import { createAutoCombatSquadSnapshot } from '../auto-combat/squad.js';

describe('personal settlement', () => {
  it('uses solo costs and requires each shop level in order', () => {
    expect(getFactionInitiative('argent-vanguard', 'stone-bridge').targetCrowns).toBe(600);
    expect(getFactionInitiative('argent-vanguard', 'armourer-1').targetCrowns).toBe(200);
    expect(getFactionInitiative('argent-vanguard', 'armourer-2').targetCrowns).toBe(500);
    expect(getFactionInitiative('argent-vanguard', 'armourer-3').targetCrowns).toBe(1000);
    const profile = createProgressionProfile();
    profile.resources.crowns = 1000;
    const progress = createFactionProgress('argent-vanguard');
    expect(() => contributeToFaction(profile, progress, {
      initiativeId: 'armourer-2', requestedCrowns: 500, requestId: 'skip',
    })).toThrow('previous level');
    const built = contributeToFaction(profile, progress, {
      initiativeId: 'armourer-1', requestedCrowns: 200, requestId: 'first',
    });
    expect(buildingBonuses(built.progress)).toEqual({ attack: 0, defense: 1, magic: 0, resistance: 0 });
    expect(initiativeCompleted(built.progress, 'armourer-1')).toBe(true);
    expect(contributeToFaction(built.profile, built.progress, {
      initiativeId: 'armourer-2', requestedCrowns: 500, requestId: 'second',
    }).progress.funding['armourer-2']?.contributedCrowns).toBe(500);
  });

  it("preserves a legacy player's own funding and unlocked Vault without giving it to a new player", () => {
    const shared = createFactionProgress('ironborne');
    shared.funding.vault!.contributedCrowns = 500;
    const legacy = { ...createProgressionProfile(), legacySharedAccess: true,
      legacyFactionId: 'ironborne' as const,
      contributedCrowns: { 'ironborne:vault': 125, 'ironborne:ravine-pathway': 250 } };
    expect(createPersonalProgress(legacy, [shared]).funding.vault?.contributedCrowns).toBe(500);
    expect(createPersonalProgress(legacy, [shared]).funding['stone-bridge']?.contributedCrowns).toBe(250);
    expect(createPersonalProgress(createProgressionProfile(), [shared]).funding.vault?.contributedCrowns).toBe(0);
  });

  it('refunds only old donations above the new project costs once', () => {
    const legacy = { ...createProgressionProfile(), legacySharedAccess: true,
      legacyFactionId: 'argent-vanguard' as const,
      contributedCrowns: { 'argent-vanguard:vault': 900,
        'argent-vanguard:stone-bridge': 1000 } };
    expect(legacyDonationRefund(legacy)).toBe(800);
    expect(createPersonalProgress(legacy).funding.vault?.contributedCrowns).toBe(500);
    expect(createPersonalProgress(legacy).funding['stone-bridge']?.contributedCrowns).toBe(600);
    expect(legacyDonationRefund({ ...legacy, legacyDonationsRefunded: true })).toBe(0);
    expect(legacyDonationRefund(createProgressionProfile())).toBe(0);
  });

  it('applies each completed shop bonus to all squad members', () => {
    const progress = createFactionProgress('argent-vanguard');
    progress.funding['weaponsmith-1']!.contributedCrowns = 200;
    const equipment = createStarterEquipmentProfile();
    const profile = createProgressionProfile();
    const before = createAutoCombatSquadSnapshot(equipment, profile);
    const after = createAutoCombatSquadSnapshot(equipment, profile, progress);
    expect(after.map((member, index) => member.attack - before[index]!.attack)).toEqual([1, 1, 1]);
  });
});
