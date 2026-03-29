# Air Guitar

**Author:** Workshop Participant
**Created:** 2026-03-26
**Purpose:** A browser-based air instrument game using hand tracking via webcam

## Description

Play four different virtual instruments using only your hands in front of a camera. No controller needed — MediaPipe tracks your hand movements in real time.

### Instruments

| Mode | How to Play |
|------|-------------|
| **Guitar** | Move hand up/down across the horizontal strings. Position on X-axis shifts pitch (frets). Includes a Chord Lesson mode. |
| **Guzheng** | Same crossing motion as guitar but with 13 pentatonic strings (D3–F#5). Warmer, brighter plucked sound. |
| **Drums** | Strike downward into the on-screen pad zones — Hi-Hat, Crash, Tom, Snare, Kick. The faster the strike, the louder the hit. |
| **Theremin** | Hover hands in the air. Left hand height = pitch (up = high). Right hand height = volume (up = loud). |

### Controls

- Switch instruments via the top bar buttons
- Guitar only: toggle **Free Play** or **Chord Lesson** sub-modes
- In Chord Lesson: double-click the chord name to hear a preview

## Components

| File | Purpose |
|------|---------|
| `server.js` | Express static file server, port 3002 |
| `public/index.html` | All game logic, audio synthesis, hand tracking, and rendering |

### External Dependencies

- **MediaPipe Hands** (`@mediapipe/hands@0.4`) — real-time hand landmark detection via CDN
- **MediaPipe Camera Utils** (`@mediapipe/camera_utils@0.3`) — webcam feed helper via CDN
- **express** — Node.js HTTP server (npm)

### Audio

All sound is synthesised in-browser using the Web Audio API:
- **Guitar / Guzheng** — Karplus-Strong physical modelling
- **Drums** — oscillator envelopes + filtered noise bursts
- **Theremin** — continuous oscillator with LFO vibrato, pitch/gain controlled by hand position

## Running

```bash
npm install
node server.js
# Open http://localhost:3002
```
