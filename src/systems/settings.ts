export const buses = ['master', 'music', 'ambience', 'sfx', 'ui', 'horror'] as const
export type Bus = typeof buses[number]
export const qualities = ['high', 'medium', 'low'] as const
export type VisualQuality = typeof qualities[number]

export interface Settings {
  version: 1
  volume: Record<Bus, number>
  reducedMotion: boolean
  quality: VisualQuality
}

const storageKey = 'the-last-deck.settings'
const volumeDefaults = { master: 0.65, music: 0.48, ambience: 0.7, sfx: 0.8, ui: 0.68, horror: 0.65 }

export function parseSettings(raw: string | null, preferReducedMotion: boolean): Settings {
  const settings: Settings = {
    version: 1,
    volume: { ...volumeDefaults },
    reducedMotion: preferReducedMotion,
    quality: 'high',
  }
  try {
    const data = JSON.parse(raw ?? 'null')
    if (data?.version !== 1) return settings
    for (const bus of buses) {
      const value = data.volume?.[bus]
      if (typeof value === 'number' && Number.isFinite(value)) {
        settings.volume[bus] = Math.min(1, Math.max(0, value))
      }
    }
    if (typeof data.reducedMotion === 'boolean') settings.reducedMotion = data.reducedMotion
    if (qualities.includes(data.quality)) settings.quality = data.quality
  } catch {
    // Storage from a different or interrupted client can safely be ignored.
  }
  return settings
}

export function loadSettings(): Settings {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  try {
    return parseSettings(localStorage.getItem(storageKey), reduced)
  } catch {
    return parseSettings(null, reduced)
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings))
  } catch {
    // Private browsing and sandboxed embeds can restrict storage.
  }
}
