import type Phaser from 'phaser';
import member1Url from './assets/auto-combat/member-1.png';
import member2Url from './assets/auto-combat/member-2.png';
import member3Url from './assets/auto-combat/member-3.png';
import golemUrl from './assets/auto-combat/golem.png';
import { enemySpriteScale, enemySpriteUrls } from './enemy-art.js';
import { equipmentLayerUrls, visualEquipmentLayers } from './equipment-art.js';
import frontierBackdropUrl from './assets/ui/frontier-battlefield.png';
import hollowrootBackdropUrl from './assets/ui/hollowroot-battlefield.png';
import type { AutoCombatAction, AutoCombatFight, AutoCombatUnit } from '../shared/auto-combat.js';

export interface BattlefieldControl {
  skip: () => void;
  destroy: () => void;
}

export type BattlefieldScene =
  | { kind: 'fight'; fight: AutoCombatFight; areaId?: string }
  | { kind: 'idle'; units: AutoCombatUnit[]; areaId?: string };

const GROUND_Y = 274;

function formationX(count: number, start: number, end: number): number[] {
  if (count === 1) return [(start + end) / 2];
  return Array.from({ length: count }, (_, index) => start + (end - start) * index / (count - 1));
}

interface UnitDisplay {
  sprite: Phaser.GameObjects.Sprite;
  layers: Phaser.GameObjects.Sprite[];
  bar: Phaser.GameObjects.Graphics;
  unit: AutoCombatUnit;
}

