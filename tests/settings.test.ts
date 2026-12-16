import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSettings } from '../src/systems/settings'

test('settings restore user choices and clamp gain controls', () => {
  const defaults = parseSettings(null, false)
  const saved = { ...defaults, volume: { ...defaults.volume, master: 0, music: 2 }, reducedMotion: true }
  const restored = parseSettings(JSON.stringify(saved), false)
  assert.equal(restored.volume.master, 0)
  assert.equal(restored.volume.music, 1)
  assert.equal(restored.reducedMotion, true)
})

test('corrupt or future settings fall back to defaults and OS motion preference', () => {
  assert.deepEqual(parseSettings('{', true), parseSettings(null, true))
  assert.deepEqual(parseSettings('{"version":2}', true), parseSettings(null, true))
  assert.equal(parseSettings('{"version":1,"volume":{"master":"1"}}', false).volume.master, 0.65)
})
