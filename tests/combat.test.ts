import assert from 'node:assert/strict'
import test from 'node:test'
import { createBattle, endTurn, playCard, resolveEnemy } from '../src/combat/battle'
import { cards, type CardId } from '../src/combat/cards'
import { getIntent } from '../src/combat/enemy'

const use = (state: ReturnType<typeof createBattle>, id: CardId) => {
  const card = state.hand.find(card => card.id === id)
  assert.ok(card, `${id} should be in hand`)
  return playCard(state, card.uid, cards[id].target)
}

function assertZones(state: ReturnType<typeof createBattle>) {
  const all = [...state.hand, ...state.draw, ...state.discard, ...state.exhausted]
  assert.equal(all.length, 10)
  assert.deepEqual(all.map(card => card.uid).sort((a, b) => a - b), Array.from({ length: 10 }, (_, index) => index))
}

test('starting hand teaches five cards and the reserve is seeded', () => {
  const state = createBattle(1337)
  assert.deepEqual(state.hand.map(card => card.id), ['strike', 'guard', 'flashlight', 'shove', 'bandage'])
  assert.equal(state.hp, 80)
  assert.equal(state.energy, 3)
  assert.equal(state.draw.length, 5)
  assert.deepEqual(state, createBattle(1337))
  assertZones(state)
})

test('target, cost, damage, and card replay are validated before spending', () => {
  const state = createBattle(1)
  assert.equal(playCard(state, 0, 'self'), undefined)
  assert.equal(state.energy, 3)
  assert.equal(use(state, 'strike')?.damage, 6)
  assert.equal(playCard(state, 0, 'enemy'), undefined)
  assert.equal(state.enemyHp, 42)
  assert.equal(state.discard.length, 1)
  use(state, 'guard')
  use(state, 'shove')
  assert.equal(state.energy, 0)
  assert.equal(use(state, 'bandage'), undefined)
  assertZones(state)
})

test('block and Weak modify damage before turn refresh', () => {
  const state = createBattle(1)
  use(state, 'guard')
  use(state, 'shove')
  assert.equal(state.block, 5)
  assert.ok(endTurn(state))
  assert.equal(state.phase, 'enemy')
  assert.equal(state.energy, 0)
  assert.equal(endTurn(state), false)
  assert.equal(resolveEnemy(state)?.damage, 1)
  assert.equal(state.hp, 79)
  assert.equal(state.block, 0)
  assert.equal(state.energy, 3)
  assert.equal(state.weak, 0)
  assert.equal(state.turn, 2)
  assert.equal(state.hand.length, 5)
  assert.equal(resolveEnemy(state), undefined)
})

test('Flashlight grants block, draws before discarding, and exposes the following intent', () => {
  const state = createBattle(7)
  const result = use(state, 'flashlight')
  assert.equal(result?.drew, 1)
  assert.equal(state.block, 3)
  assert.equal(state.revealed, true)
  assert.equal(getIntent(state.seed, state.turn + 1).kind, 'heavy')
  assertZones(state)
  endTurn(state)
  resolveEnemy(state)
  assert.equal(state.revealed, false)
  assertZones(state)
})

test('Bandage caps healing and exhausts for the encounter', () => {
  const state = createBattle(7)
  state.hp = 78
  assert.equal(use(state, 'bandage')?.healed, 2)
  assert.equal(state.hp, 80)
  for (let turn = 0; turn < 3; turn++) {
    endTurn(state)
    resolveEnemy(state)
    assertZones(state)
  }
  assert.equal(state.exhausted[0].id, 'bandage')
  assert.ok(state.hand.every(card => card.id !== 'bandage'))
})

test('empty draw pile reshuffles discard without leaking cards or randomness', () => {
  const first = createBattle(17)
  const second = createBattle(17)
  for (let turn = 0; turn < 4; turn++) {
    for (const state of [first, second]) {
      endTurn(state)
      resolveEnemy(state)
      assert.equal(state.hand.length, 5)
      assertZones(state)
    }
    assert.deepEqual(first, second)
  }
})

test('enemy patterns apply defense and a one-turn energy penalty', () => {
  const state = createBattle(7)
  for (const intent of ['attack', 'heavy', 'prepare', 'disturb']) {
    assert.equal(state.intent.kind, intent)
    endTurn(state)
    resolveEnemy(state)
    if (intent === 'prepare') {
      assert.equal(state.enemyBlock, 6)
      const result = use(state, 'strike')
      assert.equal(result?.absorbed, 6)
      assert.equal(result?.damage, 0)
    }
  }
  assert.equal(state.energy, 2)
  endTurn(state)
  resolveEnemy(state)
  assert.equal(state.energy, 3)
})

test('victory and defeat are terminal, and a fresh battle restores every zone', () => {
  const win = createBattle(7)
  win.enemyHp = 3
  use(win, 'strike')
  assert.equal(win.enemyHp, 0)
  assert.equal(win.phase, 'won')
  assert.equal(endTurn(win), false)
  assert.equal(use(win, 'guard'), undefined)
  const loss = createBattle(7)
  loss.hp = 4
  endTurn(loss)
  resolveEnemy(loss)
  assert.equal(loss.hp, 0)
  assert.equal(loss.phase, 'lost')
  assert.equal(resolveEnemy(loss), undefined)
  const reset = createBattle(7)
  assert.equal(reset.phase, 'player')
  assertZones(reset)
})