export async function mountAutoCombatBattlefield(
  parent: HTMLElement,
  scene: BattlefieldScene,
  onAction: (action: AutoCombatAction) => void,
  onDone: () => void
): Promise<BattlefieldControl> {
  const PhaserRuntime = (await import('phaser')).default;
  const sceneUnits = scene.kind === 'fight' ? scene.fight.units : scene.units;
  const enemyIds = [...new Set(sceneUnits.filter((unit) => unit.side === 'enemy')
    .map((unit) => unit.modelId).filter((id): id is string => !!id && !!enemySpriteUrls[id]))];
  const gearIds = [...new Set(sceneUnits.filter((unit) => unit.side === 'squad')
    .flatMap((unit) => visualEquipmentLayers(unit.visualEquipment)))];

  class AutoCombatScene extends PhaserRuntime.Scene {
    private displays = new Map<string, UnitDisplay>();
    private nextAction = 0;
    private lastTime = 0;
    private finished = false;
    private timer?: Phaser.Time.TimerEvent;

    constructor() { super('auto-combat-battlefield'); }

    preload(): void {
      this.load.image('frontier-backdrop', frontierBackdropUrl);
      this.load.image('hollowroot-backdrop', hollowrootBackdropUrl);
      for (const [key, url] of Object.entries({ 'member-1': member1Url, 'member-2': member2Url, 'member-3': member3Url, golem: golemUrl })) {
        this.load.spritesheet(key, url, { frameWidth: 20, frameHeight: 28 });
      }
      for (const id of enemyIds) {
        this.load.spritesheet(`enemy-${id}`, enemySpriteUrls[id]!, { frameWidth: 32, frameHeight: 40 });
      }
      for (const id of gearIds) {
        this.load.spritesheet(`gear-${id}`, equipmentLayerUrls[id]!, { frameWidth: 32, frameHeight: 32 });
      }
    }

    create(): void {
      this.add.image(0, 0, scene.areaId === 'hollowroot-pass' ? 'hollowroot-backdrop' : 'frontier-backdrop')
        .setOrigin(0).setDisplaySize(680, 330);

      for (const key of ['member-1', 'member-2', 'member-3', 'golem',
        ...enemyIds.map((id) => `enemy-${id}`),
        ...gearIds.map((id) => `gear-${id}`)]) {
        this.anims.create({ key: `idle-${key}`, frames: this.anims.generateFrameNumbers(key, { start: 0, end: 1 }), frameRate: 2, repeat: -1 });
      }
      const squad = sceneUnits.filter((unit) => unit.side === 'squad');
      const enemies = sceneUnits.filter((unit) => unit.side === 'enemy');
      const squadX = formationX(squad.length, 80, 290);
      const enemyX = formationX(enemies.length, 415, 600);
      squad.forEach((unit, index) => this.addUnit(unit, squadX[index]!, GROUND_Y));
      enemies.forEach((unit, index) => this.addUnit(unit, enemyX[index]!, GROUND_Y));
      if (scene.kind === 'fight') this.schedule();
    }

    private addUnit(unit: AutoCombatUnit, x: number, y: number): void {
      const key = unit.side === 'squad' ? unit.id :
        unit.modelId && enemySpriteUrls[unit.modelId] ? `enemy-${unit.modelId}` : 'golem';
      this.add.graphics().fillStyle(0x263d33, 0.45).fillRect(x - 22, y - 3, 44, 4);
      const scale = key.startsWith('enemy-') && unit.modelId ? enemySpriteScale(unit.modelId) : 2.5;
      const sprite = this.add.sprite(x, y, key).setOrigin(0.5, 1).setScale(scale);
      sprite.play(`idle-${key}`);
      const layers = unit.side === 'squad' ? visualEquipmentLayers(unit.visualEquipment).map((id) => {
        const layer = this.add.sprite(x, y, `gear-${id}`).setOrigin(0.5, 1).setScale(2.5);
        layer.play(`idle-gear-${id}`);
        return layer;
      }) : [];
      this.add.text(x, y - sprite.displayHeight - 9, unit.name, { fontFamily: 'Georgia, serif', fontSize: '14px', color: '#fff5d4', stroke: '#243b32', strokeThickness: 4 }).setOrigin(0.5);
      const bar = this.add.graphics();
      this.displays.set(unit.id, { sprite, layers, bar, unit: { ...unit } });
      this.drawBar(unit.id);
    }

    private drawBar(id: string): void {
      const display = this.displays.get(id);
      if (!display) return;
      const { bar, sprite, unit } = display;
      bar.clear();
      bar.fillStyle(0x1c2828).fillRect(sprite.x - 31, sprite.y + 4, 62, 8);
      bar.fillStyle(unit.side === 'squad' ? 0x83c783 : 0xe39b79)
        .fillRect(sprite.x - 30, sprite.y + 5, 60 * Math.max(0, unit.health / unit.maxHealth), 6);
    }

    private schedule(): void {
      if (this.finished) return;
      if (scene.kind !== 'fight') return;
      const action = scene.fight.actions[this.nextAction];
      if (!action) {
        this.timer = this.time.delayedCall(650, () => this.finish());
        return;
      }
      const delay = Math.max(180, Math.min(1200, action.at - this.lastTime));
      this.timer = this.time.delayedCall(delay, () => {
        this.show(action, true);
        this.lastTime = action.at;
        this.nextAction += 1;
        this.schedule();
      });
    }

    private show(action: AutoCombatAction, animate: boolean): void {
      const target = this.displays.get(action.targetId);
      const actor = this.displays.get(action.actorId);
      if (target) {
        target.unit.health = action.targetHealthAfter;
        this.drawBar(action.targetId);
        if (target.unit.health === 0) {
          target.sprite.setAlpha(0.45);
          target.layers.forEach((layer) => layer.setAlpha(0.45));
        }
      }
      if (animate && actor) {
        this.tweens.add({ targets: [actor.sprite, ...actor.layers],
          x: actor.sprite.x + (actor.unit.side === 'squad' ? 17 : -17), duration: 115, yoyo: true });
      }
      if (animate && target) {
        target.sprite.setTintFill(action.effect === 'heal' ? 0x92e1a6 : action.effect === 'taunt' ? 0xf0cb70 : 0xffffff);
        target.layers.forEach((layer) => layer.setTintFill(action.effect === 'heal' ? 0x92e1a6 : action.effect === 'taunt' ? 0xf0cb70 : 0xffffff));
        this.time.delayedCall(160, () => {
          target.sprite.clearTint();
          target.layers.forEach((layer) => layer.clearTint());
        });
        const message = action.effect === 'taunt' ? 'TAUNT' : `${action.effect === 'heal' ? '+' : '-'}${action.amount}${action.critical ? '!' : ''}`;
        const text = this.add.text(target.sprite.x, target.sprite.y - 73, message, {
          fontFamily: 'sans-serif', fontSize: '20px', fontStyle: 'bold',
          color: action.effect === 'heal' ? '#aef3ac' : action.effect === 'taunt' ? '#ffe5a0' : '#fff0d5',
          stroke: '#1b2829', strokeThickness: 4,
        }).setOrigin(0.5);
        this.tweens.add({ targets: text, y: text.y - 23, alpha: 0, duration: 750, onComplete: () => text.destroy() });
      }
      onAction(action);
    }

    skip(): void {
      if (this.finished || scene.kind !== 'fight') return;
      this.timer?.remove();
      for (; this.nextAction < scene.fight.actions.length; this.nextAction += 1) {
        this.show(scene.fight.actions[this.nextAction]!, false);
      }
      this.finish();
    }

    private finish(): void {
      if (this.finished) return;
      this.finished = true;
      onDone();
    }
  }

  const game = new PhaserRuntime.Game({
    type: PhaserRuntime.CANVAS,
    width: 680,
    height: 330,
    parent,
    backgroundColor: '#22383f',
    pixelArt: true,
    roundPixels: true,
    scale: { mode: PhaserRuntime.Scale.FIT, autoCenter: PhaserRuntime.Scale.CENTER_BOTH },
    scene: AutoCombatScene,
  });
  let destroyed = false;
  let skipAttempts = 0;
  const skipWhenReady = () => {
    if (destroyed || skipAttempts++ > 125) return;
    const scene = game.scene.scenes.find((candidate) => candidate.sys.settings.key === 'auto-combat-battlefield') as AutoCombatScene | undefined;
    if (scene?.sys.isActive()) scene.skip();
    else window.setTimeout(skipWhenReady, 16);
  };
  return {
    skip: skipWhenReady,
    destroy: () => { destroyed = true; game.destroy(true); },
  };
}
