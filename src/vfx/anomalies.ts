export type AnomalyId =
  | 'shadow_cross'
  | 'creature_freeze'
  | 'shadow_desync'
  | 'candle_extinguish'
  | 'dealer_sigil'
  | 'distant_lightning'
  | 'card_twitch'
  | 'card_glitch'
  | 'whisper'

export interface AnomalySpec {
  id: AnomalyId
  weight: number
  minCooldownMs: number
}

export const anomalyCatalog: readonly AnomalySpec[] = [
  { id: 'shadow_cross', weight: 1.2, minCooldownMs: 22000 },
  { id: 'creature_freeze', weight: 1.0, minCooldownMs: 25000 },
  { id: 'shadow_desync', weight: 1.1, minCooldownMs: 20000 },
  { id: 'candle_extinguish', weight: 0.9, minCooldownMs: 28000 },
  { id: 'dealer_sigil', weight: 0.65, minCooldownMs: 36000 },
  { id: 'distant_lightning', weight: 0.85, minCooldownMs: 26000 },
  { id: 'card_twitch', weight: 1.3, minCooldownMs: 16000 },
  { id: 'card_glitch', weight: 1.1, minCooldownMs: 18000 },
  { id: 'whisper', weight: 0.8, minCooldownMs: 24000 },
]

export class AnomalyScheduler {
  private lastGlobalAt = 0
  private lastById = new Map<AnomalyId, number>()

  constructor(
    private globalCooldownMs = 11000,
    private baseChance = 0.22,
  ) {}

  reset() {
    this.lastGlobalAt = 0
    this.lastById.clear()
  }

  poll(now: number, sanity = 100): AnomalyId | undefined {
    if (now - this.lastGlobalAt < this.globalCooldownMs) return undefined
    const sanityBonus = sanity < 60 ? 0.14 : sanity < 85 ? 0.06 : 0
    if (Math.random() > this.baseChance + sanityBonus) return undefined

    const eligible = anomalyCatalog.filter(spec => {
      const last = this.lastById.get(spec.id) ?? 0
      return now - last >= spec.minCooldownMs
    })
    if (!eligible.length) return undefined

    const totalWeight = eligible.reduce((sum, spec) => sum + spec.weight, 0)
    let pick = Math.random() * totalWeight
    for (const spec of eligible) {
      pick -= spec.weight
      if (pick <= 0) {
        this.lastGlobalAt = now
        this.lastById.set(spec.id, now)
        return spec.id
      }
    }
    return undefined
  }
}
