# VFX, Lighting & Visual Anomaly System

This document describes the layered rendering, particle, post-processing, and visual-horror architecture implemented in **The Last Deck**.

## 1. Render Depth Hierarchy (`src/scenes/Room.ts`)

| Depth | Layer | Purpose |
| --- | --- | --- |
| `0` | `plate` | Mansion hall background plate with subtle pointer parallax |
| `1` | `weather` | Diagonal rain streaks & distant window lightning flashes |
| `2` | `horrorProps` | Passing shadow & faint Dealer sigil wall projection |
| `3` | `enemyShadow` / `rimLight` | Out-of-sync creature shadow & cool window rim light |
| `4` | `creature` | Active enemy sprite (Crawling Man or procedural silhouette) |
| `5` | `fog` | Two counter-drifting fog wisps |
| `6` | `glow` | Four flickering candle halos |
| `7` | `dust` / `ParticlePool` | Bounded 30-mote dust field & 64-particle pooled burst system |
| `8` | `effect` | Reactive combat lighting wash (impact, ward, heal, curse, victory) |
| `9+` (DOM) | `screen-fx` / `transition-veil` | Vignette, film grain, aberration, scratches, & darkness transitions |

## 2. Pooled Particle System (`src/vfx/particles.ts`)

`ParticlePool` pre-allocates **64** `Phaser.GameObjects.Arc` sprites on scene creation and recycles them with zero per-burst allocations. Burst counts scale with `Settings.quality` (`high`: 100%, `medium`: 65%, `low`: 35%) and disable completely under `reducedMotion`.

Supported burst presets: `lightSlash`, `heavyImpact`, `bleed`, `occult`, `heal`, `ward`, `curse`.

## 3. Screen Effects (`src/vfx/screenEffects.ts`)

`ScreenEffects` drives `.screen-fx` via `data-fx` and `data-sanity` attributes:
- **Sanity Tiers**: `steady` (>75), `strained` (41–75), `low` (≤40) progressively tighten the vignette.
- **Transient Pulses**: `flash` (heavy impacts / lightning), `darken` (curses), `aberration` (sanity attacks), `scratches` (enemy hits).

## 4. Visual Anomaly System (`src/vfx/anomalies.ts`)

`AnomalyScheduler` enforces a global cooldown (11s), per-anomaly cooldowns (16s–36s), and low base probability (22%, rising slightly at low Sanity) so horror events remain rare and unsettling rather than repetitive.

## 5. Hit-Stop & Performance

Heavy attacks trigger a **55 ms** visual-only `hitStopUntil` pause in `Room.update` without pausing combat state or input. Quality levels (`High` / `Medium` / `Low`) bound rain streaks, dust motes, parallax, film grain, and particle burst counts.
