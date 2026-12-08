import { describe, expect, it } from 'vitest';
import { prototypeSkillRegistry } from './registry.js';

describe('prototype skill registry', () => {
  it('defines the four reusable Hollowroot weapon skills', () => {
    expect(prototypeSkillRegistry.get('volley')).toMatchObject({
      targeting: { side: 'enemy', selection: 'all' },
      effect: { kind: 'damage', multiplier: 0.7, damageType: 'physical' },
    });
    expect(prototypeSkillRegistry.get('smash').effect).toMatchObject({ multiplier: 1.65 });
    expect(prototypeSkillRegistry.get('arc-bolt').effect).toMatchObject({ damageType: 'magic' });
    expect(prototypeSkillRegistry.get('flurry').effect).toMatchObject({ hits: 2 });
  });
  it('defines the approved damage skills and cooldowns', () => {
    expect(prototypeSkillRegistry.get('stab')).toMatchObject({
      iconKey: 'dagger',
      cooldownRounds: 2,
      effect: {
        kind: 'damage',
        multiplier: 1.2,
        damageType: 'physical',
      },
      targeting: { side: 'enemy', selection: 'single' },
    });
    expect(prototypeSkillRegistry.get('slice')).toMatchObject({
      iconKey: 'slash',
      cooldownRounds: 3,
      effect: {
        kind: 'damage',
        multiplier: 1.3,
        damageType: 'physical',
      },
    });
    expect(prototypeSkillRegistry.get('spark')).toMatchObject({
      iconKey: 'spark',
      cooldownRounds: 2,
      effect: {
        kind: 'damage',
        multiplier: 1.2,
        damageType: 'magic',
      },
    });
  });

  it('defines reusable ally targeting and approved healing', () => {
    expect(prototypeSkillRegistry.get('heal')).toMatchObject({
      iconKey: 'heal',
      cooldownRounds: 3,
      effect: { kind: 'heal', magicMultiplier: 1.25 },
      targeting: {
        side: 'ally',
        selection: 'single',
        canTargetSelf: true,
        livingOnly: true,
      },
    });
  });

  it('defines taunt as a self-targeted status skill', () => {
    expect(prototypeSkillRegistry.get('taunt')).toMatchObject({
      iconKey: 'shield',
      cooldownRounds: 3,
      effect: { kind: 'taunt' },
      targeting: {
        side: 'self',
        selection: 'single',
      },
    });
  });
});
