import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createBattle,
  endTurn,
  generateRewardChoices,
  nextEnemyId,
  playCard,
  resolveEnemy,
  type Battle,
} from '../src/combat/battle'
import { cards, type CardId } from '../src/combat/cards'
import { enemyOrder, getEnemy, getIntent } from '../src/combat/enemy'
import { getStatus } from '../src/combat/statuses'

const use = (state: Battle, id: CardId) => {
  const card = state.hand.find(c => c.id === id)
  assert.ok(card, `${id} should be in hand`)
  return playCard(state, card.uid, cards[id].target)
}

function assertZones(state: Battle, expectedTotal?: number) {
  const all = [...state.hand, ...state.draw, ...state.discard, ...state.exhausted]
  if (expectedTotal !== undefined) assert.equal(all.length, expectedTotal)
  const uids = all.map(card => card.uid).sort((a, b) => a - b)
  assert.equal(new Set(uids).size, all.length, 'each card instance must have a unique uid')
}

test('starting hand teaches five cards and the reserve is seeded', () => {
  const state = createBattle(1337)
  assert.deepEqual(state.hand.map(card => card.id), ['strike', 'guard', 'flashlight', 'shove', 'bandage'])
  assert.equal(state.hp, 80)
  assert.equal(state.energy, 3)
  assert.equal(state.draw.length, 5)
  assert.deepEqual(state, createBattle(1337))
  assertZones(state, 10)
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
  assertZones(state, 10)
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
  assert.equal(getStatus(state.enemyStatuses, 'weak'), 0)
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
  assertZones(state, 10)
  endTurn(state)
  resolveEnemy(state)
  assert.equal(state.revealed, false)
  assertZones(state, 10)
})

test('Bandage caps healing and exhausts for the encounter', () => {
  const state = createBattle(7)
  state.hp = 78
  assert.equal(use(state, 'bandage')?.healed, 2)
  assert.equal(state.hp, 80)
  for (let turn = 0; turn < 3; turn++) {
    endTurn(state)
    resolveEnemy(state)
    assertZones(state, 10)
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
      assertZones(state, 10)
    }
    assert.deepEqual(first, second)
  }
})

