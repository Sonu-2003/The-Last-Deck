import type { StatusId } from './statuses'

export type CardId =
  | 'strike'
  | 'guard'
  | 'flashlight'
  | 'shove'
  | 'bandage'
  | 'iron_poker'
  | 'salt_circle'
  | 'rusty_scalpel'
  | 'barricade_door'
  | 'desperate_swing'
  | 'cold_focus'
  | 'mark_the_flesh'
  | 'bloodletting'
  | 'serrated_edge'
  | 'hemorrhage'
  | 'dead_mans_hand'
  | 'forbidden_knowledge'
  | 'the_mirror'
  | 'candle_ward'
  | 'blood_contract'
  | 'lights_out'
  | 'the_watcher'
  | 'crimson_rite'
  | 'dread'
  | 'bleeding_ink'
  | 'hollow_echo'

export type CardType = 'Attack' | 'Skill' | 'Power' | 'Cursed'
export type CardRarity = 'Starter' | 'Common' | 'Uncommon' | 'Rare' | 'Cursed'
export type CardSfx = 'strike' | 'heavy' | 'guard' | 'light' | 'shove' | 'heal' | 'curse' | 'status'
export type CardVfx = 'impact' | 'heavy' | 'ward' | 'reveal' | 'heal' | 'curse'

export type Effect =
  | { kind: 'damage'; amount: number; hits?: number }
  | { kind: 'damage_if_blocked'; amount: number; bonus: number }
  | { kind: 'damage_missing_hp'; base: number; perMissing: number; step: number }
  | { kind: 'trigger_bleed' }
  | { kind: 'block'; amount: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'draw'; amount: number }
  | { kind: 'energy'; amount: number }
  | { kind: 'status'; target: 'enemy' | 'self'; status: StatusId; amount: number }
  | { kind: 'reveal' }
  | { kind: 'lose_hp'; amount: number }
  | { kind: 'lose_max_hp'; amount: number }
  | { kind: 'sanity'; amount: number }
  | { kind: 'add_curse'; cardId: CardId; destination: 'draw' | 'discard' }
  | { kind: 'copy_last' }

export interface LivingHooks {
  onDraw?: 'reveal'
  whisper?: string
}

export interface EndOfTurnPenalty {
  sanity?: number
  hp?: number
  energyLoss?: number
}

export interface CardDefinition {
  name: string
  cost: number
  type: CardType
  rarity: CardRarity
  target: 'enemy' | 'self'
  description: string
  effects: readonly Effect[]
  art: number
  sfx: CardSfx
  vfx: CardVfx
  tags: readonly string[]
  living?: LivingHooks
  endOfTurnPenalty?: EndOfTurnPenalty
}

