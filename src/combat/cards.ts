export type CardId = 'strike' | 'guard' | 'flashlight' | 'shove' | 'bandage'
export type Effect =
  | { kind: 'damage' | 'block' | 'heal' | 'draw' | 'weak'; amount: number }
  | { kind: 'reveal' }

interface CardDefinition {
  name: string
  cost: number
  type: 'Attack' | 'Skill'
  rarity: 'Starter'
  target: 'enemy' | 'self'
  description: string
  effects: readonly Effect[]
  art: number
  sfx: 'strike' | 'guard' | 'light' | 'shove' | 'heal'
  vfx: 'impact' | 'ward' | 'reveal' | 'heal'
  tags: readonly string[]
}

export const cards: Readonly<Record<CardId, CardDefinition>> = {
  strike: {
    name: 'Strike', cost: 1, type: 'Attack', rarity: 'Starter', target: 'enemy',
    description: 'Deal 6 damage.', effects: [{ kind: 'damage', amount: 6 }],
    art: 0, sfx: 'strike', vfx: 'impact', tags: [],
  },
  guard: {
    name: 'Guard', cost: 1, type: 'Skill', rarity: 'Starter', target: 'self',
    description: 'Gain 5 Block.', effects: [{ kind: 'block', amount: 5 }],
    art: 1, sfx: 'guard', vfx: 'ward', tags: [],
  },
  flashlight: {
    name: 'Flashlight', cost: 1, type: 'Skill', rarity: 'Starter', target: 'self',
    description: 'Gain 3 Block. Draw 1. Reveal its following move.',
    effects: [{ kind: 'block', amount: 3 }, { kind: 'draw', amount: 1 }, { kind: 'reveal' }],
    art: 2, sfx: 'light', vfx: 'reveal', tags: [],
  },
  shove: {
    name: 'Shove', cost: 1, type: 'Attack', rarity: 'Starter', target: 'enemy',
    description: 'Deal 3 damage. Its next attack deals 25% less.',
    effects: [{ kind: 'damage', amount: 3 }, { kind: 'weak', amount: 1 }],
    art: 3, sfx: 'shove', vfx: 'impact', tags: ['weak'],
  },
  bandage: {
    name: 'Bandage', cost: 1, type: 'Skill', rarity: 'Starter', target: 'self',
    description: 'Restore 5 HP. Exhaust for this fight.',
    effects: [{ kind: 'heal', amount: 5 }],
    art: 4, sfx: 'heal', vfx: 'heal', tags: ['exhaust'],
  },
}

export interface CardInstance {
  uid: number
  id: CardId
}

// A teaching hand introduces all five verbs. The reserve is shuffled by seed.
export const starterDeck: readonly CardId[] = [
  'strike', 'guard', 'flashlight', 'shove', 'bandage',
  'strike', 'strike', 'strike', 'guard', 'guard',
]
