const shapes = {
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  heart: '<path d="M12 20S3 14.8 3 8.9C3 4.5 9 3 12 7c3-4 9-2.5 9 1.9C21 14.8 12 20 12 20Z"/>',
  shield: '<path d="M12 3 20 6v5c0 5-4 8-8 10-4-2-8-5-8-10V6Z"/><path d="M12 7v9m-3-5h6"/>',
  blade: '<path d="m5 19 4-4m-3-4 7 7m-4-4 10-11 2 5-10 9M3 21l2-2"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3Zm13-1c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3Zm13 0 5 6m0-6-5 6"/>',
  settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="#1a1411"/><circle cx="15" cy="12" r="2" fill="#1a1411"/><circle cx="10" cy="18" r="2" fill="#1a1411"/>',
  deck: '<rect x="6" y="4" width="12" height="16" rx="1.5"/><path d="M4 7v11a2 2 0 0 0 2 2h9"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  spark: '<path d="M12 2c0 7 3 10 10 10-7 0-10 3-10 10 0-7-3-10-10-10 7 0 10-3 10-10Z"/>',
  skull: '<circle cx="12" cy="10" r="6"/><path d="M9 16v3h6v-3m-4-5h.01M13 11h.01"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
} as const

export function icon(name: keyof typeof shapes) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`
}

export const markup = `
  <header class="masthead">
    <div class="brand"><img src="${import.meta.env.BASE_URL}sigil.svg" alt=""><span>The Last Deck</span></div>
    <p class="chapter"><span></span> The Mansion <i></i> <em id="chapter-label">Encounter I</em> <span></span></p>
    <nav aria-label="Game controls">
      <button id="open-deck" class="icon-button deck-button" type="button" aria-label="Inspect deck" title="Inspect deck">${icon('deck')}<span id="deck-count">10</span></button>
      <button id="sound" class="icon-button" type="button" aria-label="Mute sound" title="Mute sound">${icon('sound')}</button>
      <button id="open-settings" class="icon-button" type="button" aria-label="Settings" title="Settings">${icon('settings')}</button>
    </nav>
  </header>
  <main id="game-stage" class="stage">
    <div id="room" class="room" aria-hidden="true"></div>
    <div class="shade" aria-hidden="true"></div>
    <div id="screen-fx" class="screen-fx" aria-hidden="true"></div>
    <div class="frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div id="battle" class="battle" inert>
      <section class="arena" aria-label="Encounter">
        <div class="arena-notes"><span id="encounter-num">Encounter I</span><b id="room-title">The Antechamber</b></div>
        <p id="round" class="round">Turn <span>1</span></p>
        <div id="hit-number" class="hit-number" aria-hidden="true"></div>
        <button id="enemy" type="button" class="enemy">
          <span class="target-prompt" hidden>Strike here</span>
          <span id="enemy-name" class="enemy-name">The Crawling Man</span>
          <span class="enemy-meter">
            <span id="enemy-fill"></span><span id="enemy-hp"></span>
          </span>
          <span id="enemy-status" class="enemy-status" hidden></span>
        </button>
        <div id="intent" class="intent"></div>
        <div id="foreseen" class="foreseen" hidden></div>
      </section>
      <section class="table" aria-label="Your cards and resources">
        <div class="ledger">
          <div class="ledger-item vitality">${icon('heart')}<div><span>Vitality</span><strong id="hp"></strong><div class="vitality-meter"><i id="hp-fill"></i></div></div></div>
          <div class="ledger-item">${icon('shield')}<div><span>Block</span><strong id="block"></strong></div></div>
          <div class="ledger-item sanity" title="Your mental steadiness. Forbidden cards and horrors drain Sanity.">${icon('eye')}<div><span>Sanity</span><strong id="sanity">100</strong></div></div>
          <div id="player-status" class="player-status" hidden></div>
        </div>
        <div class="play-area">
          <div class="hand-heading">
            <div id="energy" class="energy" aria-label="Energy"></div>
            <div class="turn-instruction">
              <p id="instruction">Choose a card</p>
              <button id="confirm-card" type="button" hidden></button>
            </div>
          </div>
          <div id="hand" class="hand" aria-label="Hand"></div>
          <div id="keyword-bar" class="keyword-bar" aria-live="polite" hidden></div>
          <p id="report" class="report" role="status" aria-live="polite"></p>
        </div>
        <aside class="piles" aria-label="Piles and turn controls">
          <div class="pile-pair">
            <button id="pile-draw" class="pile pile-button" type="button" title="Inspect draw pile"><div class="card-back">${icon('eye')}<strong id="draw"></strong></div><span>Draw</span></button>
            <button id="pile-discard" class="pile pile-button" type="button" title="Inspect discard pile"><div class="card-back discard">${icon('spark')}<strong id="discard"></strong></div><span>Discard</span></button>
            <button id="pile-exhaust" class="pile pile-button" type="button" title="Inspect exhaust pile" hidden><div class="card-back exhaust">${icon('skull')}<strong id="exhaust">0</strong></div><span>Exhaust</span></button>
          </div>
          <button id="end-turn" class="end-turn" type="button"><span>End Turn</span>${icon('arrow')}</button>
        </aside>
      </section>
    </div>
    <section id="boot" class="veil boot" aria-labelledby="title">
      <div class="boot-fog" aria-hidden="true"></div>
      <div class="title-panel">
        <div class="title-emblem"><img src="${import.meta.env.BASE_URL}sigil.svg" alt=""></div>
        <h1 id="title">The Last Deck</h1>
        <p class="title-quote">“Every door demands a hand.”</p>
        <div id="loading" class="loading" role="progressbar" aria-label="Loading The Last Deck" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
        <button id="begin" class="accent-button" type="button" disabled>Enter the Antechamber ${icon('arrow')}</button>
        <p id="boot-copy" class="boot-copy" aria-live="polite">Dealing the cards…</p>
      </div>
    </section>
    <section id="reward" class="veil reward" aria-labelledby="reward-title" hidden>
      <div class="reward-panel">
        <p class="reward-eyebrow">The Door Unlocks</p>
        <h2 id="reward-title">CHOOSE ONE</h2>
        <p id="reward-sub" class="reward-sub">Claim one card for your deck, or pass into the next room.</p>
        <div id="reward-cards" class="reward-cards" role="group" aria-label="Card rewards"></div>
        <button id="skip-reward" class="accent-button reward-skip" type="button">Skip &amp; Descend ${icon('arrow')}</button>
      </div>
    </section>
    <section id="outcome" class="veil result" aria-labelledby="outcome-title" hidden>
      <div class="title-panel">
        <div class="title-emblem"><img src="${import.meta.env.BASE_URL}sigil.svg" alt=""></div>
        <h2 id="outcome-title"></h2><p id="outcome-text" class="title-quote"></p>
        <button id="restart" class="accent-button" type="button">Deal Again ${icon('arrow')}</button>
      </div>
    </section>
    <dialog id="deck-dialog" class="deck-dialog" aria-labelledby="deck-title">
      <div class="dialog-title">
        <h2 id="deck-title">Your Cards</h2>
        <button id="close-deck" class="icon-button" aria-label="Close deck view" type="button">${icon('close')}</button>
      </div>
      <div class="deck-tabs" role="tablist" aria-label="Card piles">
        <button class="deck-tab" type="button" role="tab" data-pile="deck" aria-selected="true">Deck</button>
        <button class="deck-tab" type="button" role="tab" data-pile="draw" aria-selected="false">Draw</button>
        <button class="deck-tab" type="button" role="tab" data-pile="discard" aria-selected="false">Discard</button>
        <button class="deck-tab" type="button" role="tab" data-pile="exhausted" aria-selected="false">Exhaust</button>
      </div>
      <div id="deck-grid" class="deck-grid"></div>
    </dialog>
    <div id="transition-veil" class="transition-veil" aria-hidden="true"></div>
    <dialog id="settings" aria-labelledby="settings-title">
      <div class="dialog-title"><h2 id="settings-title">Settings</h2><button id="close-settings" class="icon-button" aria-label="Close settings" type="button">${icon('close')}</button></div>
      <div id="mix"></div>
      <label class="quality-option"><span>Visual quality</span><select id="quality"><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
      <label class="motion-option"><input id="motion" type="checkbox"> Reduce motion and flashes</label>
    </dialog>
  </main>
  <footer class="footer"><span>Every door demands a hand.</span><span class="keys">1–9 Select <i></i> Enter Play <i></i> Space End Turn <i></i> D Deck</span></footer>
`
