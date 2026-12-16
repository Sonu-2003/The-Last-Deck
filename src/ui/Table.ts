import { artUrl } from '../art'
import { Mixer, type Cue } from '../audio/mixer'
import {
  createBattle,
  endTurn,
  generateRewardChoices,
  MAX_SANITY,
  nextEnemyId,
  playCard,
  PLAYER_HP,
  resolveEnemy,
} from '../combat/battle'
import { cards, starterDeck, type CardId, type CardInstance } from '../combat/cards'
import { attackDamage, enemyOrder, getEnemy, getIntent, type EnemyId } from '../combat/enemy'
import { extractKeywords } from '../combat/keywords'
import { getStatus, statuses, type StatusId, type StatusMap } from '../combat/statuses'
import type { Room, RoomEffect } from '../scenes/Room'
import { buses, loadSettings, saveSettings, type VisualQuality } from '../systems/settings'
import { AnomalyScheduler } from '../vfx/anomalies'
import { ScreenEffects } from '../vfx/screenEffects'
import { icon } from './markup'

const FIRST_SEED = 1647
const ROMAN = ['I', 'II', 'III', 'IV', 'V']
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

const busLabel = {
  master: 'Master',
  music: 'Music',
  ambience: 'Ambience',
  sfx: 'Effects',
  ui: 'Card and menu sounds',
  horror: 'Horror and stingers',
}

type DeckTab = 'deck' | 'draw' | 'discard' | 'exhausted'

export class Table {
  private runDeck: CardId[] = [...starterDeck]
  private enemyId: EnemyId = 'crawling_man'
  private encounterIndex = 0
  private state = createBattle(FIRST_SEED)
  private selected: number | undefined
  private hoveredCardId: CardId | undefined
  private settings = loadSettings()
  private mixer = new Mixer(this.settings)
  private session = 0
  private inBattle = false
  private cardButtons = new Map<number, HTMLButtonElement>()
  private combatTimer = 0
  private outcomeTimer = 0
  private numberTimer = 0
  private anomalyTimer = 0
  private rewardTimers: number[] = []
  private lastMaster = this.settings.volume.master || 0.65
  private activeDeckTab: DeckTab = 'deck'
  private screenFx!: ScreenEffects
  private anomalies = new AnomalyScheduler()

  private stage = get('game-stage')
  private battle = get('battle')
  private boot = get('boot')
  private begin = get<HTMLButtonElement>('begin')
  private hand = get('hand')
  private foe = get<HTMLButtonElement>('enemy')
  private confirm = get<HTMLButtonElement>('confirm-card')
  private pass = get<HTMLButtonElement>('end-turn')
  private modal = get<HTMLDialogElement>('settings')
  private deckModal = get<HTMLDialogElement>('deck-dialog')
  private reward = get('reward')
  private outcome = get('outcome')

  constructor(private room: Room) {
    this.screenFx = new ScreenEffects(this.stage, get('screen-fx'))
    this.begin.addEventListener('click', () => {
      void this.mixer.unlock().then(() => this.mixer.play('draw'))
      this.playTransition(() => {
        this.boot.hidden = true
        this.stage.classList.remove('booted')
        this.startRun()
      })
    })
    get('restart').addEventListener('click', () => {
      this.session++
      this.startRun()
      this.mixer.play('draw')
    })
    get('skip-reward').addEventListener('click', () => this.advanceEncounter())
    this.foe.addEventListener('click', () => this.commitSelection('enemy'))
    this.confirm.addEventListener('click', () => this.commitSelection())
    this.pass.addEventListener('click', () => this.finishTurn())
    get('open-settings').addEventListener('click', () => this.modal.showModal())
    get('close-settings').addEventListener('click', () => {
      this.modal.close()
      get('open-settings').focus()
    })
    get('open-deck').addEventListener('click', () => this.openDeck('deck'))
    get('pile-draw').addEventListener('click', () => this.openDeck('draw'))
    get('pile-discard').addEventListener('click', () => this.openDeck('discard'))
    get('pile-exhaust').addEventListener('click', () => this.openDeck('exhausted'))
    get('close-deck').addEventListener('click', () => {
      this.deckModal.close()
      get('open-deck').focus()
    })
    this.deckModal.addEventListener('click', event => {
      if (event.target === this.deckModal) this.deckModal.close()
    })
    for (const tab of this.deckModal.querySelectorAll<HTMLButtonElement>('.deck-tab')) {
      tab.addEventListener('click', () => {
        this.activeDeckTab = tab.dataset.pile as DeckTab
        this.renderDeckModal()
      })
    }
    get('sound').addEventListener('click', () => {
      if (this.settings.volume.master > 0) {
        this.lastMaster = this.settings.volume.master
        this.settings.volume.master = 0
      } else {
        this.settings.volume.master = this.lastMaster
      }
      this.syncSettings()
      this.syncSound()
      if (this.inBattle) void this.mixer.unlock()
    })
    this.setupSettings()
    this.syncSound()
    this.stage.classList.add('booted')

    document.addEventListener('keydown', event => this.key(event))
    window.addEventListener('pagehide', () => this.mixer.suspend())
    window.addEventListener('pageshow', event => {
      if (event.persisted && this.inBattle) void this.mixer.unlock()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.mixer.suspend()
      else if (this.inBattle) void this.mixer.unlock()
    })
    this.render()
  }

