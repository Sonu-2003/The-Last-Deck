import type { VisualQuality } from '../systems/settings'

export type ScreenEffectKind = 'flash' | 'darken' | 'sanity' | 'aberration' | 'scratches'

export class ScreenEffects {
  private pulseTimer = 0
  private reducedMotion = false
  private quality: VisualQuality = 'high'
  private sanityLevel = 100

  constructor(
    private stage: HTMLElement,
    private overlay: HTMLElement,
  ) {}

  setQuality(quality: VisualQuality) {
    this.quality = quality
    this.stage.dataset.quality = quality
  }

  setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced
    if (reduced) {
      clearTimeout(this.pulseTimer)
      this.overlay.dataset.fx = ''
    }
  }

  setSanity(sanity: number) {
    this.sanityLevel = Math.max(0, Math.min(100, sanity))
    const tier = this.sanityLevel <= 40 ? 'low' : this.sanityLevel <= 75 ? 'strained' : 'steady'
    this.stage.dataset.sanity = tier
  }

  trigger(kind: ScreenEffectKind, durationMs = 260) {
    if (this.reducedMotion) return
    if (this.quality === 'low' && (kind === 'aberration' || kind === 'scratches')) return
    clearTimeout(this.pulseTimer)
    this.overlay.dataset.fx = ''
    void this.overlay.offsetWidth
    this.overlay.dataset.fx = kind
    this.pulseTimer = window.setTimeout(() => {
      this.overlay.dataset.fx = ''
    }, durationMs)
  }

  destroy() {
    clearTimeout(this.pulseTimer)
  }
}
