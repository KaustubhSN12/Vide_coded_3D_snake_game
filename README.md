# Tbonesaap — 3D Snake & Ladder

A static 3D Snake & Ladder web game built with Three.js, HTML, CSS, and Web Audio API. No build step required.

## Quick Deploy Online

- **Vercel Drop (fastest):** Go to [https://vercel.com]([https://app.netlify.com/drop]( https://tbonesaap.vercel.app/)) and drag-and-drop `tbonesaap-deploy.zip` (or the `tbonesaap` folder).
- **Cloudflare Pages:** Create a project → **Upload assets** → upload `tbonesaap-deploy.zip`.
- **GitHub Pages:** Push these files to a repo root, then enable **Settings → Pages → Deploy from branch (`main` / `/root`)**.
- **Vercel:** Run `vercel` or upload the folder in the Vercel dashboard (Framework Preset: **Other**).

## Files Included

- `index.html` — App entry point
- `css/styles.css` — UI styling
- `js/constants.js` — Board layout, colors, snakes, and ladders
- `js/audio.js` — Procedural Web Audio sound effects
- `js/textures.js` — Procedural board, dice, snake skin, nameplate, and portrait textures
- `js/board.js` — 3D wooden board, tiles, island environment, and dice tray
- `js/entities.js` — 3D snakes, ladders, pawns, dice, and confetti system
- `js/main.js` — Three.js scene, controls, AI, animations, and HUD logic
- `assets/face.jpg` — Custom logo and snake face image
