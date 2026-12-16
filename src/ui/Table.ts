import { artUrl } from '../art'
import { Mixer } from '../audio/mixer'
import { createBattle, endTurn, ENERGY, playCard, PLAYER_HP, resolveEnemy } from '../combat/battle'
import { cards, type CardInstance } from '../combat/cards'
import { attackDamage, enemy, getIntent } from '../combat/enemy'
import type { Room } from '../scenes/Room'
import { buses, loadSettings, saveSettings } from '../systems/settings'
import { icon } from './markup'

const FIRST_SEED = 1647
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

const busLabel = {
  master: 'Master', music: 'Music', ambience: 'Ambience',
  sfx: 'Effects', ui: 'Card and menu sounds', horror: 'Horror and stingers',
}

export class Table {
  private state = createBattle(FIRST_SEED)
  private selected: number | undefined
  private settings = loadSettings()
  private mixer = new Mixer(this.settings)
  private session = 0
  private inBattle = false
  private cardButtons = new Map<number, HTMLButtonElement>()
  private combatTimer = 0
  private outcomeTimer = 0
  private numberTimer = 0
  private lastMaster = this.settings.volume.master || 0.65

  private stage = get('game-stage')
  private battle = get('battle')
  private boot = get('boot')
  private begin = get<HTMLButtonElement>('begin')
  private hand = get('hand')
  private foe = get<HTMLButtonElement>('enemy')
  private confirm = get<HTMLButtonElement>('confirm-card')
  private pass = get<HTMLButtonElement>('end-turn')
  private modal = get<HTMLDialogElement>('settings')
  private outcome = get('outcome')

