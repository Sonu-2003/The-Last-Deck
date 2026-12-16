import { cards, rewardPool, starterDeck, type CardId, type CardInstance, type Effect } from './cards'
import {
  attackDamage,
  enemyOrder,
  getEnemy,
  getIntent,
  type EnemyId,
  type Intent,
} from './enemy'
import { addStatus, computeAttackDamage, decayStatus, getStatus, type StatusMap } from './statuses'

export const PLAYER_HP = 80
export const MAX_SANITY = 100
export const ENERGY = 3
export const DRAW_COUNT = 5

export interface Battle {
  seed: number
  rng: number
  phase: 'player' | 'enemy' | 'won' | 'lost'
  turn: number
  enemyId: EnemyId
  hp: number
  maxHp: number
  sanity: number
  enemyHp: number
  enemyMaxHp: number
  block: number
  enemyBlock: number
  energy: number
  maxEnergy: number
  nextTurnEnergyLoss: number
  playerStatuses: StatusMap
  enemyStatuses: StatusMap
  revealed: boolean
  intent: Intent
  deck: CardId[]
  hand: CardInstance[]
  draw: CardInstance[]
  discard: CardInstance[]
  exhausted: CardInstance[]
  nextUid: number
  lastPlayedCardId?: CardId
  livingTriggers: string[]
}

export interface CreateBattleOptions {
  enemyId?: EnemyId
  deck?: readonly CardId[]
  hp?: number
  maxHp?: number
  sanity?: number
}

function nextRng(state: { rng: number }): number {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0
  return state.rng
}

function shuffle(state: { rng: number }, pile: CardInstance[]) {
  for (let index = pile.length - 1; index > 0; index--) {
    const r = nextRng(state)
    const other = Math.floor((r / 0x100000000) * (index + 1))
    const card = pile[index]
    pile[index] = pile[other]
    pile[other] = card
  }
}

function drawCards(state: Battle, count: number) {
  for (let index = 0; index < count; index++) {
    if (!state.draw.length) {
      if (!state.discard.length) break
      state.draw = state.discard.splice(0)
      shuffle(state, state.draw)
    }
    const card = state.draw.shift()
    if (!card) break
    state.hand.push(card)
    const def = cards[card.id]
    if (def.living?.onDraw === 'reveal') {
      state.revealed = true
      if (def.living.whisper) state.livingTriggers.push(def.living.whisper)
    }
  }
}

export function createBattle(seed: number, options: CreateBattleOptions = {}): Battle {
  const enemyId = options.enemyId ?? 'crawling_man'
  const foe = getEnemy(enemyId)
  const isStarterDefault = !options.deck
  const deckList: CardId[] = [...(options.deck ?? starterDeck)]
  const maxHp = options.maxHp ?? PLAYER_HP
  const hp = Math.min(maxHp, options.hp ?? maxHp)
  const sanity = options.sanity ?? MAX_SANITY
  const instances: CardInstance[] = deckList.map((id, uid) => ({ id, uid }))

  const state: Battle = {
    seed,
    rng: seed >>> 0,
    phase: 'player',
    turn: 1,
    enemyId,
    hp,
    maxHp,
    sanity,
    enemyHp: foe.maxHp,
    enemyMaxHp: foe.maxHp,
    block: 0,
    enemyBlock: 0,
    energy: ENERGY,
    maxEnergy: ENERGY,
    nextTurnEnergyLoss: 0,
    playerStatuses: {},
    enemyStatuses: {},
    revealed: false,
    intent: getIntent(seed, 1, enemyId, { playerBlock: 0, enemyHp: foe.maxHp, enemyMaxHp: foe.maxHp }),
    deck: deckList,
    hand: [],
    draw: [],
    discard: [],
    exhausted: [],
    nextUid: instances.length,
    livingTriggers: [],
  }

  if (isStarterDefault) {
    // Preserve the teaching opening hand for the starter deck.
    state.hand = instances.slice(0, DRAW_COUNT)
    state.draw = instances.slice(DRAW_COUNT)
    shuffle(state, state.draw)
  } else {
    state.draw = instances
    shuffle(state, state.draw)
    drawCards(state, DRAW_COUNT)
  }

  return state
}

export interface CardResult {
  damage: number
  absorbed: number
  block: number
  healed: number
  drew: number
  energyGained: number
  hpLost: number
  maxHpLost: number
  sanityDelta: number
  bleedTriggered: number
  statusesApplied: string[]
  cursed: CardId[]
  copied?: CardId
}

function dealAttackHits(
  state: Battle,
  baseDamage: number,
  hits: number,
  result: CardResult,
) {
  for (let i = 0; i < hits; i++) {
    if (state.enemyHp <= 0) break
    const amount = computeAttackDamage(baseDamage, state.playerStatuses, state.enemyStatuses)
    const absorbed = Math.min(state.enemyBlock, amount)
    state.enemyBlock -= absorbed
    const dealt = Math.min(state.enemyHp, amount - absorbed)
    state.enemyHp -= dealt
    result.absorbed += absorbed
    result.damage += dealt
  }
}

