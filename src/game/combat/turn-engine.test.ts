import { describe, expect, it } from 'vitest';
import { prototypeSquad } from './fixtures.js';
import {
  applyCombatAction,
  createTurnCombat,
  type TurnCombatState,
} from './turn-engine.js';
import type { CombatantDefinition, EncounterDefinition } from './types.js';
import { prototypeSkillRegistry } from '../skills/registry.js';

describe('turn combat engine', () => {
  it('waits for the fastest squad member and advances one player decision', () => {
    const started = createTurnCombat(createEncounter(), 123);
    const advanced = attackFirstLivingEnemy(started);

    expect(started.currentActorId).toBe('oren');
    expect(advanced.currentActorId).toBe('mara');
    expect(advanced.version).toBe(1);
    expect(advanced.enemies[0]?.health).toBeLessThan(
      advanced.enemies[0]?.maxHealth ?? 0
    );
  });

  it('gives a player character priority over an enemy on a speed tie', () => {
    const member = { ...prototypeSquad[0], speed: 11 } as CombatantDefinition;
    const state = createTurnCombat(
      createEncounter([member], [createWolf('wolf-1', 11)]),
      9
    );

    expect(state.currentActorId).toBe(member.id);
    expect(state.recentActions).toHaveLength(0);
  });

  it('uses fixed lineup order when lowest health percentages are tied', () => {
    let state = createTurnCombat(createEncounter(), 44);
    state = attackFirstLivingEnemy(state); // Oren
    state = attackFirstLivingEnemy(state); // Mara, then all wolves act

    const enemyTargets = state.recentActions
      .filter((entry) => entry.actorId.startsWith('wolf-'))
      .map((entry) => entry.targetIds[0]);
    expect(enemyTargets.length).toBeGreaterThan(0);
    expect(enemyTargets.every((targetId) => targetId === 'mara')).toBe(true);
    expect(state.currentActorId).toBe('tavi');
  });

  it('starts a new round after every living combatant had one turn', () => {
    let state = createTurnCombat(createEncounter(), 12);
    state = attackFirstLivingEnemy(state);
    state = attackFirstLivingEnemy(state);
    state = attackFirstLivingEnemy(state);

    expect(state.round).toBe(2);
    expect(state.currentActorId).toBe('oren');
  });

  it('rejects stale or duplicate player actions', () => {
    const state = createTurnCombat(createEncounter(), 82);
    const target = state.enemies[0];
    if (!target || !state.currentActorId) throw new Error('Missing combat turn.');
    const action = {
      kind: 'basic-attack' as const,
      actorId: state.currentActorId,
      targetId: target.id,
      version: state.version,
    };
    const advanced = applyCombatAction(state, action, prototypeSkillRegistry);

    expect(() =>
      applyCombatAction(advanced, action, prototypeSkillRegistry)
    ).toThrow(
      'Combat has already advanced.'
    );
  });

  it('plays through multiple enemies to a server-calculated victory', () => {
    let state = createTurnCombat(createEncounter(), 55);

    for (let decisions = 0; state.result === 'active' && decisions < 100; decisions += 1) {
      state = attackFirstLivingEnemy(state);
    }

    expect(state.result).toBe('victory');
    expect(state.enemies.every((enemy) => enemy.health === 0)).toBe(true);
  });

  it('uses equipment-granted damage skills and enforces their cooldowns', () => {
    const attacker = {
      ...prototypeSquad[1],
      criticalChance: 1,
      availableSkillIds: ['stab'],
    } as CombatantDefinition;
    const enemy = { ...createWolf('wolf-1', 1), maxHealth: 200 };
    const initial = createTurnCombat(createEncounter([attacker], [enemy]), 31);
    const startingHealth = initial.enemies[0]?.health ?? 0;
    const basic = attackFirstLivingEnemy(initial);
    let state = useSkill(initial, 'stab', 'wolf-1');
    const basicDamage = startingHealth - (basic.enemies[0]?.health ?? 0);
    const skillDamage = startingHealth - (state.enemies[0]?.health ?? 0);

    expect(skillDamage).toBeGreaterThan(basicDamage);
    expect(state.recentActions[0]?.critical).toBe(true);
    expect(state.enemies[0]?.health).toBeLessThan(startingHealth);
    expect(state.skillAvailableRounds.oren?.stab).toBe(3);
    expect(() => useSkill(state, 'stab', 'wolf-1')).toThrow(
      'Stab is still on cooldown.'
    );

    state = attackFirstLivingEnemy(state); // Round 2
    expect(state.round).toBe(3);
    expect(() => useSkill(state, 'stab', 'wolf-1')).not.toThrow();
  });

  it('rejects skills not granted by equipment and invalid target sides', () => {
    const unskilled = { ...prototypeSquad[1] } as CombatantDefinition;
    const unskilledState = createTurnCombat(
      createEncounter([unskilled], [{ ...createWolf('wolf-1', 1), maxHealth: 200 }]),
      14
    );
    expect(() => useSkill(unskilledState, 'stab', 'wolf-1')).toThrow(
      'Oren does not have that skill equipped.'
    );

    const healer = {
      ...prototypeSquad[2],
      speed: 20,
      availableSkillIds: ['heal'],
    } as CombatantDefinition;
    const healerState = createTurnCombat(
      createEncounter([healer], [{ ...createWolf('wolf-1', 1), maxHealth: 200 }]),
      15
    );
    expect(() => useSkill(healerState, 'heal', 'wolf-1')).toThrow(
      'Choose a valid target for Heal.'
    );
  });

  it('heals a living ally or the user based on Magic without reviving', () => {
    const healer = {
      ...prototypeSquad[2],
      speed: 20,
      magic: 12,
      availableSkillIds: ['heal'],
    } as CombatantDefinition;
    const ally = { ...prototypeSquad[0], speed: 10 } as CombatantDefinition;
    const encounter = createEncounter(
      [healer, ally],
      [{ ...createWolf('wolf-1', 1), maxHealth: 200 }]
    );
    encounter.startingHealth = { tavi: 20, mara: 10 };
    const initial = createTurnCombat(encounter, 18);
    let state = useSkill(initial, 'heal', 'tavi');
    const allyState = useSkill(initial, 'heal', 'mara');

    expect(state.squad.find((member) => member.id === 'tavi')?.health).toBe(35);
    expect(
      allyState.squad.find((member) => member.id === 'mara')?.health
    ).toBe(25);
    expect(state.recentActions[0]).toMatchObject({
      action: 'Heal',
      effect: 'heal',
      amount: 15,
    });
    expect(state.recentActions[0]?.critical).toBeUndefined();
    expect(state.skillAvailableRounds.tavi?.heal).toBe(4);

    const nextHealerTurn = advanceUntilActor(state, 'tavi');
    const withDownedAlly = {
      ...nextHealerTurn,
      squad: nextHealerTurn.squad.map((member) =>
        member.id === 'mara' ? { ...member, health: 0 } : member
      ),
      skillAvailableRounds: {
        ...nextHealerTurn.skillAvailableRounds,
        tavi: { heal: 0 },
      },
    };
    expect(() => useSkill(withDownedAlly, 'heal', 'mara')).toThrow(
      'Heal requires a living target.'
    );
  });

  it('redirects enemy attacks to a taunting member until their next turn', () => {
    const tank = {
      ...prototypeSquad[0],
      speed: 12,
      availableSkillIds: ['taunt'],
    } as CombatantDefinition;
    const ally = { ...prototypeSquad[1], speed: 10 } as CombatantDefinition;
    const encounter = createEncounter(
      [tank, ally],
      [{ ...createWolf('wolf-1', 11), maxHealth: 200 }]
    );
    encounter.startingHealth = { mara: tank.maxHealth, oren: 1 };
    const state = useSkill(createTurnCombat(encounter, 21), 'taunt', 'mara');
    const enemyAction = state.recentActions.find(
      (entry) => entry.actorId === 'wolf-1'
    );

    expect(enemyAction?.targetIds).toEqual(['mara']);
    expect(state.squad.find((member) => member.id === 'mara')?.taunting).toBe(
      true
    );
    const nextTankTurn = attackFirstLivingEnemy(state);
    expect(nextTankTurn.currentActorId).toBe('mara');
    expect(
      nextTankTurn.squad.find((member) => member.id === 'mara')?.taunting
    ).toBe(false);
  });

  it('uses shield block chance to halve direct physical damage', () => {
    const blockingTank = {
      ...prototypeSquad[0],
      blockChance: 1,
    } as CombatantDefinition;
    const unprotectedTank = {
      ...prototypeSquad[0],
      blockChance: 0,
    } as CombatantDefinition;
    const blockedState = attackFirstLivingEnemy(
      createTurnCombat(
        createEncounter(
          [blockingTank],
          [{ ...createWolf('wolf-1', 11), maxHealth: 200 }]
        ),
        77
      )
    );
    const unblockedState = attackFirstLivingEnemy(
      createTurnCombat(
        createEncounter(
          [unprotectedTank],
          [{ ...createWolf('wolf-1', 11), maxHealth: 200 }]
        ),
        77
      )
    );
    const enemyAction = blockedState.recentActions.find(
      (entry) => entry.actorId === 'wolf-1'
    );
    const unblockedAction = unblockedState.recentActions.find(
      (entry) => entry.actorId === 'wolf-1'
    );

    expect(enemyAction?.blocked).toBe(true);
    expect(enemyAction?.message).toContain('(blocked)');
    expect(enemyAction?.amount).toBe(
      Math.max(1, Math.round((unblockedAction?.amount ?? 0) * 0.5))
    );
  });
});