  progress(value: number) {
    const progress = get('loading')
    progress.setAttribute('aria-valuenow', String(Math.round(value * 100)))
    progress.style.setProperty('--loaded', String(value))
  }

  ready() {
    this.progress(1)
    this.begin.disabled = false
    get('boot-copy').textContent = 'A hand waits for you in the dark.'
    this.applyMotion()
  }

  loadError() {
    get('boot-copy').textContent = 'The room could not be loaded. Reload to try again.'
  }

  private clearTimers() {
    clearTimeout(this.combatTimer)
    clearTimeout(this.outcomeTimer)
    clearTimeout(this.numberTimer)
    clearInterval(this.anomalyTimer)
    for (const timer of this.rewardTimers) clearTimeout(timer)
    this.rewardTimers = []
  }

  private startRun() {
    this.runDeck = [...starterDeck]
    this.enemyId = 'crawling_man'
    this.encounterIndex = 0
    this.startEncounter(true)
  }

  private startEncounter(isFreshRun: boolean, carry?: { hp: number; maxHp: number; sanity: number }) {
    this.clearTimers()
    get('hit-number').textContent = ''
    this.inBattle = true
    const seed = FIRST_SEED + this.session + this.encounterIndex * 17
    this.state = isFreshRun
      ? createBattle(seed)
      : createBattle(seed, {
          enemyId: this.enemyId,
          deck: this.runDeck,
          hp: carry ? Math.min(carry.maxHp, carry.hp + 8) : PLAYER_HP,
          maxHp: carry?.maxHp ?? PLAYER_HP,
          sanity: carry?.sanity ?? MAX_SANITY,
        })
    this.selected = undefined
    this.hoveredCardId = undefined
    this.cardButtons.clear()
    this.hand.replaceChildren()
    this.outcome.hidden = true
    this.reward.hidden = true
    this.battle.inert = false
    this.stage.dataset.phase = 'player'
    if (this.room.sys.isActive()) {
      this.room.setEnemy(this.enemyId)
      this.room.setQuality(this.settings.quality)
    }
    this.anomalies.reset()
    this.screenFx.setSanity(this.state.sanity)
    this.startAnomalyLoop()
    const foe = getEnemy(this.enemyId)
    this.announce(
      isFreshRun
        ? 'Your turn. Select a card to see where it can be played.'
        : `${foe.name} emerges from the dark.`,
    )
    this.render()
    this.pass.focus({ preventScroll: true })
  }

  private playTransition(onMid: () => void) {
    if (this.settings.reducedMotion) {
      onMid()
      return
    }
    const veil = get('transition-veil')
    veil.classList.remove('active')
    void veil.offsetWidth
    veil.classList.add('active')
    window.setTimeout(onMid, 160)
    window.setTimeout(() => veil.classList.remove('active'), 420)
  }

  private startAnomalyLoop() {
    clearInterval(this.anomalyTimer)
    this.anomalyTimer = window.setInterval(() => {
      if (!this.inBattle || this.settings.reducedMotion || this.state.phase !== 'player') return
      const id = this.anomalies.poll(performance.now(), this.state.sanity)
      if (!id) return
      switch (id) {
        case 'shadow_cross':
          this.room.triggerAnomaly('shadow')
          break
        case 'creature_freeze':
          this.room.triggerAnomaly('freeze')
          break
        case 'shadow_desync':
          this.room.triggerAnomaly('shadow_desync')
          break
        case 'candle_extinguish':
          this.room.triggerAnomaly('candle')
          break
        case 'dealer_sigil':
          this.room.triggerAnomaly('sigil')
          break
        case 'distant_lightning':
          this.room.triggerAnomaly('lightning')
          this.screenFx.trigger('flash', 200)
          break
        case 'whisper':
          this.mixer.play('whisper')
          break
        case 'card_twitch':
        case 'card_glitch': {
          const buttons = [...this.cardButtons.values()]
          if (!buttons.length) break
          const target = buttons[Math.floor(Math.random() * buttons.length)]
          const cls = id === 'card_twitch' ? 'twitch' : 'glitch'
          target.classList.add(cls)
          window.setTimeout(() => target.classList.remove(cls), cls === 'twitch' ? 340 : 190)
          break
        }
      }
    }, 3500)
  }