test('enemy patterns apply defense and a one-turn energy penalty', () => {
  const state = createBattle(7)
  for (const intent of ['attack', 'heavy', 'defend', 'debuff']) {
    assert.equal(state.intent.kind, intent)
    endTurn(state)
    resolveEnemy(state)
    if (intent === 'defend') {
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
  assertZones(reset, 10)
})

test('status effects: Bleed, Mark, Strength, Vulnerable, and Ward interact and decay properly', () => {
  // status effects test: 6 cards -> ensure hemorrhage is in hand or use 5 + draw
  const state = createBattle(42, {
    deck: ['rusty_scalpel', 'mark_the_flesh', 'desperate_swing', 'crimson_rite', 'hemorrhage'],
  })
  state.hand.push({ uid: 99, id: 'candle_ward' })
  state.energy = 10
  use(state, 'rusty_scalpel')
  assert.equal(getStatus(state.enemyStatuses, 'bleed'), 3)

  use(state, 'mark_the_flesh')
  assert.equal(getStatus(state.enemyStatuses, 'mark'), 2)

  use(state, 'crimson_rite')
  assert.equal(getStatus(state.playerStatuses, 'strength'), 2)
  assert.equal(state.hp, 74)

  // Desperate Swing: 4 base + 2 Strength + 2 Mark = 8 per hit * 2 = 16
  const swing = use(state, 'desperate_swing')
  assert.equal(swing?.damage, 16)

  // Hemorrhage: 10 + 2 Strength + 2 Mark = 14 + 3 Bleed = 17
  const hemo = use(state, 'hemorrhage')
  assert.equal(hemo?.bleedTriggered, 3)
  assert.equal(hemo?.damage, 17)

  use(state, 'candle_ward')
  assert.equal(getStatus(state.playerStatuses, 'ward'), 3)

  endTurn(state)
  const res = resolveEnemy(state)
  // Enemy bleed ticked for 3 and decayed to 2; Mark decayed from 2 to 1
  assert.equal(res?.bleedDamage, 3)
  assert.equal(getStatus(state.enemyStatuses, 'bleed'), 2)
  assert.equal(getStatus(state.enemyStatuses, 'mark'), 1)
  // Ward granted 3 Block at start of player turn
  assert.equal(state.block, 3)
})

test('horror cards: Blood Contract, The Mirror, Lights Out, Dead Mans Hand, Forbidden Knowledge, The Watcher', () => {
  // Blood Contract + Dead Man's Hand
  const s1 = createBattle(9, {
    deck: ['blood_contract', 'dead_mans_hand', 'strike', 'guard', 'guard'],
  })
  const bc = use(s1, 'blood_contract')
  assert.equal(bc?.damage, 18)
  assert.equal(bc?.maxHpLost, 4)
  assert.equal(s1.maxHp, 76)
  s1.hp = 46 // missing 30 HP -> floor(30/15)*4 = +8 -> 6 + 8 = 14
  const dmh = use(s1, 'dead_mans_hand')
  assert.equal(dmh?.damage, 14)

  // The Mirror copies last non-Mirror card and cannot loop on itself
  const s2 = createBattle(9, {
    deck: ['strike', 'the_mirror', 'the_mirror', 'guard', 'guard'],
  })
  use(s2, 'strike')
  const mir = use(s2, 'the_mirror')
  assert.equal(mir?.copied, 'strike')
  assert.equal(mir?.damage, 6)
  assert.equal(mir?.hpLost, 4)
  // Second mirror still copies Strike (not The Mirror), preventing infinite/noop self-copy
  const mir2 = use(s2, 'the_mirror')
  assert.equal(mir2?.copied, 'strike')

  // Lights Out disrupts enemy action, drains sanity, adds Dread
  const s3 = createBattle(9, {
    deck: ['lights_out', 'guard', 'guard', 'guard', 'guard'],
  })
  const lo = use(s3, 'lights_out')
  assert.equal(lo?.sanityDelta, -8)
  assert.deepEqual(lo?.cursed, ['dread'])
  assert.equal(getStatus(s3.enemyStatuses, 'disrupted'), 1)
  endTurn(s3)
  const enemyRes = resolveEnemy(s3)
  assert.equal(enemyRes?.disrupted, true)
  assert.equal(enemyRes?.damage, 0)
  assert.equal(s3.hp, 80)

  // Forbidden Knowledge draws 3, loses 10 sanity, shuffles Dread
  const s4 = createBattle(9, {
    deck: ['forbidden_knowledge', 'strike', 'strike', 'strike', 'strike'],
  })
  s4.draw = [
    { uid: 10, id: 'guard' },
    { uid: 11, id: 'guard' },
    { uid: 12, id: 'guard' },
  ]
  const fk = use(s4, 'forbidden_knowledge')
  assert.equal(fk?.drew, 3)
  assert.equal(fk?.sanityDelta, -10)
  assert.deepEqual(fk?.cursed, ['dread'])

  // The Watcher living hook reveals intent on draw
  const s5 = createBattle(9, {
    deck: ['the_watcher', 'strike', 'strike', 'strike', 'strike'],
  })
  assert.equal(s5.revealed, true)
  use(s5, 'the_watcher')
  assert.equal(getStatus(s5.playerStatuses, 'strength'), 1)
  assert.equal(getStatus(s5.enemyStatuses, 'mark'), 2)
})

test('Cursed cards penalize if left in hand at end of turn, and exhaust when played', () => {
  const s = createBattle(11, {
    deck: ['dread', 'bleeding_ink', 'hollow_echo', 'guard', 'guard'],
  })
  // Play hollow_echo to exhaust it
  use(s, 'hollow_echo')
  assert.equal(s.exhausted.length, 1)
  assert.equal(s.exhausted[0].id, 'hollow_echo')

  // Leave dread (-5 sanity) and bleeding_ink (-3 hp) in hand
  endTurn(s)
  assert.equal(s.sanity, 95)
  assert.equal(s.hp, 77)
})

test('all 5 enemies have distinct tactical patterns and state transitions', () => {
  assert.equal(enemyOrder.length, 5)
  for (const id of enemyOrder) {
    const def = getEnemy(id)
    assert.ok(def.maxHp >= 44)
    assert.equal(nextEnemyId(id) !== id, true)
  }

  // The Nurse reacts to high player Block (>= 8) on turn 2
  const lowBlockIntent = getIntent(10, 2, 'the_nurse', { playerBlock: 2 })
  const highBlockIntent = getIntent(10, 2, 'the_nurse', { playerBlock: 10 })
  assert.equal(lowBlockIntent.name, 'Check Pulse')
  assert.equal(highBlockIntent.name, 'Forceful Sedation')

  // The Collector obscures next intent on Snatch
  const col = createBattle(10, { enemyId: 'the_collector' })
  endTurn(col)
  resolveEnemy(col) // Turn 1: Catalog (adds bleeding_ink)
  assert.ok(col.discard.some(c => c.id === 'bleeding_ink'))
  endTurn(col)
  resolveEnemy(col) // Turn 2: Snatch (obscures next)
  assert.equal(getStatus(col.enemyStatuses, 'obscured'), 1)
})

test('reward generation produces 3 distinct valid cards deterministically', () => {
  const r1 = generateRewardChoices(1647)
  const r2 = generateRewardChoices(1647)
  assert.deepEqual(r1, r2)
  assert.equal(r1.length, 3)
  assert.equal(new Set(r1).size, 3)
  for (const id of r1) {
    assert.ok(['Common', 'Uncommon', 'Rare'].includes(cards[id].rarity))
  }
})
