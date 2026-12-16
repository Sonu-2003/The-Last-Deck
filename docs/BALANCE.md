# Balance & Combat Design Notes

This document records the numerical baselines, synergies, and anti-exploit guardrails for the 26-card pool and 5 encounters in **The Last Deck**.

## 1. Core Economy Baselines

- **Player Starting Stats**: 80 Max HP, 100 Sanity, 3 Energy/turn, 5 cards drawn/turn.
- **Between-Encounter Recovery**: +8 HP restored (up to Max HP) when descending to the next encounter, rewarding efficient blocking while keeping self-harm cards meaningful.
- **1 Energy Baseline**:
  - **Attack**: 6–8 damage (`Strike` = 6, `Iron Poker` = 8 conditional 12, `Desperate Swing` = 4 × 2 = 8).
  - **Skill (Block)**: 5–7 Block (`Guard` = 5, `Salt Circle` = 7, `Flashlight` = 3 + Draw 1 + Reveal).
  - **Status Equivalents**: 1 Weak/Vulnerable/Mark ≈ 2–3 damage value; 1 Bleed ≈ 2.5 total damage over time (decaying 1/turn).
- **0 Energy Baseline**:
  - Must carry an **Exhaust** tag, a **HP/Sanity/Curse** cost, or **set up** rather than raw repeatable damage (`Cold Focus`: +1 Energy, −3 Sanity, Exhaust; `Bloodletting`: −4 HP, +2 Energy; `Blood Contract`: 18 dmg, −4 Max HP; `Forbidden Knowledge`: Draw 3, −10 Sanity, +Dread).
- **2 Energy Baseline**:
  - ~12–16+ total value (`Barricade`: 12 Block + Draw 1; `Hemorrhage`: 10 dmg + immediate Bleed trigger; `Lights Out`: Disrupt enemy turn + −8 Sanity + Dread).

## 2. Archetype Synergies

1. **Bleed & Attrition**: `Rusty Scalpel` (3 Bleed) + `Serrated Edge` (4 Bleed) + `Hemorrhage` (triggers Bleed immediately without consuming it).
2. **Mark & Multi-Hit**: `Mark the Flesh` (+2 Mark, Draw 1) + `The Watcher` (+1 Strength, +2 Mark) + `Desperate Swing` (hits twice, doubling Strength and Mark bonuses).
3. **Blood & Low-HP**: `Bloodletting` / `Crimson Rite` / `Blood Contract` trade HP or Max HP for tempo and Strength, accelerating `Dead Man's Hand` (+4 damage per 15 HP missing).
4. **Control & Ward**: `Flashlight`, `Shove`, `Salt Circle`, `Barricade`, `Candle Ward`, and `Lights Out` mitigate spikes like `Hollow Lunge` (16) and `Crushing Blow` (18).

## 3. Anti-Exploit & Loop Guardrails

- **No Infinite Loops**: `The Mirror` explicitly cannot copy itself (`lastPlayedCardId !== 'the_mirror'`), and all 0-cost draw/energy cards either Exhaust (`Cold Focus`), cost HP (`Bloodletting`), or inject Curses (`Forbidden Knowledge`).
- **No Unbounded Healing**: `Bandage` is the only player heal card and **Exhausts** on use, preventing stall-healing to full HP every fight.
- **No Dominant Pure-Defense Stall**:
  - `The Nurse` detects `>= 8` player Block on Turn 2 and switches to `Forceful Sedation` (10 dmg + 2 Vulnerable).
  - `The Collector` injects `Bleeding Ink` / `Hollow Echo` Curses and scales `+2 Strength`.
  - `The Hollow Knight` scales `+2 Strength` and hits for 18+, out-scaling passive Block.

## 4. Enemy Curve

| Encounter | Enemy | HP | Tactical Identity |
| --- | --- | --- | --- |
| I | The Crawling Man | 48 | Telegraphed 16-dmg spike + 1-turn energy drain |
| II | The Nurse | 54 | Bleed pressure, self-heal (`Triage`), punishes ≥8 Block |
| III | The Weeping Child | 44 | Multi-hit (`3 × 3`), Sanity drain, Weak + Vulnerable |
| IV | The Collector | 58 | Curse injection, intent obscuring (`Unknown`), Strength scaling |
| V | The Hollow Knight | 68 | Heavy armor (`12 Block`), Strength scaling, 18-dmg `Crushing Blow` |