  private setupSettings() {
    const mix = get('mix')
    for (const bus of buses) {
      const label = document.createElement('label')
      label.className = 'volume-control'
      const slider = document.createElement('input')
      slider.type = 'range'
      slider.min = '0'
      slider.max = '100'
      slider.value = String(Math.round(this.settings.volume[bus] * 100))
      slider.id = `volume-${bus}`
      slider.addEventListener('input', () => {
        this.settings.volume[bus] = Number(slider.value) / 100
        if (bus === 'master' && this.settings.volume.master > 0) this.lastMaster = this.settings.volume.master
        this.syncSettings()
        this.syncSound()
      })
      label.append(busLabel[bus], slider)
      mix.append(label)
    }
    const quality = get<HTMLSelectElement>('quality')
    quality.value = this.settings.quality
    quality.addEventListener('change', () => {
      this.settings.quality = quality.value as VisualQuality
      this.syncSettings()
      this.applyMotion()
    })
    const motion = get<HTMLInputElement>('motion')
    motion.checked = this.settings.reducedMotion
    motion.addEventListener('change', () => {
      this.settings.reducedMotion = motion.checked
      this.syncSettings()
      this.applyMotion()
    })
  }

  private syncSettings() {
    saveSettings(this.settings)
    this.mixer.sync()
  }

  private applyMotion() {
    this.stage.classList.toggle('reduce-motion', this.settings.reducedMotion)
    this.screenFx.setReducedMotion(this.settings.reducedMotion)
    this.screenFx.setQuality(this.settings.quality)
    if (this.room.sys.isActive()) {
      this.room.setReducedMotion(this.settings.reducedMotion)
      this.room.setQuality(this.settings.quality)
    }
  }

  private syncSound() {
    const sound = get<HTMLButtonElement>('sound')
    const muted = this.settings.volume.master === 0
    sound.innerHTML = icon(muted ? 'mute' : 'sound')
    sound.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound')
    sound.title = muted ? 'Unmute sound' : 'Mute sound'
    get<HTMLInputElement>('volume-master').value = String(Math.round(this.settings.volume.master * 100))
  }

  private key(event: KeyboardEvent) {
    if (!this.inBattle || this.modal.open) return
    if (this.deckModal.open) {
      if (event.key === 'Escape') this.deckModal.close()
      return
    }
    const inBattle = this.battle.contains(document.activeElement)
    if (event.repeat && inBattle && (event.key === 'Enter' || event.code === 'Space')) {
      event.preventDefault()
      return
    }
    if (event.key.toLowerCase() === 'd' && this.state.phase === 'player' && !event.repeat) {
      this.openDeck('deck')
      return
    }
    if (this.state.phase !== 'player' || event.repeat) return
    const digit = Number(event.key)
    if (digit >= 1 && digit <= this.state.hand.length) {
      const card = this.state.hand[digit - 1]
      this.select(card)
      this.cardButtons.get(card.uid)?.focus()
    } else if (event.key === 'Escape' && this.selected !== undefined) {
      this.selected = undefined
      this.render()
    } else if (
      event.key === 'Enter' &&
      this.selected !== undefined &&
      (this.hand.contains(document.activeElement) || document.activeElement === document.body)
    ) {
      event.preventDefault()
      this.commitSelection()
    } else if (event.code === 'Space' && (inBattle || document.activeElement === document.body)) {
      event.preventDefault()
      this.finishTurn()
    }
  }

  private select(instance: CardInstance) {
    if (this.state.phase !== 'player' || this.state.energy < cards[instance.id].cost) return
    this.selected = this.selected === instance.uid ? undefined : instance.uid
    this.mixer.play('select')
    this.render()
  }

