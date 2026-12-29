# Call Break

Classic 4-player Call Break card game built with React, TypeScript, and Vite — designed for both **mobile portrait** and **desktop** screens.

## Features
- Exact Call Break rules: Spades (`♠`) are always trump, must follow suit and beat the trick if able, must trump/over-trump when void, and classic `bid + 0.1 × extra` / `-bid` scoring.
- Smart AI opponents (`Casual`, `Standard`, `Sharp`) with card tracking and bid-aware play.
- Adaptive mobile portrait hand layout (2-row staggered hand for 8+ cards, single fanned row on desktop/endgame) with 1-Tap and 2-Tap Confirm play modes.
- Redeal option when dealt no Spades or no face cards (`J`, `Q`, `K`, `A`).
- Synthesized Web Audio sound effects, round-by-round scoreboard, final match podium, and local stats persistence.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run lint
```

## Deployment
Automatically deployed to GitHub Pages via `.github/workflows/deploy.yml` on push to `main`:
https://rahulblhra.github.io/callBreak/