export const cards: Readonly<Record<CardId, CardDefinition>> = {
  // ── STARTER (5) ──────────────────────────────────────────────────────────
  strike: {
    name: 'Strike', cost: 1, type: 'Attack', rarity: 'Starter', target: 'enemy',
    description: 'Deal 6 damage.',
    effects: [{ kind: 'damage', amount: 6 }],
    art: 0, sfx: 'strike', vfx: 'impact', tags: [],
  },
  guard: {
    name: 'Guard', cost: 1, type: 'Skill', rarity: 'Starter', target: 'self',
    description: 'Gain 5 Block.',
    effects: [{ kind: 'block', amount: 5 }],
    art: 1, sfx: 'guard', vfx: 'ward', tags: ['block'],
  },
  flashlight: {
    name: 'Flashlight', cost: 1, type: 'Skill', rarity: 'Starter', target: 'self',
    description: 'Gain 3 Block. Draw 1. Reveal its following move.',
    effects: [{ kind: 'block', amount: 3 }, { kind: 'draw', amount: 1 }, { kind: 'reveal' }],
    art: 2, sfx: 'light', vfx: 'reveal', tags: ['block'],
  },
  shove: {
    name: 'Shove', cost: 1, type: 'Attack', rarity: 'Starter', target: 'enemy',
    description: 'Deal 3 damage. Apply 1 Weak.',
    effects: [{ kind: 'damage', amount: 3 }, { kind: 'status', target: 'enemy', status: 'weak', amount: 1 }],
    art: 3, sfx: 'shove', vfx: 'impact', tags: ['weak'],
  },
  bandage: {
    name: 'Bandage', cost: 1, type: 'Skill', rarity: 'Starter', target: 'self',
    description: 'Restore 5 HP. Exhaust.',
    effects: [{ kind: 'heal', amount: 5 }],
    art: 4, sfx: 'heal', vfx: 'heal', tags: ['exhaust'],
  },

  // ── COMMON (8) ───────────────────────────────────────────────────────────
  iron_poker: {
    name: 'Iron Poker', cost: 1, type: 'Attack', rarity: 'Common', target: 'enemy',
    description: 'Deal 8 damage. +4 damage if the enemy has Block.',
    effects: [{ kind: 'damage_if_blocked', amount: 8, bonus: 4 }],
    art: 0, sfx: 'strike', vfx: 'impact', tags: ['block'],
  },
  salt_circle: {
    name: 'Salt Circle', cost: 1, type: 'Skill', rarity: 'Common', target: 'self',
    description: 'Gain 7 Block.',
    effects: [{ kind: 'block', amount: 7 }],
    art: 1, sfx: 'guard', vfx: 'ward', tags: ['block'],
  },
  rusty_scalpel: {
    name: 'Rusty Scalpel', cost: 1, type: 'Attack', rarity: 'Common', target: 'enemy',
    description: 'Deal 4 damage. Apply 3 Bleed.',
    effects: [{ kind: 'damage', amount: 4 }, { kind: 'status', target: 'enemy', status: 'bleed', amount: 3 }],
    art: 4, sfx: 'strike', vfx: 'impact', tags: ['bleed'],
  },
  barricade_door: {
    name: 'Barricade', cost: 2, type: 'Skill', rarity: 'Common', target: 'self',
    description: 'Gain 12 Block. Draw 1 card.',
    effects: [{ kind: 'block', amount: 12 }, { kind: 'draw', amount: 1 }],
    art: 1, sfx: 'guard', vfx: 'ward', tags: ['block'],
  },
  desperate_swing: {
    name: 'Desperate Swing', cost: 1, type: 'Attack', rarity: 'Common', target: 'enemy',
    description: 'Deal 4 damage 2 times.',
    effects: [{ kind: 'damage', amount: 4, hits: 2 }],
    art: 0, sfx: 'strike', vfx: 'impact', tags: [],
  },
  cold_focus: {
    name: 'Cold Focus', cost: 0, type: 'Skill', rarity: 'Common', target: 'self',
    description: 'Gain 1 Energy. Lose 3 Sanity. Exhaust.',
    effects: [{ kind: 'energy', amount: 1 }, { kind: 'sanity', amount: -3 }],
    art: 2, sfx: 'light', vfx: 'reveal', tags: ['exhaust', 'sanity'],
  },
  mark_the_flesh: {
    name: 'Mark the Flesh', cost: 0, type: 'Skill', rarity: 'Common', target: 'enemy',
    description: 'Apply 2 Mark. Draw 1 card.',
    effects: [{ kind: 'status', target: 'enemy', status: 'mark', amount: 2 }, { kind: 'draw', amount: 1 }],
    art: 3, sfx: 'status', vfx: 'reveal', tags: ['mark'],
  },
  bloodletting: {
    name: 'Bloodletting', cost: 0, type: 'Skill', rarity: 'Common', target: 'self',
    description: 'Lose 4 HP. Gain 2 Energy.',
    effects: [{ kind: 'lose_hp', amount: 4 }, { kind: 'energy', amount: 2 }],
    art: 4, sfx: 'curse', vfx: 'curse', tags: [],
  },

  // ── UNCOMMON (6) ─────────────────────────────────────────────────────────
  serrated_edge: {
    name: 'Serrated Edge', cost: 1, type: 'Attack', rarity: 'Uncommon', target: 'enemy',
    description: 'Deal 5 damage. Apply 4 Bleed.',
    effects: [{ kind: 'damage', amount: 5 }, { kind: 'status', target: 'enemy', status: 'bleed', amount: 4 }],
    art: 0, sfx: 'strike', vfx: 'impact', tags: ['bleed'],
  },
  hemorrhage: {
    name: 'Hemorrhage', cost: 2, type: 'Attack', rarity: 'Uncommon', target: 'enemy',
    description: 'Deal 10 damage. Trigger the enemy’s Bleed immediately.',
    effects: [{ kind: 'damage', amount: 10 }, { kind: 'trigger_bleed' }],
    art: 4, sfx: 'heavy', vfx: 'heavy', tags: ['bleed'],
  },
  dead_mans_hand: {
    name: "Dead Man's Hand", cost: 1, type: 'Attack', rarity: 'Uncommon', target: 'enemy',
    description: 'Deal 6 damage, +4 for every 15 HP you are missing.',
    effects: [{ kind: 'damage_missing_hp', base: 6, perMissing: 4, step: 15 }],
    art: 3, sfx: 'heavy', vfx: 'heavy', tags: [],
  },
  forbidden_knowledge: {
    name: 'Forbidden Knowledge', cost: 0, type: 'Skill', rarity: 'Uncommon', target: 'self',
    description: 'Draw 3 cards. Lose 10 Sanity. Shuffle a Dread into your draw pile.',
    effects: [
      { kind: 'draw', amount: 3 },
      { kind: 'sanity', amount: -10 },
      { kind: 'add_curse', cardId: 'dread', destination: 'draw' },
    ],
    art: 2, sfx: 'curse', vfx: 'curse', tags: ['sanity', 'curse'],
  },
  the_mirror: {
    name: 'The Mirror', cost: 1, type: 'Skill', rarity: 'Uncommon', target: 'self',
    description: 'Repeat the last card played this turn. Lose 4 HP.',
    effects: [{ kind: 'copy_last' }, { kind: 'lose_hp', amount: 4 }],
    art: 2, sfx: 'light', vfx: 'reveal', tags: [],
  },
  candle_ward: {
    name: 'Candle Ward', cost: 1, type: 'Power', rarity: 'Uncommon', target: 'self',
    description: 'Gain 3 Ward (3 Block at the start of each turn). Exhaust.',
    effects: [{ kind: 'status', target: 'self', status: 'ward', amount: 3 }],
    art: 1, sfx: 'guard', vfx: 'ward', tags: ['exhaust', 'ward', 'block'],
  },

  // ── RARE (4) ─────────────────────────────────────────────────────────────
  blood_contract: {
    name: 'Blood Contract', cost: 0, type: 'Attack', rarity: 'Rare', target: 'enemy',
    description: 'Deal 18 damage. Permanently lose 4 Max HP.',
    effects: [{ kind: 'damage', amount: 18 }, { kind: 'lose_max_hp', amount: 4 }],
    art: 4, sfx: 'heavy', vfx: 'heavy', tags: [],
  },
  lights_out: {
    name: 'Lights Out', cost: 2, type: 'Skill', rarity: 'Rare', target: 'self',
    description: 'Disrupt the enemy’s next action. Lose 8 Sanity. Add a Dread to discard.',
    effects: [
      { kind: 'status', target: 'enemy', status: 'disrupted', amount: 1 },
      { kind: 'sanity', amount: -8 },
      { kind: 'add_curse', cardId: 'dread', destination: 'discard' },
    ],
    art: 3, sfx: 'curse', vfx: 'curse', tags: ['disrupt', 'sanity', 'curse', 'exhaust'],
  },
  the_watcher: {
    name: 'The Watcher', cost: 1, type: 'Power', rarity: 'Rare', target: 'self',
    description: 'Living: Reveals the next intent when drawn. Play: Gain 1 Strength and apply 2 Mark. Exhaust.',
    effects: [
      { kind: 'status', target: 'self', status: 'strength', amount: 1 },
      { kind: 'status', target: 'enemy', status: 'mark', amount: 2 },
    ],
    art: 2, sfx: 'status', vfx: 'reveal', tags: ['exhaust', 'strength', 'mark'],
    living: { onDraw: 'reveal', whisper: 'It already knows your next move.' },
  },
  crimson_rite: {
    name: 'Crimson Rite', cost: 1, type: 'Power', rarity: 'Rare', target: 'self',
    description: 'Gain 2 Strength. Lose 6 HP. Exhaust.',
    effects: [{ kind: 'status', target: 'self', status: 'strength', amount: 2 }, { kind: 'lose_hp', amount: 6 }],
    art: 4, sfx: 'curse', vfx: 'heavy', tags: ['exhaust', 'strength'],
  },

  // ── CURSED (3) ───────────────────────────────────────────────────────────
  dread: {
    name: 'Dread', cost: 1, type: 'Cursed', rarity: 'Cursed', target: 'self',
    description: 'Exhaust. If left in hand at end of turn, lose 5 Sanity.',
    effects: [],
    art: 3, sfx: 'curse', vfx: 'curse', tags: ['exhaust', 'curse', 'sanity'],
    endOfTurnPenalty: { sanity: 5 },
  },
  bleeding_ink: {
    name: 'Bleeding Ink', cost: 1, type: 'Cursed', rarity: 'Cursed', target: 'self',
    description: 'Exhaust. If left in hand at end of turn, lose 3 HP.',
    effects: [],
    art: 4, sfx: 'curse', vfx: 'curse', tags: ['exhaust', 'curse'],
    endOfTurnPenalty: { hp: 3 },
  },
  hollow_echo: {
    name: 'Hollow Echo', cost: 1, type: 'Cursed', rarity: 'Cursed', target: 'self',
    description: 'Exhaust. If left in hand at end of turn, lose 1 Energy next turn.',
    effects: [],
    art: 2, sfx: 'curse', vfx: 'curse', tags: ['exhaust', 'curse'],
    endOfTurnPenalty: { energyLoss: 1 },
  },
}

export const rewardPool: readonly CardId[] = (Object.keys(cards) as CardId[]).filter(id => {
  const r = cards[id].rarity
  return r === 'Common' || r === 'Uncommon' || r === 'Rare'
})

export interface CardInstance {
  uid: number
  id: CardId
}

// A teaching hand introduces all five verbs. The reserve is shuffled by seed.
export const starterDeck: readonly CardId[] = [
  'strike', 'guard', 'flashlight', 'shove', 'bandage',
  'strike', 'strike', 'strike', 'guard', 'guard',
]
