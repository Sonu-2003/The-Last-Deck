# Asset manifest

All art ships locally. Runtime audio is synthesized and fonts are self-hosted through the lockfile.

| Asset | Origin and current use | Future replacement |
| --- | --- | --- |
| `public/art/hall.webp` | Original generated environment plate for this project, WebP. Mansion interior, chamber lighting, table, and The Crawling Man. | Separate background, creature, and foreground layers with authored animation. |
| `public/art/engraving-0.webp` to `engraving-4.webp` | Original generated engraving sheet, cropped and compressed as WebP. Strike, Guard, Flashlight, Shove, Bandage in order. | Production illustrations matched to the same framing and contrast. |
| `public/art/crawling-man.webp` | Feathered layer from the original plate for subtle creature movement. | Replace with independently animated creature artwork. |
| `public/sigil.svg` | Original hand-authored eye-and-card mark used by boot and the masthead. | Refine alongside final logotype. |
| Glow, fog, dust, vignette, and hit feedback | Phaser and CSS primitives in `Room.ts` and `style.css`. | Keep as low-cost cues and adapt once layered art is available. |
| Music, ambience, cards, and combat cues | Original Web Audio synthesis in `mixer.ts`. No audio samples. | Record and master distinct cues and seamless ambience. |
| Cinzel and Cormorant Garamond | Fontsource packages under SIL Open Font License 1.1. License notices ship in `public/licenses/`. | Retain unless typography or licensing needs change. |
| `src/vfx/enemies.ts` | Procedural high-contrast gothic silhouettes for The Nurse, The Weeping Child, The Collector, and The Hollow Knight. | Replace with commissioned layered enemy artwork and articulated parts. |
| `src/vfx/particles.ts` & `src/vfx/screenEffects.ts` | Pooled Phaser particle bursts and CSS/DOM post-processing overlays. | Tune alongside final enemy and environment layers. |
