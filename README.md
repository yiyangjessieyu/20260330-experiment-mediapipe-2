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
| **Theremin** | Hover hands in the air. Left hand height = pitch (up = high). Right hand height = volume (up = loud). Includes Note Lesson and Song Lesson modes. |

### Controls

- Switch instruments via the top bar buttons
- Guitar: toggle **Free Play** or **Chord Lesson** sub-modes
- Theremin: toggle **Free Play**, **Note Lesson**, or **Song Lesson** sub-modes
- In Chord Lesson: double-click the chord name to hear a preview
- In Song Lesson: select from 4 classic songs and follow along with lyrics and volume tips

## Components

| File | Purpose |
|------|---------|
| `server.js` | Express static file server, port 3002 |
| `public/index.html` | Main HTML structure with all UI panels |
| `public/js/main.js` | Entry point, MediaPipe setup, render loop |
| `public/js/state.js` | Global state management |
| `public/js/constants.js` | Instrument types, modes, and color definitions |
| `public/js/data.js` | Instrument data (strings, drums, chords, notes) |
| `public/js/songs.js` | Song lesson database with lyrics and timing |
| `public/js/audio.js` | Web Audio synthesis (Karplus-Strong, theremin, drums) |
| `public/js/detection.js` | Hand tracking and gesture detection |
| `public/js/render.js` | Canvas drawing (instruments, hands, UI) |
| `public/js/ui.js` | DOM manipulation and event handlers |
| `public/js/draw.js` | Draw mode functionality |
| `public/style.css` | All styling |

### External Dependencies

- **MediaPipe Hands** (`@mediapipe/hands@0.4`) — real-time hand landmark detection via CDN
- **MediaPipe Camera Utils** (`@mediapipe/camera_utils@0.3`) — webcam feed helper via CDN
- **express** — Node.js HTTP server (npm)

### Audio

All sound is synthesised in-browser using the Web Audio API:
- **Guitar / Guzheng** — Karplus-Strong physical modelling
- **Drums** — oscillator envelopes + filtered noise bursts
- **Theremin** — continuous oscillator with LFO vibrato, pitch/gain controlled by hand position

### Theremin Song Lessons

The Song Lesson mode includes 4 classic songs:
- **Twinkle Twinkle Little Star** — Traditional beginner-friendly melody
- **Somewhere Over the Rainbow** — Harold Arlen's classic with octave leaps
- **Ode to Joy** — Beethoven's powerful orchestral theme
- **Jasmine Flower (茉莉花)** — Chinese folk song with pentatonic scale

Each song includes:
- Note sequences with lyrics
- Beat timing based on BPM
- Volume control tips for expression
- Technique guidance for hand movements
- Real-time progress tracking

## Running Locally

### Prerequisites

- **Node.js** (v14 or higher)
- **npm** (comes with Node.js)
- A **webcam** (required for hand tracking)
- A modern browser (Chrome, Edge, or Firefox recommended)

### Setup & Run

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the server**
   ```bash
   node server.js
   ```

3. **Open in browser**
   
   Navigate to [http://localhost:3002](http://localhost:3002)

4. **Allow camera access**
   
   When prompted, grant the browser permission to use your webcam

### Troubleshooting

- **Node.js library error on macOS** (e.g., `Library not loaded: libicui18n.73.dylib`): This happens when Homebrew packages are out of sync. Fix with: `brew reinstall node`
- **Port already in use?** The server runs on port 3002 by default. If that port is busy, edit `server.js` to use a different port.
- **Camera not working?** Make sure your browser has camera permissions enabled and no other application is using the webcam.
- **Hands not detected?** Ensure good lighting and keep your hands visible within the camera frame.