function useSkill(
  state: TurnCombatState,
  skillId: string,
  targetId: string
): TurnCombatState {
  if (!state.currentActorId) throw new Error('Missing combat turn.');
  return applyCombatAction(
    state,
    {
      kind: 'skill',
      actorId: state.currentActorId,
      skillId,
      targetId,
      version: state.version,
    },
    prototypeSkillRegistry
  );
}

function advanceUntilActor(
  initial: TurnCombatState,
  actorId: string
): TurnCombatState {
  let state = initial;
  for (let decisions = 0; state.currentActorId !== actorId && decisions < 10; decisions += 1) {
    state = attackFirstLivingEnemy(state);
  }
  return state;
}

function attackFirstLivingEnemy(state: TurnCombatState): TurnCombatState {
  const target = state.enemies.find((enemy) => enemy.health > 0);
  if (!target || !state.currentActorId) throw new Error('Missing combat turn.');
  return applyCombatAction(state, {
    kind: 'basic-attack',
    actorId: state.currentActorId,
    targetId: target.id,
    version: state.version,
  }, prototypeSkillRegistry);
}

function createEncounter(
  squad: CombatantDefinition[] = prototypeSquad.map((member, index) => ({
    ...member,
    speed: [12, 14, 10][index]!,
  })),
  enemies: CombatantDefinition[] = [
    createWolf('wolf-1', 11),
    createWolf('wolf-2', 11),
    createWolf('wolf-3', 11),
  ]
): EncounterDefinition {
  return {
    id: 'turn-test',
    name: 'Turn test',
    squad,
    enemies,
  };
}

function createWolf(id: string, speed: number): CombatantDefinition {
  return {
    id,
    name: 'Grey Wolf',
    side: 'enemy',
    maxHealth: 24,
    attack: 9,
    defense: 2,
    magic: 0,
    resistance: 2,
    speed,
    criticalChance: 0,
    criticalDamage: 1.5,
    basicAttackType: 'physical',
  };
}
