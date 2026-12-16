import Phaser from 'phaser'
import type { VisualQuality } from '../systems/settings'

export type ParticleBurstKind = 'lightSlash' | 'heavyImpact' | 'bleed' | 'occult' | 'heal' | 'ward' | 'curse'

interface PooledParticle {
  sprite: Phaser.GameObjects.Arc
  active: boolean
  vx: number
  vy: number
  gravity: number
  life: number
  maxLife: number
  startAlpha: number
  startScale: number
  endScale: number
}

const POOL_SIZE = 64

export class ParticlePool {
  private pool: PooledParticle[] = []
  private quality: VisualQuality = 'high'
  private reducedMotion = false

  constructor(scene: Phaser.Scene, depth = 7) {
    for (let i = 0; i < POOL_SIZE; i++) {
      const sprite = scene.add.circle(0, 0, 2.5, 0xffffff, 0).setDepth(depth).setVisible(false)
      this.pool.push({
        sprite,
        active: false,
        vx: 0,
        vy: 0,
        gravity: 0,
        life: 0,
        maxLife: 1,
        startAlpha: 1,
        startScale: 1,
        endScale: 0,
      })
    }
  }

  setQuality(quality: VisualQuality) {
    this.quality = quality
  }

  setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced
    if (reduced) {
      for (const p of this.pool) {
        p.active = false
        p.sprite.setVisible(false)
      }
    }
  }

  burst(kind: ParticleBurstKind, x: number, y: number) {
    if (this.reducedMotion) return
    const mult = this.quality === 'high' ? 1 : this.quality === 'medium' ? 0.65 : 0.35
    const baseCount =
      kind === 'heavyImpact' ? 22 : kind === 'lightSlash' ? 12 : kind === 'curse' ? 16 : 14
    const count = Math.max(3, Math.round(baseCount * mult))

    let spawned = 0
    for (const p of this.pool) {
      if (p.active) continue
      if (spawned >= count) break
      spawned++
      this.initParticle(p, kind, x, y)
    }
  }

  private initParticle(p: PooledParticle, kind: ParticleBurstKind, x: number, y: number) {
    p.active = true
    const angle = Math.random() * Math.PI * 2
    let color = 0xffd79a
    let speed = 60 + Math.random() * 110
    let radius = 2.2
    p.gravity = 0
    p.maxLife = 0.35 + Math.random() * 0.25
    p.startAlpha = 0.85
    p.startScale = 1
    p.endScale = 0.1

    switch (kind) {
      case 'lightSlash': {
        color = Math.random() < 0.5 ? 0xf2b578 : 0xca5234
        const slashAngle = -0.55 + (Math.random() - 0.5) * 0.4
        const dir = Math.random() < 0.5 ? 1 : -1
        p.vx = Math.cos(slashAngle) * speed * 1.4 * dir
        p.vy = Math.sin(slashAngle) * speed * 1.4 * dir
        p.maxLife = 0.26 + Math.random() * 0.15
        radius = 1.8
        break
      }
      case 'heavyImpact': {
        color = Math.random() < 0.45 ? 0xff7a4d : 0xf5d08a
        speed = 90 + Math.random() * 190
        p.vx = Math.cos(angle) * speed
        p.vy = Math.sin(angle) * speed - 25
        p.gravity = 160
        p.maxLife = 0.45 + Math.random() * 0.28
        radius = 2.8 + Math.random() * 1.4
        break
      }
      case 'bleed': {
        color = Math.random() < 0.6 ? 0x9e2323 : 0x5c1114
        p.vx = (Math.random() - 0.5) * 70
        p.vy = -20 + Math.random() * 40
        p.gravity = 240
        p.maxLife = 0.48 + Math.random() * 0.25
        radius = 2.2 + Math.random() * 1.2
        break
      }
      case 'occult': {
        color = Math.random() < 0.5 ? 0xc79fe0 : 0xf4cf8b
        p.vx = Math.cos(angle) * 45
        p.vy = Math.sin(angle) * 45 - 25
        p.maxLife = 0.5 + Math.random() * 0.3
        radius = 2.0
        break
      }
      case 'heal': {
        color = Math.random() < 0.5 ? 0xa5c27c : 0xe3ddb0
        p.vx = (Math.random() - 0.5) * 44
        p.vy = -45 - Math.random() * 55
        p.maxLife = 0.55 + Math.random() * 0.3
        radius = 2.1
        break
      }
      case 'ward': {
        color = 0xe8c787
        p.vx = Math.cos(angle) * 55
        p.vy = Math.sin(angle) * 30 - 15
        p.maxLife = 0.38 + Math.random() * 0.2
        radius = 2.0
        break
      }
      case 'curse': {
        color = Math.random() < 0.5 ? 0x73324d : 0x2a1420
        p.vx = (Math.random() - 0.5) * 65
        p.vy = -30 - Math.random() * 45
        p.maxLife = 0.6 + Math.random() * 0.3
        radius = 3.2
        p.startAlpha = 0.72
        break
      }
    }

    if (kind !== 'lightSlash' && kind !== 'heavyImpact' && kind !== 'bleed' && kind !== 'heal' && kind !== 'curse') {
      // already set vx/vy above
    }

    p.life = 0
    p.sprite
      .setPosition(x + (Math.random() - 0.5) * 26, y + (Math.random() - 0.5) * 26)
      .setRadius(radius)
      .setFillStyle(color, p.startAlpha)
      .setScale(p.startScale)
      .setVisible(true)
  }

  update(deltaMs: number) {
    const dt = Math.min(0.05, deltaMs / 1000)
    for (const p of this.pool) {
      if (!p.active) continue
      p.life += dt
      const t = p.life / p.maxLife
      if (t >= 1) {
        p.active = false
        p.sprite.setVisible(false)
        continue
      }
      p.vy += p.gravity * dt
      p.sprite.x += p.vx * dt
      p.sprite.y += p.vy * dt
      p.sprite.setAlpha(p.startAlpha * (1 - t))
      p.sprite.setScale(p.startScale + (p.endScale - p.startScale) * t)
    }
  }
}