  constructor(private room: Room) {
    this.begin.addEventListener('click', () => {
      void this.mixer.unlock().then(() => this.mixer.play('draw'))
      this.boot.hidden = true
      this.stage.classList.remove('booted')
      this.start()
    })
    get('restart').addEventListener('click', () => {
      this.session++
      this.start()
      this.mixer.play('draw')
    })
    this.foe.addEventListener('click', () => this.commitSelection('enemy'))
    this.confirm.addEventListener('click', () => this.commitSelection())
    this.pass.addEventListener('click', () => this.finishTurn())
    get('open-settings').addEventListener('click', () => this.modal.showModal())
    get('close-settings').addEventListener('click', () => this.modal.close())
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

  private start() {
    clearTimeout(this.combatTimer)
    clearTimeout(this.outcomeTimer)
    clearTimeout(this.numberTimer)
    get('hit-number').textContent = ''
    this.inBattle = true
    this.state = createBattle(FIRST_SEED + this.session)
    this.selected = undefined
    this.cardButtons.clear()
    this.hand.replaceChildren()
    this.outcome.hidden = true
    this.battle.inert = false
    this.stage.dataset.phase = 'player'
    this.announce('Your turn. Select a card to see where it can be played.')
    this.render()
    this.pass.focus({ preventScroll: true })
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
    if (this.room.sys.isActive()) this.room.setReducedMotion(this.settings.reducedMotion)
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
    const inBattle = this.battle.contains(document.activeElement)
    if (event.repeat && inBattle && (event.key === 'Enter' || event.code === 'Space')) {
      event.preventDefault()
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
    } else if (event.key === 'Enter' && this.selected !== undefined &&
      (this.hand.contains(document.activeElement) || document.activeElement === document.body)) {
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
    const focusWasOnCard = this.hand.contains(document.activeElement) ||
      document.activeElement === this.confirm || document.activeElement === this.foe
    this.mixer.play(card.sfx)
    this.room.respond(card.vfx)
    this.sendCard(this.cardButtons.get(instance.uid), card.target === 'enemy')
    this.selected = undefined

    const messages = [card.name]
    if (result.damage) messages.push(`${result.damage} damage`)
    if (result.absorbed) messages.push(`${result.absorbed} absorbed`)
    if (result.block) messages.push(`+${result.block} Block`)
    if (card.tags.includes('exhaust')) messages.push(`+${result.healed} HP · Exhausted`)
    if (card.tags.includes('weak')) messages.push('Weak applied')
    if (result.drew) messages.push('1 card drawn')
    if (this.state.revealed && card.vfx === 'reveal') messages.push('following intent revealed')
    this.announce(messages.join(' · '))
    if (result.damage || result.absorbed) this.pop(result.damage ? `−${result.damage}` : 'Blocked', 'damage')
    if (result.block) this.pop(`+${result.block} Block`, 'block')
    if (result.healed) this.pop(`+${result.healed} HP`, 'heal')

    this.render()
    if (this.state.phase === 'won') this.showOutcome()
    else if (focusWasOnCard) {
      const next = [...this.hand.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')][0]
      const nextControl = next ?? this.pass
      nextControl.focus({ preventScroll: true })
    }
  }

  private sendCard(card: HTMLElement | undefined, attack: boolean, index = 0) {
    if (!card || this.settings.reducedMotion || !card.animate) return
    const rect = card.getBoundingClientRect()
    const parentRect = this.stage.getBoundingClientRect()
    const targetRect = (attack ? this.foe : get('discard')).getBoundingClientRect()
    const ghost = card.cloneNode(true) as HTMLButtonElement
    ghost.className = 'card flying-card'
    ghost.disabled = true
    ghost.tabIndex = -1
    ghost.setAttribute('aria-hidden', 'true')
    ghost.style.left = `${rect.left - parentRect.left}px`
    ghost.style.top = `${rect.top - parentRect.top}px`
    ghost.style.width = `${rect.width}px`
    ghost.style.height = `${rect.height}px`
    this.stage.append(ghost)
    const dx = targetRect.left + (targetRect.width - rect.width) / 2 - rect.left
    const dy = targetRect.top + (targetRect.height - rect.height) / 2 - rect.top
    const animation = ghost.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 0.94 },
      { transform: `translate(${dx * 0.58}px, ${dy * 0.68 - 18}px) rotate(${attack ? -8 : 9}deg) scale(.83)`, opacity: 0.8, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${attack ? -13 : 19}deg) scale(.28)`, opacity: 0 },
    ], { duration: attack ? 320 : 280, delay: index * 25, easing: 'cubic-bezier(.2,.65,.2,1)', fill: 'both' })
    animation.finished.then(() => ghost.remove(), () => ghost.remove())
  }

  private finishTurn() {
    if (!endTurn(this.state)) return
    let index = 0
    for (const card of this.cardButtons.values()) this.sendCard(card, false, index++)
    this.selected = undefined
    this.mixer.play('turn')
    this.announce(`The Crawling Man uses ${this.state.intent.name}.`)
    this.render()
    this.combatTimer = window.setTimeout(() => {
      const result = resolveEnemy(this.state)
      if (!result) return
      if (result.move.damage) {
        this.room.respond(result.damage ? 'enemy' : 'ward')
        this.mixer.play(result.damage ? 'hit' : 'guard')
        this.pop(result.damage ? `−${result.damage} HP` : 'Blocked', result.damage ? 'damage' : 'block')
      } else {
        this.room.respond('ward')
        this.mixer.play('guard')
        this.pop(`+${result.move.block} Enemy Block`, 'block')
      }
      const messages = [result.move.name]
      if (result.damage) messages.push(`${result.damage} damage taken`)
      if (result.blocked) messages.push(`${result.blocked} blocked`)
      if (result.move.block) messages.push(`enemy gains ${result.move.block} Block`)
      if (result.move.energyLoss) messages.push('−1 Energy this turn')
      this.announce(messages.join(' · '))
      this.render()
      if (this.state.phase === 'lost') this.showOutcome()
      else this.mixer.play('draw')
    }, this.settings.reducedMotion ? 140 : 455)
  }

  private showOutcome() {
    const won = this.state.phase === 'won'
    if (won) this.room.respond('victory')
    this.mixer.play(won ? 'win' : 'lose')
    this.outcomeTimer = window.setTimeout(() => {
      this.battle.inert = true
      get('outcome-title').textContent = won ? 'The Door Opens' : 'The House Remembers'
      get('outcome-text').textContent = won
        ? 'The Crawling Man goes still. The door behind him is already ajar.'
        : 'Through the dark, you hear the Dealer shuffle.'
      this.outcome.hidden = false
      get<HTMLButtonElement>('restart').focus()
    }, this.settings.reducedMotion ? 100 : 520)
  }

  private pop(text: string, kind: string) {
    const node = get('hit-number')
    node.className = 'hit-number'
    node.textContent = text
    void node.offsetWidth
    node.classList.add('pop', kind)
    clearTimeout(this.numberTimer)
    this.numberTimer = window.setTimeout(() => { node.textContent = '' }, 760)
  }

  private announce(text: string) {
    get('report').textContent = text
  }

  private render() {
    const { state } = this
    this.stage.dataset.phase = state.phase
    get('round').innerHTML = `Turn <span>${state.turn}</span>`
    get('hp').innerHTML = `${state.hp} <small>/ ${PLAYER_HP}</small>`
    get('hp-fill').style.width = `${state.hp / PLAYER_HP * 100}%`
    get('block').textContent = String(state.block)
    get('draw').textContent = String(state.draw.length)
    get('discard').textContent = String(state.discard.length)
    get('enemy-hp').textContent = `${state.enemyHp} / ${enemy.maxHp}`
    get('enemy-fill').style.width = `${state.enemyHp / enemy.maxHp * 100}%`

    const status = get('enemy-status')
    status.textContent = [state.enemyBlock ? `${state.enemyBlock} Block` : '', state.weak ? `Weak ×${state.weak}` : ''].filter(Boolean).join(' · ')
    status.hidden = !status.textContent

    const isPlayer = state.phase === 'player'
    this.pass.disabled = !isPlayer
    const intent = get('intent')
    const damage = attackDamage(state.intent, state.weak)
    const move = state.intent
    const detail = move.block ? `${move.block} Block` : `${damage} damage${move.energyLoss ? ' · −1 Energy next turn' : ''}`
    intent.dataset.kind = move.kind
    intent.innerHTML = `${icon(move.block ? 'shield' : move.energyLoss ? 'eye' : 'blade')}<span>${move.name}</span><strong>${detail}</strong>`
    const foreseen = get('foreseen')
    const future = getIntent(state.seed, state.turn + 1)
    foreseen.textContent = state.revealed ? `Following move · ${future.name} · ${future.block ? `${future.block} Block` : `${future.damage} damage${future.energyLoss ? ' · −1 Energy' : ''}`}` : ''
    foreseen.hidden = !state.revealed

    const energy = get('energy')
    energy.setAttribute('aria-label', `Energy ${state.energy} of ${ENERGY}`)
    energy.innerHTML = `<span>Energy</span><strong>${state.energy}<small> / ${ENERGY}</small></strong><div class="pips" aria-hidden="true">${Array.from({ length: ENERGY }, (_, index) => `<i class="${index < state.energy ? 'lit' : ''}"></i>`).join('')}</div>`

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
      ? state.energy ? 'Choose a card' : 'End your turn'
      : state.phase === 'enemy' ? 'Enemy turn' : 'Encounter ended'
    this.renderHand()
  }

  private renderHand() {
    for (const [uid, button] of this.cardButtons) {
      if (this.state.hand.some(card => card.uid === uid)) continue
      button.remove()
      this.cardButtons.delete(uid)
    }
    const offsets = [-4, -2, 0, 2, 4, 5]
    this.hand.dataset.count = String(this.state.hand.length)
    this.state.hand.forEach((instance, index) => {
      const def = cards[instance.id]
      let button = this.cardButtons.get(instance.uid)
      if (!button) {
        button = document.createElement('button')
        button.type = 'button'
        button.className = `card ${def.type.toLowerCase()}`
        button.dataset.card = instance.id
        button.style.setProperty('--deal-delay', `${index * 43}ms`)
        button.innerHTML = `<span class="card-cost">${def.cost}</span><span class="card-type">${def.type}</span><img class="card-art" src="${artUrl(`engraving-${def.art}`)}" alt="" draggable="false"><span class="card-name">${def.name}</span><span class="card-text">${def.description}</span>`
        button.setAttribute('aria-label', `${def.name}, ${def.cost} energy. ${def.description}`)
        button.addEventListener('click', () => this.select(instance))
        this.hand.append(button)
        this.cardButtons.set(instance.uid, button)
      }
      button.disabled = this.state.phase !== 'player' || this.state.energy < def.cost
      button.style.setProperty('--tilt', `${offsets[index]}deg`)
      button.setAttribute('aria-pressed', String(instance.uid === this.selected))
    })
  }
}