function applyEffects(
  state: Battle,
  effects: readonly Effect[],
  result: CardResult,
) {
  for (const effect of effects) {
    switch (effect.kind) {
      case 'damage': {
        dealAttackHits(state, effect.amount, effect.hits ?? 1, result)
        break
      }
      case 'damage_if_blocked': {
        const total = effect.amount + (state.enemyBlock > 0 ? effect.bonus : 0)
        dealAttackHits(state, total, 1, result)
        break
      }
      case 'damage_missing_hp': {
        const missing = Math.max(0, state.maxHp - state.hp)
        const bonus = Math.floor(missing / effect.step) * effect.perMissing
        dealAttackHits(state, effect.base + bonus, 1, result)
        break
      }
      case 'trigger_bleed': {
        const bleed = getStatus(state.enemyStatuses, 'bleed')
        if (bleed > 0) {
          const dealt = Math.min(state.enemyHp, bleed)
          state.enemyHp -= dealt
          result.damage += dealt
          result.bleedTriggered += dealt
        }
        break
      }
      case 'block': {
        state.block += effect.amount
        result.block += effect.amount
        break
      }
      case 'heal': {
        const healed = Math.min(state.maxHp - state.hp, effect.amount)
        state.hp += healed
        result.healed += healed
        break
      }
      case 'draw': {
        const before = state.hand.length
        drawCards(state, effect.amount)
        result.drew += state.hand.length - before
        break
      }
      case 'energy': {
        state.energy += effect.amount
        result.energyGained += effect.amount
        break
      }
      case 'status': {
        const map = effect.target === 'enemy' ? state.enemyStatuses : state.playerStatuses
        addStatus(map, effect.status, effect.amount)
        result.statusesApplied.push(effect.status)
        break
      }
      case 'reveal': {
        state.revealed = true
        break
      }
      case 'lose_hp': {
        const lost = Math.min(state.hp, effect.amount)
        state.hp -= lost
        result.hpLost += lost
        break
      }
      case 'lose_max_hp': {
        state.maxHp = Math.max(1, state.maxHp - effect.amount)
        state.hp = Math.min(state.hp, state.maxHp)
        result.maxHpLost += effect.amount
        break
      }
      case 'sanity': {
        const before = state.sanity
        state.sanity = Math.max(0, Math.min(MAX_SANITY, state.sanity + effect.amount))
        result.sanityDelta += state.sanity - before
        break
      }
      case 'add_curse': {
        const curse: CardInstance = { uid: state.nextUid++, id: effect.cardId }
        if (effect.destination === 'draw') {
          state.draw.push(curse)
          shuffle(state, state.draw)
        } else {
          state.discard.push(curse)
        }
        result.cursed.push(effect.cardId)
        break
      }
      case 'copy_last': {
        if (state.lastPlayedCardId && state.lastPlayedCardId !== 'the_mirror') {
          const prev = cards[state.lastPlayedCardId]
          result.copied = state.lastPlayedCardId
          applyEffects(state, prev.effects, result)
        }
        break
      }
    }
  }
}

export function playCard(state: Battle, uid: number, target: 'self' | 'enemy'): CardResult | undefined {
  const index = state.hand.findIndex(card => card.uid === uid)
  if (state.phase !== 'player' || index < 0) return
  const instance = state.hand[index]
  const card = cards[instance.id]
  if (state.energy < card.cost || target !== card.target) return

  state.energy -= card.cost
  state.hand.splice(index, 1)
  state.livingTriggers = []

  const result: CardResult = {
    damage: 0,
    absorbed: 0,
    block: 0,
    healed: 0,
    drew: 0,
    energyGained: 0,
    hpLost: 0,
    maxHpLost: 0,
    sanityDelta: 0,
    bleedTriggered: 0,
    statusesApplied: [],
    cursed: [],
  }

  applyEffects(state, card.effects, result)

  if (instance.id !== 'the_mirror') {
    state.lastPlayedCardId = instance.id
  }

  const destination = card.tags.includes('exhaust') ? state.exhausted : state.discard
  destination.push(instance)

  if (state.enemyHp <= 0) {
    state.enemyHp = 0
    state.phase = 'won'
  } else if (state.hp <= 0) {
    state.hp = 0
    state.phase = 'lost'
  }

  return result
}

export function endTurn(state: Battle): boolean {
  if (state.phase !== 'player') return false

  for (const card of state.hand) {
    const penalty = cards[card.id].endOfTurnPenalty
    if (!penalty) continue
    if (penalty.sanity) {
      state.sanity = Math.max(0, state.sanity - penalty.sanity)
    }
    if (penalty.hp) {
      state.hp = Math.max(0, state.hp - penalty.hp)
    }
    if (penalty.energyLoss) {
      state.nextTurnEnergyLoss += penalty.energyLoss
    }
  }

  state.phase = 'enemy'
  state.energy = 0
  state.lastPlayedCardId = undefined
  state.discard.push(...state.hand.splice(0))

  decayStatus(state.playerStatuses, 'vulnerable', 1)
  decayStatus(state.playerStatuses, 'mark', 1)
  decayStatus(state.playerStatuses, 'weak', 1)

  if (state.hp <= 0) {
    state.hp = 0
    state.phase = 'lost'
  }

  return true
}

