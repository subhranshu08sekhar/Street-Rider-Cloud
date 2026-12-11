# Street Ride — Retro Arcade

A retro arcade 3-lane street racing game built with HTML5 Canvas, CSS, and vanilla JavaScript.

## Features

- **Retro Arcade Styling**: Neon borders, pixel typography (`Press Start 2P`), and a responsive arcade cabinet layout.
- **Nickname Entry**: Prompts for a 3–12 character player nickname on first visit, with an option to change it anytime.
- **Increasing Difficulty**: Road speed, oncoming traffic speed, and spawn rate scale up as your score increases.
- **Score Tracking & Medals**: Earn Bronze (10+), Silver (20+), Gold (30+), and Platinum (40+) medals.
- **8-Bit Sound Effects**: Web Audio API synthesized steering, scoring, and crash sounds with a persistent SFX mute toggle.
- **Local Leaderboard**: Displays the top 10 local scores clearly labeled as **LOCAL**.

## Controls

- **Keyboard**: `ArrowLeft` / `ArrowRight` or `A` / `D` to switch lanes; `Space` or `Enter` to start/restart.
- **Mouse / Touch**: Tap or click the left or right half of the canvas to steer.

## Architecture

- `public/index.html` — Arcade cabinet layout, overlays (Nickname, Start, Game Over), and the Local Leaderboard panel.
- `public/style.css` — Retro arcade theme, responsive layout, and medal badges.
- `public/game.js` —
  - `StorageService`: Abstracts persistence over `localStorage` (nickname, personal best, mute state, and top-10 local leaderboard) so cloud backends like Firebase can be integrated later without changing game logic.
  - `SoundEngine`: Zero-dependency Web Audio API 8-bit sound synthesizer.
  - `StreetRideGame`: `requestAnimationFrame` loop with delta-time physics, traffic spawning, collision detection, and UI state management.

## Current Storage Implementation

All player data (nickname, personal best score, mute preference, and the top-10 leaderboard) is currently stored locally in the browser via `localStorage` under `street_ride_*` keys. No cloud backend or Firebase integration is connected yet.

## Running Locally

Serve the `public/` directory with any static HTTP server, for example:

```bash
npx serve public -l 8080
```

Then open `http://localhost:8080` in your browser.
