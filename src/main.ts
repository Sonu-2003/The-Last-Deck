import Phaser from 'phaser'
import '@fontsource/cinzel/latin-500.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-600.css'
import './style.css'
import { Room } from './scenes/Room'
import { Table } from './ui/Table'
import { markup } from './ui/markup'

document.querySelector('#app')!.innerHTML = markup

let table: Table
let failed = false
const room = new Room({
  progress: value => table.progress(value),
  error: () => {
    failed = true
    table.loadError()
  },
  ready: () => {
    if (!failed) table.ready()
  },
})
table = new Table(room)

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'room',
  backgroundColor: '#100d0b',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  audio: { noAudio: true },
  fps: { target: 60 },
  scene: room,
})

window.addEventListener('pagehide', event => {
  if (!event.persisted) game.destroy(true)
})
