import { buses, type Bus, type Settings } from '../systems/settings'

export type Cue =
  | 'strike'
  | 'heavy'
  | 'guard'
  | 'light'
  | 'shove'
  | 'heal'
  | 'curse'
  | 'status'
  | 'draw'
  | 'play'
  | 'hover'
  | 'turn'
  | 'hit'
  | 'enemyDeath'
  | 'win'
  | 'lose'
  | 'select'
  | 'reward'
  | 'whisper'

const cues: Record<Cue, readonly [Bus, OscillatorType, number, number, number, number]> = {
  strike: ['sfx', 'triangle', 150, 52, 0.23, 0.38],
  heavy: ['sfx', 'sawtooth', 112, 30, 0.42, 0.46],
  guard: ['sfx', 'sine', 280, 118, 0.32, 0.27],
  light: ['sfx', 'sine', 490, 740, 0.36, 0.19],
  shove: ['sfx', 'triangle', 103, 39, 0.24, 0.34],
  heal: ['sfx', 'sine', 238, 340, 0.46, 0.20],
  curse: ['horror', 'sawtooth', 148, 62, 0.55, 0.26],
  status: ['sfx', 'triangle', 420, 290, 0.22, 0.16],
  draw: ['ui', 'triangle', 143, 90, 0.11, 0.11],
  play: ['ui', 'triangle', 195, 118, 0.09, 0.14],
  hover: ['ui', 'sine', 310, 270, 0.04, 0.05],
  turn: ['horror', 'sine', 100, 44, 0.47, 0.36],
  hit: ['horror', 'triangle', 110, 37, 0.33, 0.41],
  enemyDeath: ['horror', 'sawtooth', 96, 28, 0.9, 0.38],
  win: ['music', 'sine', 155, 310, 1.3, 0.25],
  lose: ['horror', 'triangle', 100, 35, 1.3, 0.34],
  select: ['ui', 'sine', 256, 195, 0.08, 0.13],
  reward: ['music', 'sine', 330, 520, 0.55, 0.22],
  whisper: ['horror', 'sine', 180, 140, 0.65, 0.05],
}

const noisyCues = new Set<Cue>([
  'strike',
  'heavy',
  'hit',
  'draw',
  'play',
  'shove',
  'select',
  'curse',
  'whisper',
  'enemyDeath',
])

export class Mixer {
  private context?: AudioContext
  private gains = new Map<Bus, GainNode>()
  private noise?: AudioBuffer
  private bedStarted = false

  constructor(private settings: Settings) {}

  async unlock() {
    if (typeof AudioContext !== 'function') return
    try {
      if (!this.context) this.connect()
      const context = this.context
      if (!context) return
      if (context.state !== 'running') await context.resume()
      if (!this.bedStarted && context.state === 'running') {
        this.bedStarted = true
        this.startBed(context)
      }
    } catch {
      // Audio capabilities differ between embedded browsers.
    }
  }

  sync() {
    if (!this.context) return
    for (const [bus, gain] of this.gains) {
      gain.gain.setTargetAtTime(this.settings.volume[bus] ** 2, this.context.currentTime, 0.04)
    }
  }

  private connect() {
    const context = new AudioContext()
    this.context = context
    const master = context.createGain()
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -10
    master.connect(limiter).connect(context.destination)
    this.gains.set('master', master)
    for (const bus of buses.filter(bus => bus !== 'master')) {
      const gain = context.createGain()
      gain.connect(master)
      this.gains.set(bus, gain)
    }
    this.sync()

    const noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate)
    const samples = noise.getChannelData(0)
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
    this.noise = noise
  }

  private startBed(context: AudioContext) {
    const rain = context.createBufferSource()
    rain.buffer = this.noise ?? null
    rain.loop = true
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 680
    filter.Q.value = 0.36
    const volume = context.createGain()
    volume.gain.value = 0.23
    rain.connect(filter).connect(volume).connect(this.gains.get('ambience')!)
    rain.start()

    const drift = context.createOscillator()
    const depth = context.createGain()
    drift.frequency.value = 0.075
    depth.gain.value = 0.047
    drift.connect(depth).connect(volume.gain)
    drift.start()

    for (const frequency of [48.8, 73.4, 98.1]) {
      const tone = context.createOscillator()
      const gain = context.createGain()
      tone.frequency.value = frequency
      gain.gain.value = frequency < 50 ? 0.064 : 0.027
      tone.connect(gain).connect(this.gains.get('music')!)
      tone.start()
    }
  }

  play(cue: Cue) {
    const context = this.context
    if (context?.state !== 'running') return

    const [bus, wave, start, end, duration, level] = cues[cue]
    const now = context.currentTime
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const detune = 0.96 + Math.random() * 0.08
    oscillator.type = wave
    oscillator.frequency.setValueAtTime(start * detune, now)
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, end * detune), now + duration)
    envelope.gain.setValueAtTime(0.001, now)
    envelope.gain.linearRampToValueAtTime(level, now + 0.022)
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration)
    oscillator.connect(envelope).connect(this.gains.get(bus)!)
    oscillator.start(now)
    oscillator.stop(now + duration + 0.02)
    oscillator.onended = () => {
      oscillator.disconnect()
      envelope.disconnect()
    }

    if (!this.noise || !noisyCues.has(cue)) return
    const texture = context.createBufferSource()
    texture.buffer = this.noise
    const filter = context.createBiquadFilter()
    filter.type = cue === 'whisper' ? 'bandpass' : 'lowpass'
    filter.frequency.value =
      cue === 'draw' || cue === 'select' || cue === 'play'
        ? 2400
        : cue === 'whisper'
          ? 1250
          : cue === 'heavy' || cue === 'enemyDeath'
            ? 380
            : 580
    const textureGain = context.createGain()
    const noiseLevel = cue === 'whisper' ? 0.07 : cue === 'heavy' ? 0.28 : 0.18
    textureGain.gain.setValueAtTime(noiseLevel, now)
    textureGain.gain.exponentialRampToValueAtTime(0.001, now + duration)
    texture.connect(filter).connect(textureGain).connect(this.gains.get(bus)!)
    texture.start(now, Math.random() * 2)
    texture.stop(now + duration)
    texture.onended = () => {
      texture.disconnect()
      filter.disconnect()
      textureGain.disconnect()
    }
  }

  suspend() {
    void this.context?.suspend().catch(() => {})
  }
}
