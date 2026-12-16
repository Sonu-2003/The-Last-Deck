export type IntentKind = 'attack' | 'heavy' | 'prepare' | 'disturb'

export interface Intent {
  kind: IntentKind
  name: string
  damage: number
  block: number
  energyLoss: number
}

const pattern: readonly Intent[] = [
  { kind: 'attack', name: 'Raking Claws', damage: 8, block: 0, energyLoss: 0 },
  { kind: 'heavy', name: 'Hollow Lunge', damage: 16, block: 0, energyLoss: 0 },
  { kind: 'prepare', name: 'Recoil', damage: 0, block: 6, energyLoss: 0 },
  { kind: 'disturb', name: 'Dead Whisper', damage: 4, block: 0, energyLoss: 1 },
]

export const enemy = { name: 'The Crawling Man', maxHp: 48 }

export function getIntent(seed: number, turn: number): Intent {
  const move = pattern[(turn - 1) % pattern.length]
  // The opening stays readable. Later cycles can add up to two damage.
  const variation = turn > 4 && move.damage ? ((seed >>> 0) + turn * 13) % 3 : 0
  return { ...move, damage: move.damage + variation }
}

export function attackDamage(intent: Intent, weak: number): number {
  return weak > 0 ? Math.floor(intent.damage * 0.75) : intent.damage
}
