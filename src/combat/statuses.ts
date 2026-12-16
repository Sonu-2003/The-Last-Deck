export type StatusId =
  | 'weak'
  | 'vulnerable'
  | 'bleed'
  | 'strength'
  | 'mark'
  | 'ward'
  | 'disrupted'
  | 'obscured'

export type StatusMap = Partial<Record<StatusId, number>>

export interface StatusDefinition {
  id: StatusId
  name: string
  tone: 'buff' | 'debuff' | 'horror'
  description: string
  decay: 'turn_end' | 'attack' | 'permanent' | 'next_turn'
}

export const statuses: Readonly<Record<StatusId, StatusDefinition>> = {
  weak: {
    id: 'weak',
    name: 'Weak',
    tone: 'debuff',
    description: 'Deals 25% less attack damage (rounded down). Decreases by 1 after attacking.',
    decay: 'attack',
  },
  vulnerable: {
    id: 'vulnerable',
    name: 'Vulnerable',
    tone: 'debuff',
    description: 'Takes 50% more attack damage (rounded down). Decreases by 1 at end of turn.',
    decay: 'turn_end',
  },
  bleed: {
    id: 'bleed',
    name: 'Bleed',
    tone: 'debuff',
    description: 'Loses HP equal to stacks at the start of its turn, ignoring Block, then decreases by 1.',
    decay: 'turn_end',
  },
  strength: {
    id: 'strength',
    name: 'Strength',
    tone: 'buff',
    description: 'Adds +1 damage per stack to every Attack hit.',
    decay: 'permanent',
  },
  mark: {
    id: 'mark',
    name: 'Mark',
    tone: 'debuff',
    description: 'Takes +1 extra damage per stack from each Attack hit. Decreases by 1 at end of turn.',
    decay: 'turn_end',
  },
  ward: {
    id: 'ward',
    name: 'Ward',
    tone: 'buff',
    description: 'Gain Block equal to stacks at the start of your turn.',
    decay: 'permanent',
  },
  disrupted: {
    id: 'disrupted',
    name: 'Disrupted',
    tone: 'horror',
    description: 'Next enemy action is cancelled.',
    decay: 'next_turn',
  },
  obscured: {
    id: 'obscured',
    name: 'Obscured',
    tone: 'horror',
    description: 'Enemy intent is hidden until the turn resolves.',
    decay: 'next_turn',
  },
}

export function getStatus(map: StatusMap, id: StatusId): number {
  return map[id] ?? 0
}

export function addStatus(map: StatusMap, id: StatusId, amount: number): void {
  if (amount <= 0) return
  map[id] = (map[id] ?? 0) + amount
}

export function decayStatus(map: StatusMap, id: StatusId, amount = 1): void {
  const current = map[id] ?? 0
  if (current <= amount) {
    delete map[id]
  } else {
    map[id] = current - amount
  }
}

export function computeAttackDamage(
  base: number,
  attacker: StatusMap,
  defender: StatusMap,
): number {
  let damage = base + getStatus(attacker, 'strength') + getStatus(defender, 'mark')
  if (damage < 0) damage = 0
  if (getStatus(attacker, 'weak') > 0) {
    damage = Math.floor(damage * 0.75)
  }
  if (getStatus(defender, 'vulnerable') > 0) {
    damage = Math.floor(damage * 1.5)
  }
  return Math.max(0, damage)
}
