# Song Lesson Feature Flow

## User Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      START APPLICATION                       │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
                   ┌──────────────────┐
                   │ Select THEREMIN  │
                   └────────┬─────────┘
                            │
              ┌─────────────┼─────────────┐
              │             │             │
              ▼             ▼             ▼
      ┌──────────┐  ┌──────────────┐  ┌──────────────┐
      │Free Play │  │ Note Lesson  │  │ Song Lesson  │ ← NEW!
      └──────────┘  └──────────────┘  └──────┬───────┘
                                              │
                                              ▼
                                     ┌────────────────┐
                                     │ Choose Song:   │
                                     │ • Twinkle      │
                                     │ • Rainbow      │
                                     │ • Ode to Joy   │
                                     │ • Jasmine      │
                                     └───────┬────────┘
                                             │
                                             ▼
                              ┌──────────────────────────┐
                              │ Read Technique Guide     │
                              │ "Dip left hand between   │
                              │  identical notes..."     │
                              └────────────┬─────────────┘
                                           │
                                           ▼
                              ┌──────────────────────────┐
                              │ Note Display: C4         │
                              │ Lyric: "Twin-"          │
                              │ Tip: "Steady (~50%)"    │
                              └────────────┬─────────────┘
                                           │
                    ┌──────────────────────┼──────────────────────┐
                    │                      │                      │
                    ▼                      ▼                      ▼
            ┌──────────────┐      ┌──────────────┐      ┌──────────────┐
            │ Adjust Left  │      │ Adjust Right │      │ Hold Pitch   │
            │ Hand for     │──────│ Hand for     │──────│ for Duration │
            │ Pitch (C4)   │      │ Volume (50%) │      │ (progress    │
            └──────────────┘      └──────────────┘      │ bar fills)   │
                                                         └──────┬───────┘
                                                                │
                                   ┌────────────────────────────┤
                                   │                            │
                                   ▼                            ▼
                         ┌──────────────────┐          ┌────────────┐
                         │ Note Complete! ✓ │          │ Skip Note  │
                         └────────┬─────────┘          └────────────┘
                                  │
                                  ▼
                      ┌──────────────────────┐
                      │ Advance to Next Note │
                      │ Lyric: "-kle"       │
                      │ Tip: "Dip & Lift"   │
                      └──────────┬───────────┘
                                 │
                    ┌────────────┴────────────┐
                    │                         │
                    ▼                         ▼
          ┌──────────────────┐      ┌────────────────┐
          │ Continue Song    │      │ Song Complete! │
          │ (repeat cycle)   │      │ 🎵 Restart? 🎵 │
          └──────────────────┘      └────────────────┘
```

## State Transitions

### Mode Selection
```
thereminSongActive = false  (Free Play / Note Lesson)
         │
         │ Click "Song Lesson" Button
         ▼
thereminSongActive = true
thereminLessonActive = false
songHoldStart = null
songHoldFrac = 0
         │
         │ loadSong(songId)
         ▼
Display song metadata
Show first note (songNoteIdx = 0)
```

### Note Detection Loop
```
┌─────────────────────────────────┐
│ Each Animation Frame (60fps)    │
├─────────────────────────────────┤
│                                 │
│ 1. updateTheremin(landmarks)    │
│    → Calculate pitch & volume   │
│                                 │
│ 2. checkThereminSong()         │
│    ┌─ Get current song note    │
│    ├─ Calculate pitch ratio    │
│    ├─ Check in tune (±8.5%)   │
│    └─ Check volume (>8%)      │
│                                 │
│ 3. IF in tune:                 │
│    ├─ Start hold timer         │
│    ├─ Update songHoldFrac      │
│    └─ IF held long enough:    │
│       └─ advanceSongNote()    │
│                                 │
│ 4. ELSE (not in tune):         │
│    └─ Reset hold timer         │
│                                 │
│ 5. Update progress bar         │
│    └─ songHoldFill.width =    │
│       songHoldFrac × 100%      │
│                                 │
└─────────────────────────────────┘
```

## Data Flow

### Song Structure
```javascript
THEREMIN_SONGS = {
  twinkle: {
    id: 'twinkle',
    title: 'Twinkle Twinkle Little Star',
    composer: 'Traditional',
    bpm: 80,
    techniqueGuide: '...',
    notes: [
      {
        note: 'C4',        // Note name
        name: 'C4',        // Display name
        lyric: 'Twin-',    // Syllable
        beats: 1.0,        // Duration
        volTip: 'Steady'   // Volume guidance
      },
      // ... more notes
    ]
  },
  // ... more songs
}
```

### Detection Parameters
```javascript
// Pitch Tolerance
ratio = audio.thereminPitch / targetFreq
inTune = ratio > 0.915 && ratio < 1.092  // ±8.5%

// Volume Threshold
inTune = inTune && audio.thereminVolNorm > 0.08

// Hold Duration
holdTimeMs = (beats × 60000 / bpm) × 0.8  // 80% of beat duration

// Progress
songHoldFrac = (now - songHoldStart) / holdTimeMs
```

## UI Component Hierarchy

```
thereminSongPanel (card)
├─ card-header
│  ├─ h3: "Song Lesson"
│  └─ songSelector (dropdown)
├─ songMetadata
│  ├─ songComposer
│  └─ songBpm
├─ songTechniqueGuide (technique tips)
├─ songNoteDisplay (large note: C4)
├─ songLyricDisplay (lyric: Twin-)
├─ songVolTip (volume guidance)
├─ songHoldWrap
│  └─ songHoldFill (progress bar)
├─ songProgressRow (progress dots)
└─ song-controls
   ├─ restartSongBtn
   └─ skipNoteBtn
```

## Event Handlers

```javascript
// Mode Selection
btnThereminSong.click → activates song mode
btnThereminFree.click → deactivates song mode
btnThereminLesson.click → deactivates song mode

// Song Controls
songSelector.change → loadSong(songId)
restartSongBtn.click → reset to first note
skipNoteBtn.click → advance to next note

// Instrument Switch
instrBtn.click → hide song panel if not theremin
```

## Integration Points

### With Existing Theremin
- Uses same `audio.thereminPitch` and `audio.thereminVolNorm`
- Uses same `updateTheremin()` for hand tracking
- Renders same pitch/volume bars visualization
- Shares same instrument switching logic

### With Note Lesson
- Mutually exclusive modes (only one active at a time)
- Similar UI structure (reuses CSS patterns)
- Similar detection logic (pitch + volume + hold)
- Different hold duration calculation (BPM-based vs fixed)

### With State Management
- All state in `state.js` object
- No new global variables
- Follows existing mutation patterns
- Properly cleaned up on mode switch
