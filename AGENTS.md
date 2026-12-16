# The Last Deck

The Last Deck is an original web-first gothic horror roguelike deckbuilder. The current milestone is one playable encounter, The Antechamber, against The Crawling Man.

- Keep the static browser build on Phaser 3, TypeScript, and Vite. Replace Phaser only with explicit user direction. Maintain ordinary static hosting compatibility and keep publisher services optional.
- Keep the combat model in `src/combat` independent of Phaser, DOM, timers, audio, and storage. Cards are data with stable IDs. Each instance must exist in exactly one zone. Resolve rules through the existing actions and preserve working systems during incremental changes.
- Draw each encounter from a reproducible seed. Player-facing intent must agree with the resolved enemy action. Verify changes to card rules, targeting, turn progression, or restart with model tests and real browser input.
- Keep the room, candlelit palette, readable parchment cards, and restrained reactions consistent. Preserve route-to-action clarity on mouse, keyboard, and touch. Respect reduced motion and preserve essential signals when effects are reduced.
- Keep audio gesture-gated with independent buses. Bundle original or approved, appropriately licensed assets only. Record origin and replacement status in the asset manifest.
- Start with a 16.7 ms frame budget on capable devices. Measure bottlenecks in the production build, keep texture and audio payloads bounded, and clean up transient effects and listeners.
- The task's Cloud checkout is already isolated. Work from it. Create a worktree only when the user requests one.

## References

Use [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) as the primary reference. Start with its router and use the relevant skills for the current task. Its current Phaser guide includes Phaser 4 examples, so verify APIs against the installed Phaser 3 version. Consult [gamedev-skills](https://github.com/bindaksu/gamedev-skills) for studio discipline reviews and [game-development](https://github.com/sbenson2/game-development) for design evaluation. [MengTo/Skills](https://github.com/MengTo/Skills) is an optional reference for compatible techniques. Project scope and Phaser architecture take precedence.

## Commands

Use `npm ci` to install from the lockfile. Run `npm run dev` for development. Before completing work, run `npm run typecheck`, `npm test`, and `npm run build`. For changes visible to a player, run `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` in a separate process and `npm run test:browser`, then inspect captures and browser diagnostics. Record which devices and paths were exercised. Update the relevant project notes when making a lasting design, architecture, or asset decision.
