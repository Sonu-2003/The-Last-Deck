# Architecture

| Surface | Ownership |
| --- | --- |
| `src/combat/cards.ts` | Card definitions, effects, targeting, deck entries, art and sound references |
| `src/combat/enemy.ts` | Enemy properties and deterministic intent selection |
| `src/combat/battle.ts` | Encounter state, energy, zones, effects, and turn resolution |
| `src/scenes/Room.ts` | Phaser scene, loading, canvas sizing, atmosphere, and one-shot visual reactions |
| `src/ui/Table.ts` | Controller, input routing, action timing, DOM updates, and focus |
| `src/audio/mixer.ts` | Web Audio gesture unlock, buses, ambience, and cues |
| `src/systems/settings.ts` | Versioned local storage preferences and OS motion defaults |

Combat state transitions are synchronous and independent of the scene. The view renders state after each action. End turn enters the enemy phase before the visual delay, so repeated input cannot resolve the same turn twice. A restart creates fresh state, clears pending presentation timers, and preserves settings and the audio graph. Browser tests interact through the real controls without editing battle state.

Phaser draws the scene while the browser lays out the semantic hand and targeting controls. The combined approach keeps card text selectable by assistive technology and responsive without redrawing a canvas HUD each frame. Visual updates keep a fixed number of dust motes and atmosphere sprites. The HTML shade supplies post-processing-style contrast without a custom full-screen shader.

Sanity is currently a stable HUD placeholder. Future work can derive presentation cues from versioned run state. At present, only user preferences persist. Distribution uses Vite's relative asset base for deployment under a subpath.
