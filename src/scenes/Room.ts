import Phaser from 'phaser'
import { artUrl } from '../art'
import { getEnemy, type EnemyId } from '../combat/enemy'
import type { VisualQuality } from '../systems/settings'
import { ensureEnemyTextures } from '../vfx/enemies'
import { ParticlePool, type ParticleBurstKind } from '../vfx/particles'

export type RoomEffect =
  | 'impact'
  | 'heavy'
  | 'bleed'
  | 'occult'
  | 'ward'
  | 'reveal'
  | 'heal'
  | 'curse'
  | 'enemy'
  | 'victory'

const effectColors: Record<RoomEffect, number> = {
  impact: 0xca5234,
  heavy: 0xff6b3d,
  bleed: 0x992424,
  occult: 0xc292e0,
  ward: 0xd1b889,
  reveal: 0xffd79a,
  heal: 0x9eac75,
  curse: 0x8f4369,
  enemy: 0xb33c33,
  victory: 0xf3b764,
}

const lamps = [[0.047, 0.53], [0.19, 0.50], [0.825, 0.51], [0.965, 0.53]] as const

interface Dust {
  mote: Phaser.GameObjects.Arc
  x: number
  y: number
  phase: number
}

interface RainDrop {
  line: Phaser.GameObjects.Rectangle
  x: number
  y: number
  speed: number
}

export class Room extends Phaser.Scene {
  private plate!: Phaser.GameObjects.Image
  private plateX = 0
  private plateY = 0
  private enemyBackdrop!: Phaser.GameObjects.Image
  private lightning!: Phaser.GameObjects.Rectangle
  private dealerMark!: Phaser.GameObjects.Image
  private creatureShadow!: Phaser.GameObjects.Image
  private creature!: Phaser.GameObjects.Image
  private rimLight!: Phaser.GameObjects.Image
  private creatureX = 0
  private creatureY = 0
  private creatureScale = 1
  private creatureBaseScale = 1
  private currentEnemyId: EnemyId = 'crawling_man'
  private fog: Phaser.GameObjects.Image[] = []
  private passingShadow!: Phaser.GameObjects.Image
  private glow: Phaser.GameObjects.Image[] = []
  private dust: Dust[] = []
  private rain: RainDrop[] = []
  private effect!: Phaser.GameObjects.Image
  private particles!: ParticlePool
  private reducedMotion = false
  private quality: VisualQuality = 'high'
  private freezeUntil = 0
  private hitStopUntil = 0
  private trauma = 0
  private shakeTime = 0
  private shadowDesyncUntil = 0
  private extinguishedLamp = -1
  private extinguishUntil = 0
  private shadowActive = false
  private pointerX = 0
  private pointerY = 0

  constructor(
    private callbacks: {
      progress: (value: number) => void
      ready: () => void
      error: () => void
    },
  ) {
    super('room')
  }