  private commitSelection(target?: 'self' | 'enemy') {
    const instance = this.state.hand.find(card => card.uid === this.selected)
    if (!instance) return
    const card = cards[instance.id]
    const result = playCard(this.state, instance.uid, target ?? card.target)
    if (!result) return
    const focusWasOnCard =
      this.hand.contains(document.activeElement) ||
      document.activeElement === this.confirm ||
      document.activeElement === this.foe

    this.mixer.play('play')
    this.mixer.play(card.sfx as Cue)
    const isBleed = card.tags.includes('bleed') && card.type === 'Attack'
    const vfx: RoomEffect = isBleed ? 'bleed' : (card.vfx as RoomEffect)
    this.room.respond(vfx)
    if (card.vfx === 'heavy') this.screenFx.trigger('flash', 220)
    else if (card.type === 'Cursed' || card.vfx === 'curse') this.screenFx.trigger('darken', 320)
    this.screenFx.setSanity(this.state.sanity)
    this.sendCard(this.cardButtons.get(instance.uid), card.target === 'enemy', 0, card.tags.includes('exhaust'))
    this.selected = undefined
    this.hoveredCardId = undefined

    const messages = [card.name]
    if (result.copied) messages.push(`repeated ${cards[result.copied].name}`)
    if (result.damage) messages.push(`${result.damage} damage`)
    if (result.absorbed) messages.push(`${result.absorbed} absorbed`)
    if (result.block) messages.push(`+${result.block} Block`)
    if (result.healed) messages.push(`+${result.healed} HP`)
    if (card.tags.includes('exhaust')) messages.push('Exhausted')
    if (result.statusesApplied.length) messages.push(`${result.statusesApplied.join(', ')} applied`)
    if (result.drew) messages.push(`${result.drew} drawn`)
    if (result.energyGained) messages.push(`+${result.energyGained} Energy`)
    if (result.hpLost) messages.push(`−${result.hpLost} HP`)
    if (result.maxHpLost) messages.push(`−${result.maxHpLost} Max HP`)
    if (result.sanityDelta) messages.push(`${result.sanityDelta} Sanity`)
    if (result.cursed.length) messages.push(`Added ${cards[result.cursed[0]].name}`)
    if (this.state.revealed && card.vfx === 'reveal') messages.push('following intent revealed')
    this.announce(messages.join(' · '))

    if (result.damage || result.absorbed) this.pop(result.damage ? `−${result.damage}` : 'Blocked', 'damage')
    else if (result.block) this.pop(`+${result.block} Block`, 'block')
    else if (result.healed) this.pop(`+${result.healed} HP`, 'heal')
    else if (result.statusesApplied.length) this.pop(statuses[result.statusesApplied[0] as StatusId].name, 'block')

    this.render()
    if (this.state.phase === 'won') this.showReward()
    else if (this.state.phase === 'lost') this.showOutcome()
    else if (focusWasOnCard) {
      const next = [...this.hand.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')][0]
      const nextControl = next ?? this.pass
      nextControl.focus({ preventScroll: true })
    }
  }

  private sendCard(card: HTMLElement | undefined, attack: boolean, index = 0, exhaust = false) {
    if (!card || this.settings.reducedMotion || !card.animate) return
    const rect = card.getBoundingClientRect()
    const parentRect = this.stage.getBoundingClientRect()
    const targetRect = (attack ? this.foe : get('discard')).getBoundingClientRect()
    const ghost = card.cloneNode(true) as HTMLButtonElement
    ghost.className = exhaust ? 'card flying-card exhausting-card' : 'card flying-card'
    ghost.disabled = true
    ghost.tabIndex = -1
    ghost.setAttribute('aria-hidden', 'true')
    ghost.style.left = `${rect.left - parentRect.left}px`
    ghost.style.top = `${rect.top - parentRect.top}px`
    ghost.style.width = `${rect.width}px`
    ghost.style.height = `${rect.height}px`
    this.stage.append(ghost)
    if (exhaust) {
      const animation = ghost.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 0.95, filter: 'brightness(1)' },
          { transform: 'translate(0, -28px) scale(1.04)', opacity: 0.75, filter: 'brightness(1.3) sepia(.8)', offset: 0.4 },
          { transform: 'translate(0, -68px) scale(.65)', opacity: 0, filter: 'brightness(.2) blur(3px)' },
        ],
        { duration: 420, easing: 'cubic-bezier(.25,.6,.3,1)', fill: 'both' },
      )
      animation.finished.then(() => ghost.remove(), () => ghost.remove())
      return
    }
    const dx = targetRect.left + (targetRect.width - rect.width) / 2 - rect.left
    const dy = targetRect.top + (targetRect.height - rect.height) / 2 - rect.top
    const animation = ghost.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 0.94 },
        { transform: `translate(${dx * 0.58}px, ${dy * 0.68 - 18}px) rotate(${attack ? -8 : 9}deg) scale(.83)`, opacity: 0.8, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${attack ? -13 : 19}deg) scale(.28)`, opacity: 0 },
      ],
      { duration: attack ? 320 : 280, delay: index * 25, easing: 'cubic-bezier(.2,.65,.2,1)', fill: 'both' },
    )
    animation.finished.then(() => ghost.remove(), () => ghost.remove())
  }

  private finishTurn() {
    if (!endTurn(this.state)) return
    let index = 0
    for (const card of this.cardButtons.values()) this.sendCard(card, false, index++)
    this.selected = undefined
    this.hoveredCardId = undefined
    this.mixer.play('turn')
    const foe = getEnemy(this.state.enemyId)
    this.announce(`${foe.name} prepares ${this.state.intent.name}.`)
    this.render()
    this.combatTimer = window.setTimeout(() => {
      const result = resolveEnemy(this.state)
      if (!result) return
      if (this.state.phase === 'won') {
        this.render()
        this.showReward()
        return
      }
      if (result.disrupted) {
        this.room.respond('reveal')
        this.mixer.play('light')
        this.pop('Disrupted!', 'block')
      } else if (result.move.damage) {
        this.room.triggerEnemyAttack()
        this.room.respond(result.damage ? 'enemy' : 'ward')
        if (result.damage) this.screenFx.trigger('scratches', 260)
        this.mixer.play(result.damage ? 'hit' : 'guard')
        this.pop(result.damage ? `−${result.damage} HP` : 'Blocked', result.damage ? 'damage' : 'block')
      } else if (result.move.sanityLoss) {
        this.room.respond('curse')
        this.screenFx.trigger('aberration', 340)
        this.screenFx.setSanity(this.state.sanity)
        this.mixer.play('curse')
        this.pop(`−${result.move.sanityLoss} Sanity`, 'damage')
      } else {
        this.room.respond('ward')
        this.mixer.play('guard')
        this.pop(result.move.block ? `+${result.move.block} Enemy Block` : result.move.name, 'block')
      }
      const messages = [result.disrupted ? `${result.move.name} disrupted` : result.move.name]
      if (result.bleedDamage) messages.push(`enemy bled for ${result.bleedDamage}`)
      if (result.damage) messages.push(`${result.damage} damage taken`)
      if (result.blocked) messages.push(`${result.blocked} blocked`)
      if (!result.disrupted && result.move.block) messages.push(`enemy gains ${result.move.block} Block`)
      if (!result.disrupted && result.move.heal) messages.push(`enemy heals ${result.move.heal}`)
      if (!result.disrupted && result.move.sanityLoss) messages.push(`−${result.move.sanityLoss} Sanity`)
      if (!result.disrupted && result.move.energyLoss) messages.push('−1 Energy this turn')
      if (this.state.livingTriggers.length) messages.push(this.state.livingTriggers[0])
      this.announce(messages.join(' · '))
      this.render()
      if (this.state.phase === 'lost') this.showOutcome()
      else this.mixer.play('draw')
    }, this.settings.reducedMotion ? 140 : 455)
  }

  private showReward() {
    this.room.respond('victory')
    this.mixer.play('enemyDeath')
    this.mixer.play('win')
    const rewardGrid = get('reward-cards')
    rewardGrid.replaceChildren()
    const choices = generateRewardChoices(this.state.seed + this.encounterIndex * 31 + this.state.turn * 7)

    this.outcomeTimer = window.setTimeout(() => {
      this.battle.inert = true
      const foe = getEnemy(this.state.enemyId)
      get('reward-sub').textContent = `${foe.defeatText} Claim one card, or descend.`
      choices.forEach((cardId, idx) => {
        const def = cards[cardId]
        const slot = document.createElement('div')
        slot.className = 'reward-slot face-down'

        const back = document.createElement('div')
        back.className = 'reward-back'
        back.innerHTML = `<img src="${import.meta.env.BASE_URL}sigil.svg" alt="">`

        const face = document.createElement('button')
        face.type = 'button'
        face.className = `card reward-face ${def.type.toLowerCase()}`
        face.dataset.card = cardId
        face.dataset.rarity = def.rarity
        face.innerHTML = `<span class="reward-rarity">${def.rarity}</span><span class="card-cost">${def.cost}</span><span class="card-type">${def.type}</span><img class="card-art" src="${artUrl(`engraving-${def.art}`)}" alt="" draggable="false"><span class="card-name">${def.name}</span><span class="card-text">${def.description}</span>`
        face.setAttribute('aria-label', `Claim ${def.name} (${def.rarity}), ${def.cost} energy. ${def.description}`)
        face.addEventListener('click', () => {
          this.runDeck.push(cardId)
          this.mixer.play('select')
          this.advanceEncounter()
        })

        slot.append(back, face)
        rewardGrid.append(slot)

        const delay = this.settings.reducedMotion ? 0 : 180 + idx * 170
        const timer = window.setTimeout(() => {
          slot.classList.remove('face-down')
          this.mixer.play('reward')
        }, delay)
        this.rewardTimers.push(timer)
      })

      this.reward.hidden = false
      get<HTMLButtonElement>('skip-reward').focus()
    }, this.settings.reducedMotion ? 100 : 520)
  }

  private advanceEncounter() {
    this.playTransition(() => {
      this.encounterIndex++
      this.enemyId = nextEnemyId(this.enemyId)
      this.startEncounter(false, {
        hp: this.state.hp,
        maxHp: this.state.maxHp,
        sanity: this.state.sanity,
      })
    })
  }

  private showOutcome() {
    this.mixer.play('lose')
    this.outcomeTimer = window.setTimeout(() => {
      this.battle.inert = true
      get('outcome-title').textContent = 'The House Remembers'
      get('outcome-text').textContent = 'Through the dark, you hear the Dealer shuffle.'
      this.outcome.hidden = false
      get<HTMLButtonElement>('restart').focus()
    }, this.settings.reducedMotion ? 100 : 520)
  }

  private openDeck(tab: DeckTab) {
    this.activeDeckTab = tab
    this.renderDeckModal()
    if (!this.deckModal.open) this.deckModal.showModal()
  }

  private renderDeckModal() {
    for (const tab of this.deckModal.querySelectorAll<HTMLButtonElement>('.deck-tab')) {
      const active = tab.dataset.pile === this.activeDeckTab
      tab.setAttribute('aria-selected', String(active))
    }
    const grid = get('deck-grid')
    grid.replaceChildren()

    let ids: CardId[] = []
    if (this.activeDeckTab === 'deck') {
      ids = [...this.runDeck]
    } else if (this.activeDeckTab === 'draw') {
      // Sort draw pile alphabetically so exact draw order is not leaked.
      ids = this.state.draw.map(c => c.id).sort((a, b) => cards[a].name.localeCompare(cards[b].name))
    } else if (this.activeDeckTab === 'discard') {
      ids = this.state.discard.map(c => c.id)
    } else {
      ids = this.state.exhausted.map(c => c.id)
    }

    if (!ids.length) {
      const empty = document.createElement('p')
      empty.className = 'deck-empty'
      empty.textContent = 'No cards in this pile.'
      grid.append(empty)
      return
    }

    for (const id of ids) {
      const def = cards[id]
      const el = document.createElement('div')
      el.className = `card deck-card ${def.type.toLowerCase()}`
      el.dataset.rarity = def.rarity
      el.innerHTML = `<span class="card-cost">${def.cost}</span><span class="card-type">${def.type}</span><img class="card-art" src="${artUrl(`engraving-${def.art}`)}" alt="" draggable="false"><span class="card-name">${def.name}</span><span class="card-text">${def.description}</span>`
      grid.append(el)
    }
  }

  private pop(text: string, kind: string) {
    const node = get('hit-number')
    node.className = 'hit-number'
    node.textContent = text
    void node.offsetWidth
    node.classList.add('pop', kind)
    clearTimeout(this.numberTimer)
    this.numberTimer = window.setTimeout(() => {
      node.textContent = ''
    }, 760)
  }

  private announce(text: string) {
    get('report').textContent = text
  }

  private renderStatusBadges(container: HTMLElement, map: StatusMap, extraBlock = 0) {
    const items: { label: string; tone: string; title: string }[] = []
    if (extraBlock > 0) {
      items.push({ label: `${extraBlock} Block`, tone: 'buff', title: 'Absorbs incoming damage this turn.' })
    }
    for (const key of Object.keys(map) as StatusId[]) {
      const val = map[key]
      if (!val || key === 'obscured') continue
      const def = statuses[key]
      const label = key === 'disrupted' ? def.name : `${def.name} ${val}`
      items.push({ label, tone: def.tone, title: def.description })
    }
    container.replaceChildren(
      ...items.map(item => {
        const span = document.createElement('span')
        span.className = `status-badge ${item.tone}`
        span.textContent = item.label
        span.title = item.title
        return span
      }),
    )
    container.hidden = items.length === 0
  }

  private renderKeywordBar(cardId?: CardId) {
    const bar = get('keyword-bar')
    if (!cardId) {
      bar.hidden = true
      bar.replaceChildren()
      return
    }
    const def = cards[cardId]
    const kws = extractKeywords(def.description, def.tags)
    if (!kws.length) {
      bar.hidden = true
      bar.replaceChildren()
      return
    }
    bar.replaceChildren(
      ...kws.map(kw => {
        const span = document.createElement('span')
        span.innerHTML = `<strong>${kw.term}</strong>${kw.summary}`
        return span
      }),
    )
    bar.hidden = false
  }

  private render() {
    const { state } = this
    const foe = getEnemy(state.enemyId)
    const encRoman = ROMAN[this.encounterIndex % enemyOrder.length] ?? String(this.encounterIndex + 1)
    this.stage.dataset.phase = state.phase
    get('chapter-label').textContent = `Encounter ${encRoman}`
    get('encounter-num').textContent = `Encounter ${encRoman}`
    get('room-title').textContent = foe.roomTitle
    get('enemy-name').textContent = foe.name
    get('deck-count').textContent = String(this.runDeck.length)

    get('round').innerHTML = `Turn <span>${state.turn}</span>`
    get('hp').innerHTML = `${state.hp} <small>/ ${state.maxHp}</small>`
    get('hp-fill').style.width = `${(state.hp / state.maxHp) * 100}%`
    get('block').textContent = String(state.block)
    get('sanity').textContent = String(state.sanity)
    get('draw').textContent = String(state.draw.length)
    get('discard').textContent = String(state.discard.length)
    get('exhaust').textContent = String(state.exhausted.length)
    get('pile-exhaust').hidden = state.exhausted.length === 0
    get('enemy-hp').textContent = `${state.enemyHp} / ${state.enemyMaxHp}`
    get('enemy-fill').style.width = `${(state.enemyHp / state.enemyMaxHp) * 100}%`

    this.renderStatusBadges(get('enemy-status'), state.enemyStatuses, state.enemyBlock)
    this.renderStatusBadges(get('player-status'), state.playerStatuses)

    const isPlayer = state.phase === 'player'
    this.pass.disabled = !isPlayer

    const intent = get('intent')
    const obscured = getStatus(state.enemyStatuses, 'obscured') > 0
    const disrupted = getStatus(state.enemyStatuses, 'disrupted') > 0
    const move = state.intent

    if (disrupted) {
      intent.dataset.kind = 'unknown'
      intent.innerHTML = `${icon('spark')}<span>Disrupted</span><strong>Action prevented</strong>`
    } else if (obscured) {
      intent.dataset.kind = 'unknown'
      intent.innerHTML = `${icon('eye')}<span>Unknown</span><strong>Intent obscured</strong>`
    } else {
      const damage = attackDamage(move, state.enemyStatuses, state.playerStatuses)
      const parts: string[] = []
      if (move.damage > 0) parts.push(move.hits > 1 ? `${damage} × ${move.hits} damage` : `${damage} damage`)
      if (move.block) parts.push(`${move.block} Block`)
      if (move.heal) parts.push(`Heal ${move.heal}`)
      if (move.sanityLoss) parts.push(`−${move.sanityLoss} Sanity`)
      if (move.energyLoss) parts.push(`−${move.energyLoss} Energy next turn`)
      if (move.playerStatus?.length) {
        parts.push(move.playerStatus.map(s => `${s.amount} ${statuses[s.status].name}`).join(', '))
      }
      if (move.enemyStatus?.length) {
        parts.push(move.enemyStatus.map(s => `+${s.amount} ${statuses[s.status].name}`).join(', '))
      }
      if (move.addCurse) parts.push(`Add ${cards[move.addCurse].name}`)
      if (move.obscureNext) parts.push('Obscure next')

      const intentIcon =
        move.kind === 'defend'
          ? 'shield'
          : move.kind === 'sanity' || move.kind === 'debuff' || move.kind === 'special'
            ? 'eye'
            : move.kind === 'buff'
              ? 'spark'
              : 'blade'
      intent.dataset.kind = move.kind
      intent.innerHTML = `${icon(intentIcon)}<span>${move.name}</span><strong>${parts.join(' · ')}</strong>`
    }

    const foreseen = get('foreseen')
    const future = getIntent(state.seed, state.turn + 1, state.enemyId, {
      playerBlock: state.block,
      enemyHp: state.enemyHp,
      enemyMaxHp: state.enemyMaxHp,
    })
    foreseen.textContent = state.revealed
      ? `Following move · ${future.name} · ${future.block ? `${future.block} Block` : future.damage ? `${future.damage}${future.hits > 1 ? ` × ${future.hits}` : ''} damage` : 'Special'}`
      : ''
    foreseen.hidden = !state.revealed

    const energy = get('energy')
    energy.setAttribute('aria-label', `Energy ${state.energy} of ${state.maxEnergy}`)
    energy.innerHTML = `<span>Energy</span><strong>${state.energy}<small> / ${state.maxEnergy}</small></strong><div class="pips" aria-hidden="true">${Array.from({ length: state.maxEnergy }, (_, index) => `<i class="${index < state.energy ? 'lit' : ''}"></i>`).join('')}</div>`

    const selected = state.hand.find(card => card.uid === this.selected)
    const def = selected ? cards[selected.id] : undefined
    this.foe.classList.toggle('targetable', def?.target === 'enemy')
    this.foe.setAttribute('aria-disabled', String(def?.target !== 'enemy'))
    this.foe.tabIndex = def?.target === 'enemy' ? 0 : -1
    this.foe.querySelector<HTMLElement>('.target-prompt')!.hidden = def?.target !== 'enemy'
    this.confirm.hidden = !def || !isPlayer
    this.confirm.textContent = def?.target === 'enemy' ? `Play ${def.name} on enemy` : def ? `Play ${def.name}` : ''
    get('instruction').hidden = Boolean(def)
    get('instruction').textContent = isPlayer
      ? state.energy
        ? 'Choose a card'
        : 'End your turn'
      : state.phase === 'enemy'
        ? 'Enemy turn'
        : 'Encounter ended'

    this.renderKeywordBar(selected?.id ?? this.hoveredCardId)
    this.renderHand()
  }

  private renderHand() {
    for (const [uid, button] of this.cardButtons) {
      if (this.state.hand.some(card => card.uid === uid)) continue
      button.remove()
      this.cardButtons.delete(uid)
    }
    const count = this.state.hand.length
    this.hand.dataset.count = String(count)
    this.state.hand.forEach((instance, index) => {
      const def = cards[instance.id]
      const tilt = count <= 1 ? 0 : ((index - (count - 1) / 2) * 2.2)
      let button = this.cardButtons.get(instance.uid)
      if (!button) {
        button = document.createElement('button')
        button.type = 'button'
        button.className = `card ${def.type.toLowerCase()}`
        button.dataset.card = instance.id
        button.dataset.rarity = def.rarity
        button.style.setProperty('--deal-delay', `${index * 43}ms`)
        button.innerHTML = `<span class="card-cost">${def.cost}</span><span class="card-type">${def.type}</span><img class="card-art" src="${artUrl(`engraving-${def.art}`)}" alt="" draggable="false"><span class="card-name">${def.name}</span><span class="card-text">${def.description}</span>`
        button.setAttribute('aria-label', `${def.name}, ${def.cost} energy. ${def.description}`)
        button.addEventListener('click', () => this.select(instance))
        button.addEventListener('mouseenter', () => {
          this.hoveredCardId = instance.id
          if (!button!.disabled) this.mixer.play('hover')
          this.renderKeywordBar(this.selected ? cards[this.state.hand.find(c => c.uid === this.selected)!.id] ? this.state.hand.find(c => c.uid === this.selected)!.id : instance.id : instance.id)
        })
        button.addEventListener('mouseleave', () => {
          this.hoveredCardId = undefined
          const sel = this.state.hand.find(c => c.uid === this.selected)
          this.renderKeywordBar(sel?.id)
        })
        button.addEventListener('focus', () => {
          this.hoveredCardId = instance.id
          const sel = this.state.hand.find(c => c.uid === this.selected)
          this.renderKeywordBar(sel?.id ?? instance.id)
        })
        this.hand.append(button)
        this.cardButtons.set(instance.uid, button)
      }
      button.disabled = this.state.phase !== 'player' || this.state.energy < def.cost
      button.style.setProperty('--tilt', `${tilt.toFixed(1)}deg`)
      button.setAttribute('aria-pressed', String(instance.uid === this.selected))
    })
  }
}
