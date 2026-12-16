import Phaser from 'phaser'
import { artUrl } from '../art'
import { getEnemy, type EnemyId } from '../combat/enemy'

export type RoomEffect = 'impact' | 'heavy' | 'ward' | 'reveal' | 'heal' | 'curse' | 'enemy' | 'victory'

const effectColors: Record<RoomEffect, number> = {
  impact: 0xca5234,
  heavy: 0xff6b3d,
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

export class Room extends Phaser.Scene {
  private plate!: Phaser.GameObjects.Image
  private creature!: Phaser.GameObjects.Image
  private creatureX = 0
  private creatureY = 0
  private creatureScale = 1
  private creatureBaseScale = 1
  private fog!: Phaser.GameObjects.Image
  private shadow!: Phaser.GameObjects.Image
  private glow: Phaser.GameObjects.Image[] = []
  private dust: Dust[] = []
  private effect!: Phaser.GameObjects.Image
  private reducedMotion = false
  private freezeUntil = 0
  private shadowActive = false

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
    for (let index = 0; index < 5; index++) {
      this.load.image(`engraving-${index}`, artUrl(`engraving-${index}`))
    }
  }

  create() {
    const light = this.textures.createCanvas('light', 128, 128)!
    const context = light.context
    const gradient = context.createRadialGradient(64, 64, 1, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255,255,255,.92)')
    gradient.addColorStop(0.22, 'rgba(255,255,255,.47)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
    light.refresh()

    this.plate = this.add.image(0, 0, 'hall')
    this.shadow = this.add.image(0, 0, 'light').setTint(0x050304).setAlpha(0)
    this.creature = this.add.image(0, 0, 'creature')
    this.fog = this.add.image(0, 0, 'light').setTint(0x9f9b72).setAlpha(0.11)
    this.glow = lamps.map(() => this.add.image(0, 0, 'light').setTint(0xeab15a).setBlendMode(Phaser.BlendModes.ADD))
    this.effect = this.add.image(0, 0, 'light').setAlpha(0).setBlendMode(Phaser.BlendModes.ADD)
    this.dust = Array.from({ length: 30 }, (_, index) => ({
      mote: this.add.circle(0, 0, index % 5 === 0 ? 1.6 : 0.8, 0xedc27f, 0.3),
      x: Math.random(),
      y: Math.random(),
      phase: Math.random() * 8,
    }))

    this.layout()
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this)
      this.load.off(Phaser.Loader.Events.PROGRESS, this.callbacks.progress)
      this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, this.callbacks.error)
    })
    this.callbacks.ready()
  }

  private layout() {
    const { width, height } = this.scale.gameSize
    const arena = document.querySelector<HTMLElement>('.arena')?.offsetHeight || height * 0.58
    const scale = Math.max(width / this.plate.width, arena / (this.plate.height * 0.71))
    this.plate.setScale(scale)
    this.plate.setPosition(width / 2, arena * 0.45 + this.plate.displayHeight * 0.08)
    const left = this.plate.x - this.plate.displayWidth / 2
    const top = this.plate.y - this.plate.displayHeight / 2
    const creatureLeft = Math.floor(this.plate.width * 0.21)
    const creatureTop = Math.floor(this.plate.height * 0.275)
    this.creatureX = left + (creatureLeft + this.creature.width / 2) * scale
    this.creatureY = top + (creatureTop + this.creature.height / 2) * scale
    this.creatureBaseScale = scale
    this.creature.setPosition(this.creatureX, this.creatureY).setScale(this.creatureScale * scale)
    lamps.forEach(([x, y], index) => {
      this.glow[index].setPosition(left + x * this.plate.displayWidth, top + y * this.plate.displayHeight)
      this.glow[index].setScale(Math.min(2.3, width / 720))
    })
    this.fog.setPosition(width / 2, arena * 0.46).setDisplaySize(width * 0.85, arena * 0.54)
    this.shadow.setPosition(-width * 0.2, arena * 0.44).setDisplaySize(width * 0.28, arena * 0.72)
    this.effect.setPosition(width / 2, arena * 0.49).setScale(Math.max(1.1, width / 520))
  }

  setEnemy(enemyId: EnemyId) {
    if (!this.creature) return
    const def = getEnemy(enemyId)
    this.creatureScale = def.scale
    this.tweens.killTweensOf(this.creature)
    this.creature.setTint(def.tint)
    this.creature.setAlpha(1)
    this.creature.setPosition(this.creatureX, this.creatureY)
    this.creature.setScale(this.creatureBaseScale * this.creatureScale)
  }

  setReducedMotion(value: boolean) {
    this.reducedMotion = value
    if (value) {
      this.cameras.main.resetFX()
      this.tweens.killTweensOf(this.effect)
      this.tweens.killTweensOf(this.creature)
      this.tweens.killTweensOf(this.shadow)
      this.effect?.setAlpha(0)
      this.shadow?.setAlpha(0)
      this.creature?.setPosition(this.creatureX, this.creatureY).setScale(this.creatureBaseScale * this.creatureScale)
      this.glow.forEach(lamp => lamp.setAlpha(0.16))
      this.dust.forEach(({ mote }) => mote.setVisible(false))
    } else {
      this.dust.forEach(({ mote }) => mote.setVisible(true))
    }
  }

  triggerAnomaly(kind: 'shadow' | 'freeze') {
    if (this.reducedMotion || !this.sys.isActive()) return
    if (kind === 'freeze') {
      this.freezeUntil = this.time.now + 1300
      return
    }
    if (kind === 'shadow' && !this.shadowActive) {
      this.shadowActive = true
      const { width } = this.scale.gameSize
      this.shadow.setX(-width * 0.15).setAlpha(0.55)
      this.tweens.add({
        targets: this.shadow,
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

  respond(kind: RoomEffect) {
    if (this.reducedMotion) return
    this.tweens.killTweensOf(this.effect)
    const peak = kind === 'heavy' ? 0.72 : kind === 'enemy' ? 0.48 : 0.58
    this.effect.setTint(effectColors[kind]).setAlpha(peak)
    this.tweens.add({
      targets: this.effect,
      alpha: 0,
      duration: kind === 'heavy' ? 520 : 410,
      ease: 'Cubic.Out',
    })

    if (kind === 'impact' || kind === 'heavy' || kind === 'enemy' || kind === 'curse') {
      const duration = kind === 'heavy' ? 210 : kind === 'enemy' ? 170 : 100
      const intensity = kind === 'heavy' ? 0.0055 : kind === 'enemy' ? 0.004 : 0.0022
      this.cameras.main.shake(duration, intensity)
    }

    if (kind === 'impact' || kind === 'heavy') {
      this.tweens.killTweensOf(this.creature)
      const recoil = kind === 'heavy' ? 14 : 7
      this.creature.setX(this.creatureX + recoil)
      this.tweens.add({
        targets: this.creature,
        x: this.creatureX,
        duration: kind === 'heavy' ? 280 : 180,
        ease: 'Back.Out',
      })
    }

    if (kind === 'victory') {
      this.tweens.add({
        targets: this.creature,
        alpha: 0.25,
        y: this.creatureY + 12,
        duration: 600,
        ease: 'Cubic.Out',
      })
    }
  }

  update(time: number) {
    if (this.reducedMotion) return
    const { width, height } = this.scale.gameSize
    const seconds = time / 1000
    if (time > this.freezeUntil) {
      const base = this.creatureBaseScale * this.creatureScale
      this.creature.y = this.creatureY + Math.sin(seconds * 1.18) * 1.45
      this.creature.scaleY = base * (1 + Math.sin(seconds * 1.18) * 0.003)
    }
    this.glow.forEach((lamp, index) => {
      lamp.setAlpha(0.18 + Math.sin(seconds * 5.2 + index * 1.5) * 0.045 + Math.sin(seconds * 11 + index) * 0.025)
    })
    this.fog.x = width * (0.5 + 0.16 * Math.sin(seconds * 0.17))
    for (const { mote, x, y, phase } of this.dust) {
      mote.setPosition(((x + seconds * 0.009) % 1) * width, ((y + 1 - (seconds * 0.014) % 1) % 1) * height * 0.68)
      mote.setAlpha(0.17 + 0.18 * Math.sin(phase + seconds))
    }
  }
}
