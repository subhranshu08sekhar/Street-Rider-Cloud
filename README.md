# Street Ride — Retro Arcade

A retro arcade 3-lane street racing game built with HTML5 Canvas, CSS, and vanilla JavaScript.

## Features

- **Retro Arcade Styling**: Neon borders, pixel typography (`Press Start 2P`), and a responsive arcade cabinet layout.
- **Nickname Entry**: Prompts for a 3–12 character player nickname on first visit, with an option to change it anytime.
- **Increasing Difficulty**: Road speed, oncoming traffic speed, and spawn rate scale up as your score increases.
- **Score Tracking & Medals**: Earn Bronze (10+), Silver (20+), Gold (30+), and Platinum (40+) medals.
- **8-Bit Sound Effects**: Web Audio API synthesized steering, scoring, and crash sounds with a persistent SFX mute toggle.
- **Global Cloud Leaderboard**: Real-time top 10 leaderboard powered by Cloud Firestore (`CLOUD` / `OFFLINE` status indicator).

## Controls

- **Keyboard**: `ArrowLeft` / `ArrowRight` or `A` / `D` to switch lanes; `Space` or `Enter` to start/restart.
- **Mouse / Touch**: Tap or click the left or right half of the canvas to steer.

## Architecture

- `public/index.html` — Arcade cabinet layout, overlays (Nickname, Start, Game Over), and the Local Leaderboard panel.
- `public/style.css` — Retro arcade theme, responsive layout, and medal badges.
- `public/game.js` —
  - `StorageService`: Local persistence for nickname, personal best, and mute state via `localStorage`.
  - `CloudService`: Firebase Anonymous Authentication + Cloud Firestore real-time leaderboard (`onSnapshot`) and transactional best-score updates (`runTransaction`), with automatic `OFFLINE` fallback.
  - `SoundEngine`: Zero-dependency Web Audio API 8-bit sound synthesizer.
  - `StreetRideGame`: `requestAnimationFrame` loop with delta-time physics, traffic spawning, collision detection, and UI state management.

## Cloud Architecture (Firebase)

- **Firebase Anonymous Authentication**: Assigns each player a persistent `uid` without requiring sign-up.
- **Cloud Firestore (`leaderboard` collection)**:
  - Document ID: authenticated user's `uid`.
  - Fields: `playerName` (string, 3–12 chars), `bestScore` (integer), `updatedAt` (server timestamp).
  - Transactional updates ensure a player's document is only created or updated when they beat their previous personal best.
  - Real-time `onSnapshot` listener keeps the top 10 leaderboard updated automatically.
  - Security rules (`firestore.rules`) allow authenticated reads, restrict writes to the player's own `uid`, validate field types/ranges, prevent decreasing scores, and deny deletions.

## Live Demo

Play online: https://street-rider-2206d.web.app

## Deploying to Firebase

1. Ensure you are logged in (`firebase login`) and targeting `street-rider-2206d` (`.firebaserc`).
2. Deploy Firestore security rules and Hosting:

```bash
firebase deploy --only firestore:rules
firebase deploy --only hosting
```

## Running Locally

Serve the `public/` directory with any static HTTP server, for example:

```bash
npx serve public -l 8080
```

Then open `http://localhost:8080` in your browser.
