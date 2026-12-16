import { cards, starterDeck, type CardInstance } from './cards'
import { attackDamage, enemy, getIntent, type Intent } from './enemy'

export const PLAYER_HP = 80
export const ENERGY = 3
export const DRAW_COUNT = 5

export interface Battle {
  seed: number
  rng: number
  phase: 'player' | 'enemy' | 'won' | 'lost'
  turn: number
  hp: number
  enemyHp: number
  block: number
  enemyBlock: number
  energy: number
  weak: number
  revealed: boolean
  intent: Intent
  hand: CardInstance[]
  draw: CardInstance[]
  discard: CardInstance[]
  exhausted: CardInstance[]
}

function shuffle(state: Battle, pile: CardInstance[]) {
  for (let index = pile.length - 1; index > 0; index--) {
    state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0
    const other = Math.floor(state.rng / 0x100000000 * (index + 1))
    const card = pile[index]
    pile[index] = pile[other]
    pile[other] = card
  }
}

function drawCards(state: Battle, count: number) {
  for (let index = 0; index < count; index++) {
    if (!state.draw.length) {
      state.draw = state.discard.splice(0)
      shuffle(state, state.draw)
    }
    const card = state.draw.shift()
    if (!card) break
    state.hand.push(card)
  }
}

export function createBattle(seed: number): Battle {
  const instances = starterDeck.map((id, uid) => ({ id, uid }))
  const state: Battle = {
    seed, rng: seed >>> 0, phase: 'player', turn: 1, hp: PLAYER_HP,
    enemyHp: enemy.maxHp, block: 0, enemyBlock: 0, energy: ENERGY, weak: 0,
    revealed: false, intent: getIntent(seed, 1), hand: instances.slice(0, DRAW_COUNT),
    draw: instances.slice(DRAW_COUNT), discard: [], exhausted: [],
  }
  shuffle(state, state.draw)
  return state
}

interface CardResult {
  damage: number
  absorbed: number
  block: number
  healed: number
  drew: number
}

export function playCard(state: Battle, uid: number, target: 'self' | 'enemy'): CardResult | undefined {
  const index = state.hand.findIndex(card => card.uid === uid)
  if (state.phase !== 'player' || index < 0) return
  const instance = state.hand[index]
  const card = cards[instance.id]
  if (state.energy < card.cost || target !== card.target) return

  state.energy -= card.cost
  state.hand.splice(index, 1)
  const result: CardResult = { damage: 0, absorbed: 0, block: 0, healed: 0, drew: 0 }
  for (const effect of card.effects) {
    switch (effect.kind) {
      case 'damage': {
        result.absorbed = Math.min(state.enemyBlock, effect.amount)
        state.enemyBlock -= result.absorbed
        result.damage = Math.min(state.enemyHp, effect.amount - result.absorbed)
        state.enemyHp -= result.damage
        break
      }
      case 'block':
        state.block += effect.amount
        result.block += effect.amount
        break
      case 'heal':
        result.healed = Math.min(PLAYER_HP - state.hp, effect.amount)
        state.hp += result.healed
        break
      case 'weak':
        state.weak += effect.amount
        break
      case 'draw': {
        const before = state.hand.length
        drawCards(state, effect.amount)
        result.drew += state.hand.length - before
        break
      }
      case 'reveal':
        state.revealed = true
        break
    }
  }
  const destination = card.tags.includes('exhaust') ? state.exhausted : state.discard
  destination.push(instance)
  if (state.enemyHp === 0) state.phase = 'won'
  return result
}

export function endTurn(state: Battle): boolean {
  if (state.phase !== 'player') return false
  state.phase = 'enemy'
  state.energy = 0
  state.discard.push(...state.hand.splice(0))
  return true
}

export function resolveEnemy(state: Battle) {
  if (state.phase !== 'enemy') return
  const move = state.intent
  const damage = attackDamage(move, state.weak)
  const blocked = Math.min(state.block, damage)
  state.block -= blocked
  state.hp = Math.max(0, state.hp - (damage - blocked))
  if (move.damage > 0 && state.weak > 0) state.weak--
  state.enemyBlock = move.block
  const result = { move, blocked, damage: damage - blocked }
  if (state.hp === 0) {
    state.phase = 'lost'
    return result
  }
  state.turn++
  state.intent = getIntent(state.seed, state.turn)
  state.phase = 'player'
  state.block = 0
  state.energy = ENERGY - move.energyLoss
  state.revealed = false
  drawCards(state, DRAW_COUNT)
  return result
}