  preload() {
    this.load.on(Phaser.Loader.Events.PROGRESS, this.callbacks.progress)
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, this.callbacks.error)
    this.load.image('hall', artUrl('hall'))
    this.load.image('creature', artUrl('crawling-man'))
    this.load.svg('sigil-mark', `${import.meta.env.BASE_URL}sigil.svg`, { width: 96, height: 112 })
    for (let index = 0; index < 5; index++) {
      this.load.image(`engraving-${index}`, artUrl(`engraving-${index}`))
    }
  }

  create() {
    ensureEnemyTextures(this)

    const light = this.textures.createCanvas('light', 128, 128)!
    const context = light.context
    const gradient = context.createRadialGradient(64, 64, 1, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255,255,255,.92)')
    gradient.addColorStop(0.22, 'rgba(255,255,255,.47)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
    light.refresh()

    // Depth 0: Mansion background plate
    this.plate = this.add.image(0, 0, 'hall').setDepth(0)

    // Depth 1: Distant window lightning & rain
    this.lightning = this.add.rectangle(0, 0, 100, 100, 0xdbe6ff, 0).setDepth(1).setBlendMode(Phaser.BlendModes.ADD)
    this.rain = Array.from({ length: 24 }, () => ({
      line: this.add.rectangle(0, 0, 1, 14, 0xb7c6d8, 0.16).setDepth(1).setRotation(0.18),
      x: 0.25 + Math.random() * 0.5,
      y: Math.random() * 0.6,
      speed: 0.55 + Math.random() * 0.4,
    }))

    // Depth 2: Subtle occult wall mark, passing shadow, & center backdrop veil for non-Crawling-Man encounters
    this.dealerMark = this.add.image(0, 0, 'sigil-mark').setDepth(2).setTint(0xd7ab70).setAlpha(0)
    this.passingShadow = this.add.image(0, 0, 'light').setDepth(2).setTint(0x050304).setAlpha(0)
    this.enemyBackdrop = this.add.image(0, 0, 'light').setDepth(2.5).setTint(0x0b0807).setAlpha(0)

    // Depth 3: Enemy shadow & rim light
    this.creatureShadow = this.add.image(0, 0, 'creature').setDepth(3).setTint(0x050304).setAlpha(0.55)
    this.rimLight = this.add.image(0, 0, 'light').setDepth(3).setTint(0x6e7b8e).setAlpha(0.14).setBlendMode(Phaser.BlendModes.ADD)

    // Depth 4: Creature
    this.creature = this.add.image(0, 0, 'creature').setDepth(4)

    // Depth 5: Layered fog wisps
    this.fog = [
      this.add.image(0, 0, 'light').setDepth(5).setTint(0x9f9b72).setAlpha(0.10),
      this.add.image(0, 0, 'light').setDepth(5).setTint(0x7c8578).setAlpha(0.08),
    ]

    // Depth 6: Flickering candle glows
    this.glow = lamps.map(() =>
      this.add.image(0, 0, 'light').setDepth(6).setTint(0xeab15a).setBlendMode(Phaser.BlendModes.ADD),
    )

    // Depth 7: Dust & pooled particle bursts
    this.dust = Array.from({ length: 30 }, (_, index) => ({
      mote: this.add.circle(0, 0, index % 5 === 0 ? 1.6 : 0.8, 0xedc27f, 0.3).setDepth(7),
      x: Math.random(),
      y: Math.random(),
      phase: Math.random() * 8,
    }))
    this.particles = new ParticlePool(this, 7)

    // Depth 8: Reactive combat lighting wash
    this.effect = this.add.image(0, 0, 'light').setDepth(8).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD)

    this.layout()
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this)
    this.input.on('pointermove', this.onPointerMove, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this)
      this.input.off('pointermove', this.onPointerMove, this)
      this.load.off(Phaser.Loader.Events.PROGRESS, this.callbacks.progress)
      this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, this.callbacks.error)
    })
    this.callbacks.ready()
  }

  private onPointerMove(pointer: Phaser.Input.Pointer) {
    if (this.reducedMotion || this.quality === 'low') return
    const { width, height } = this.scale.gameSize
    this.pointerX = (pointer.x / Math.max(1, width) - 0.5) * 2
    this.pointerY = (pointer.y / Math.max(1, height) - 0.5) * 2
  }

  private layout() {
    const { width, height } = this.scale.gameSize
    const arena = document.querySelector<HTMLElement>('.arena')?.offsetHeight || height * 0.58
    const scale = Math.max(width / this.plate.width, arena / (this.plate.height * 0.71))
    this.plate.setScale(scale)
    this.plateX = width / 2
    this.plateY = arena * 0.45 + this.plate.displayHeight * 0.08
    this.plate.setPosition(this.plateX, this.plateY)

    const left = this.plateX - this.plate.displayWidth / 2
    const top = this.plateY - this.plate.displayHeight / 2
    const creatureLeft = Math.floor(this.plate.width * 0.21)
    const creatureTop = Math.floor(this.plate.height * 0.275)

    this.creatureBaseScale = scale
    this.creatureX = width / 2
    this.creatureY = top + (creatureTop + 180) * scale
    if (this.currentEnemyId === 'crawling_man') {
      this.creatureX = left + (creatureLeft + this.creature.width / 2) * scale
      this.creatureY = top + (creatureTop + this.creature.height / 2) * scale
    }

    const s = this.creatureBaseScale * this.creatureScale
    this.creature.setPosition(this.creatureX, this.creatureY).setScale(s)
    this.creatureShadow.setPosition(this.creatureX + 10, this.creatureY + 6).setScale(s * 1.03)
    this.rimLight.setPosition(this.creatureX, this.creatureY - 12).setScale(Math.max(1.4, width / 560))

    this.lightning.setPosition(width / 2, arena * 0.35).setSize(width * 0.45, arena * 0.6)
    this.dealerMark.setPosition(width * 0.14, arena * 0.36).setScale(Math.max(0.45, scale * 0.55))
    this.enemyBackdrop.setPosition(width / 2, arena * 0.48).setDisplaySize(width * 0.68, arena * 0.92)

    lamps.forEach(([x, y], index) => {
      this.glow[index].setPosition(left + x * this.plate.displayWidth, top + y * this.plate.displayHeight)
      this.glow[index].setScale(Math.min(2.3, width / 720))
    })

    this.fog[0].setPosition(width / 2, arena * 0.46).setDisplaySize(width * 0.85, arena * 0.54)
    this.fog[1].setPosition(width / 2, arena * 0.52).setDisplaySize(width * 0.95, arena * 0.42)
    this.passingShadow.setPosition(-width * 0.2, arena * 0.44).setDisplaySize(width * 0.28, arena * 0.72)
    this.effect.setPosition(width / 2, arena * 0.49).setScale(Math.max(1.1, width / 520))
  }

  setEnemy(enemyId: EnemyId) {
    if (!this.creature) return
    this.currentEnemyId = enemyId
    const def = getEnemy(enemyId)
    this.creatureScale = def.scale
    const texKey = enemyId === 'crawling_man' ? 'creature' : `enemy-${enemyId}`
    this.creature.setTexture(texKey)
    this.creatureShadow.setTexture(texKey)
    this.tweens.killTweensOf(this.creature)
    this.creature.setTint(def.tint).setAlpha(1)
    this.creatureShadow.setAlpha(0.55)
    this.enemyBackdrop.setAlpha(enemyId === 'crawling_man' ? 0 : 0.92)
    this.layout()
  }

  setQuality(quality: VisualQuality) {
    this.quality = quality
    this.particles?.setQuality(quality)
    const dustLimit = quality === 'high' ? 30 : quality === 'medium' ? 18 : 8
    const rainLimit = quality === 'high' ? 24 : quality === 'medium' ? 12 : 0
    this.dust.forEach(({ mote }, i) => mote.setVisible(!this.reducedMotion && i < dustLimit))
    this.rain.forEach(({ line }, i) => line.setVisible(!this.reducedMotion && i < rainLimit))
  }

  setReducedMotion(value: boolean) {
    this.reducedMotion = value
    this.particles?.setReducedMotion(value)
    if (value) {
      this.cameras.main.resetFX()
      this.cameras.main.setScroll(0, 0).setZoom(1)
      this.trauma = 0
      this.tweens.killTweensOf(this.effect)
      this.tweens.killTweensOf(this.creature)
      this.tweens.killTweensOf(this.passingShadow)
      this.tweens.killTweensOf(this.lightning)
      this.tweens.killTweensOf(this.dealerMark)
      this.effect?.setAlpha(0)
      this.passingShadow?.setAlpha(0)
      this.lightning?.setAlpha(0)
      this.dealerMark?.setAlpha(0)
      this.plate?.setPosition(this.plateX, this.plateY)
      const s = this.creatureBaseScale * this.creatureScale
      this.creature?.setPosition(this.creatureX, this.creatureY).setScale(s)
      this.creatureShadow?.setPosition(this.creatureX + 10, this.creatureY + 6).setScale(s * 1.03)
      this.glow.forEach(lamp => lamp.setAlpha(0.16))
      this.dust.forEach(({ mote }) => mote.setVisible(false))
      this.rain.forEach(({ line }) => line.setVisible(false))
    } else {
      this.setQuality(this.quality)
    }
  }

  triggerAnomaly(kind: 'shadow' | 'freeze' | 'shadow_desync' | 'candle' | 'sigil' | 'lightning') {
    if (this.reducedMotion || !this.sys.isActive()) return
    const now = this.time.now
    if (kind === 'freeze') {
      this.freezeUntil = now + 1350
      return
    }
    if (kind === 'shadow_desync') {
      this.shadowDesyncUntil = now + 1100
      return
    }
    if (kind === 'candle') {
      this.extinguishedLamp = Math.floor(Math.random() * this.glow.length)
      this.extinguishUntil = now + 2200
      return
    }
    if (kind === 'sigil') {
      this.tweens.killTweensOf(this.dealerMark)
      this.dealerMark.setAlpha(0)
      this.tweens.add({
        targets: this.dealerMark,
        alpha: { from: 0, to: 0.22 },
        duration: 450,
        yoyo: true,
        hold: 400,
      })
      return
    }
    if (kind === 'lightning') {
      this.tweens.killTweensOf(this.lightning)
      this.lightning.setAlpha(0.28)
      this.tweens.add({
        targets: this.lightning,
        alpha: 0,
        duration: 240,
        ease: 'Cubic.Out',
      })
      return
    }
    if (kind === 'shadow' && !this.shadowActive) {
      this.shadowActive = true
      const { width } = this.scale.gameSize
      this.passingShadow.setX(-width * 0.15).setAlpha(0.55)
      this.tweens.add({
        targets: this.passingShadow,
        x: width * 1.15,
        alpha: 0,
        duration: 1400,
        ease: 'Sine.InOut',
        onComplete: () => {
          this.shadowActive = false
        },
      })
    }
  }

  triggerEnemyAttack() {
    if (this.reducedMotion || !this.sys.isActive()) return
    this.tweens.killTweensOf(this.creature)
    const base = this.creatureBaseScale * this.creatureScale
    this.tweens.add({
      targets: this.creature,
      scaleX: base * 1.07,
      scaleY: base * 1.07,
      y: this.creatureY + 12,
      duration: 140,
      yoyo: true,
      ease: 'Cubic.Out',
    })
  }

  respond(kind: RoomEffect) {
    if (this.reducedMotion) return
    this.tweens.killTweensOf(this.effect)
    const peak = kind === 'heavy' ? 0.72 : kind === 'enemy' ? 0.48 : 0.56
    this.effect.setTint(effectColors[kind]).setAlpha(peak)
    this.tweens.add({
      targets: this.effect,
      alpha: 0,
      duration: kind === 'heavy' ? 520 : 410,
      ease: 'Cubic.Out',
    })

    // Particle burst mapping
    const burstMap: Partial<Record<RoomEffect, ParticleBurstKind>> = {
      impact: 'lightSlash',
      heavy: 'heavyImpact',
      bleed: 'bleed',
      occult: 'occult',
      ward: 'ward',
      heal: 'heal',
      curse: 'curse',
      reveal: 'occult',
    }
    const burst = burstMap[kind]
    if (burst) {
      const targetY = kind === 'ward' || kind === 'heal' ? this.scale.gameSize.height * 0.65 : this.creatureY
      this.particles.burst(burst, this.creatureX, targetY)
    }

    if (kind === 'heavy') {
      // Brief restrained hit-stop (55ms) + subtle zoom punch on heavy impacts
      this.hitStopUntil = this.time.now + 55
      this.cameras.main.setZoom(1.016)
      this.tweens.add({
        targets: this.cameras.main,
        zoom: 1,
        duration: 240,
        ease: 'Cubic.Out',
      })
    }

    if (kind === 'impact' || kind === 'heavy' || kind === 'enemy' || kind === 'curse' || kind === 'bleed') {
      const add = kind === 'heavy' ? 0.72 : kind === 'enemy' ? 0.55 : 0.34
      this.trauma = Math.min(1, this.trauma + add)
    }

    if (kind === 'impact' || kind === 'heavy' || kind === 'bleed') {
      this.tweens.killTweensOf(this.creature)
      const recoil = kind === 'heavy' ? 15 : 8
      this.creature.setX(this.creatureX + recoil)
      this.creature.setTint(0xffb49a)
      this.time.delayedCall(90, () => {
        if (this.creature?.active) this.creature.setTint(getEnemy(this.currentEnemyId).tint)
      })
      this.tweens.add({
        targets: this.creature,
        x: this.creatureX,
        duration: kind === 'heavy' ? 290 : 180,
        ease: 'Back.Out',
      })
    }

    if (kind === 'victory') {
      this.tweens.add({
        targets: [this.creature, this.creatureShadow],
        alpha: 0.18,
        y: this.creatureY + 14,
        duration: 620,
        ease: 'Cubic.Out',
      })
    }
  }

  update(time: number, delta: number) {
    if (this.reducedMotion) return

    // Trauma-based camera shake runs in real time even during hit-stop
    if (this.trauma > 0) {
      const realDt = Math.min(0.05, delta / 1000)
      this.trauma = Math.max(0, this.trauma - 1.9 * realDt)
      const shake = this.trauma * this.trauma
      this.shakeTime += realDt * 34
      this.cameras.main.setScroll(
        Math.sin(this.shakeTime * 1.7) * 9 * shake,
        Math.sin(this.shakeTime * 2.3) * 6 * shake,
      )
    } else if (this.cameras.main.scrollX !== 0 || this.cameras.main.scrollY !== 0) {
      this.cameras.main.setScroll(0, 0)
    }

    if (time < this.hitStopUntil) return

    this.particles.update(delta)

    const { width, height } = this.scale.gameSize
    const seconds = time / 1000
    const base = this.creatureBaseScale * this.creatureScale

    // Subtle pointer parallax on background plate & creature
    if (this.quality !== 'low') {
      this.plate.setPosition(this.plateX - this.pointerX * 4, this.plateY - this.pointerY * 2)
    }

    // Creature idle breathing (with unnatural freeze anomaly)
    if (time > this.freezeUntil) {
      this.creature.y = this.creatureY + Math.sin(seconds * 1.18) * 1.6
      this.creature.scaleY = base * (1 + Math.sin(seconds * 1.18) * 0.004)
    }

    // Creature shadow (slightly out of sync, or desynced during anomaly)
    const desync = time < this.shadowDesyncUntil ? Math.sin(seconds * 17) * 9 : Math.sin(seconds * 1.18 - 0.8) * 2
    this.creatureShadow.setPosition(this.creatureX + 10 + desync, this.creatureY + 6 + Math.cos(seconds * 0.9) * 1.5)

    // Candle flicker (with rare extinguished candle anomaly)
    this.glow.forEach((lamp, index) => {
      if (index === this.extinguishedLamp && time < this.extinguishUntil) {
        lamp.setAlpha(0.02)
      } else {
        lamp.setAlpha(0.18 + Math.sin(seconds * 5.2 + index * 1.5) * 0.045 + Math.sin(seconds * 11 + index) * 0.025)
      }
    })

    // Layered fog wisps
    this.fog[0].x = width * (0.5 + 0.16 * Math.sin(seconds * 0.17))
    this.fog[1].x = width * (0.5 - 0.14 * Math.sin(seconds * 0.13 + 1.2))

    // Window rain streaks
    if (this.quality !== 'low') {
      const dt = Math.min(0.05, delta / 1000)
      for (const drop of this.rain) {
        if (!drop.line.visible) continue
        drop.y += drop.speed * dt
        drop.x -= drop.speed * 0.14 * dt
        if (drop.y > 0.62) {
          drop.y = 0.02
          drop.x = 0.25 + Math.random() * 0.55
        }
        drop.line.setPosition(drop.x * width, drop.y * height)
      }
    }

    // Dust motes
    for (const { mote, x, y, phase } of this.dust) {
      if (!mote.visible) continue
      mote.setPosition(((x + seconds * 0.009) % 1) * width, ((y + 1 - (seconds * 0.014) % 1) % 1) * height * 0.68)
      mote.setAlpha(0.17 + 0.18 * Math.sin(phase + seconds))
    }
  }
}