export interface EnemyTurnResult {
  move: Intent
  blocked: number
  damage: number
  bleedDamage: number
  disrupted: boolean
}

export function resolveEnemy(state: Battle): EnemyTurnResult | undefined {
  if (state.phase !== 'enemy') return

  const move = state.intent
  let bleedDamage = 0
  const enemyBleed = getStatus(state.enemyStatuses, 'bleed')
  if (enemyBleed > 0) {
    bleedDamage = Math.min(state.enemyHp, enemyBleed)
    state.enemyHp -= bleedDamage
    decayStatus(state.enemyStatuses, 'bleed', 1)
    if (state.enemyHp <= 0) {
      state.enemyHp = 0
      state.phase = 'won'
      return { move, blocked: 0, damage: 0, bleedDamage, disrupted: false }
    }
  }

  // Clear previous turn's obscured flag before resolving this turn's move.
  decayStatus(state.enemyStatuses, 'obscured', 1)

  let blocked = 0
  let damage = 0
  const disrupted = getStatus(state.enemyStatuses, 'disrupted') > 0

  if (disrupted) {
    decayStatus(state.enemyStatuses, 'disrupted', 1)
    state.enemyBlock = 0
  } else {
    state.enemyBlock = move.block

    if (move.damage > 0) {
      const hits = move.hits || 1
      const perHit = attackDamage(move, state.enemyStatuses, state.playerStatuses)
      for (let i = 0; i < hits; i++) {
        const hitBlocked = Math.min(state.block, perHit)
        state.block -= hitBlocked
        const hitDamage = perHit - hitBlocked
        state.hp = Math.max(0, state.hp - hitDamage)
        blocked += hitBlocked
        damage += hitDamage
      }
      if (getStatus(state.enemyStatuses, 'weak') > 0) {
        decayStatus(state.enemyStatuses, 'weak', 1)
      }
    }

    if (move.heal) {
      state.enemyHp = Math.min(state.enemyMaxHp, state.enemyHp + move.heal)
    }
    if (move.sanityLoss) {
      state.sanity = Math.max(0, state.sanity - move.sanityLoss)
    }
    if (move.playerStatus) {
      for (const app of move.playerStatus) {
        addStatus(state.playerStatuses, app.status, app.amount)
      }
    }
    if (move.enemyStatus) {
      for (const app of move.enemyStatus) {
        addStatus(state.enemyStatuses, app.status, app.amount)
      }
    }
    if (move.addCurse) {
      state.discard.push({ uid: state.nextUid++, id: move.addCurse })
    }
    if (move.obscureNext) {
      addStatus(state.enemyStatuses, 'obscured', 1)
    }
    if (move.energyLoss) {
      state.nextTurnEnergyLoss += move.energyLoss
    }
  }

  decayStatus(state.enemyStatuses, 'vulnerable', 1)
  decayStatus(state.enemyStatuses, 'mark', 1)

  const result: EnemyTurnResult = { move, blocked, damage, bleedDamage, disrupted }

  if (state.hp <= 0) {
    state.hp = 0
    state.phase = 'lost'
    return result
  }

  state.turn++
  state.phase = 'player'
  state.block = getStatus(state.playerStatuses, 'ward')
  state.energy = Math.max(0, state.maxEnergy - state.nextTurnEnergyLoss)
  state.nextTurnEnergyLoss = 0
  state.revealed = false
  state.livingTriggers = []
  state.intent = getIntent(state.seed, state.turn, state.enemyId, {
    playerBlock: state.block,
    enemyHp: state.enemyHp,
    enemyMaxHp: state.enemyMaxHp,
  })
  drawCards(state, DRAW_COUNT)

  const playerBleed = getStatus(state.playerStatuses, 'bleed')
  if (playerBleed > 0) {
    state.hp = Math.max(0, state.hp - playerBleed)
    decayStatus(state.playerStatuses, 'bleed', 1)
    if (state.hp <= 0) {
      state.hp = 0
      state.phase = 'lost'
    }
  }

  return result
}

export function generateRewardChoices(seed: number, count = 3): CardId[] {
  const rngState = { rng: (seed ^ 0x9e3779b9) >>> 0 }
  const commons = rewardPool.filter(id => cards[id].rarity === 'Common')
  const uncommons = rewardPool.filter(id => cards[id].rarity === 'Uncommon')
  const rares = rewardPool.filter(id => cards[id].rarity === 'Rare')

  const chosen: CardId[] = []
  let guard = 0
  while (chosen.length < count && guard < 40) {
    guard++
    const roll = (nextRng(rngState) / 0x100000000) * 100
    const bucket = roll < 60 ? commons : roll < 90 ? uncommons : rares
    if (!bucket.length) continue
    const pick = bucket[Math.floor((nextRng(rngState) / 0x100000000) * bucket.length)]
    if (!chosen.includes(pick)) chosen.push(pick)
  }
  return chosen
}

export function nextEnemyId(current: EnemyId): EnemyId {
  const idx = enemyOrder.indexOf(current)
  return enemyOrder[(idx + 1) % enemyOrder.length]
}
