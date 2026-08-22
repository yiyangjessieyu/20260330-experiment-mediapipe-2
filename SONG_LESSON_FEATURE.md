# Song Lesson Feature Implementation

## Overview
Added a comprehensive song lesson feature to the theremin instrument, allowing users to learn and play complete songs with lyrics, timing, and technique guidance.

## Files Added/Modified

### New Files
1. **public/js/songs.js**
   - Database of 4 songs with complete metadata
   - Each song includes: title, composer, BPM, scale, notes with lyrics, beat durations, and volume tips

### Modified Files

1. **public/index.html**
   - Added "Song Lesson" button to theremin controls
   - Created new `thereminSongPanel` with:
     - Song selector dropdown
     - Metadata display (composer, BPM)
     - Technique guide section
     - Note, lyric, and volume tip displays
     - Progress bar and dots
     - Restart and Skip controls

2. **public/js/state.js**
   - Added song lesson state tracking:
     - `thereminSongActive`: boolean flag
     - `currentSongId`: selected song identifier
     - `songNoteIdx`: current note position in song
     - `songHoldStart`: timestamp for hold detection
     - `songHoldFrac`: progress fraction (0-1)

3. **public/js/data.js**
   - Added `NOTE_FREQ_MAP` for converting note names to frequencies
   - Maps notes B3 through C5 to their Hz values

4. **public/js/main.js**
   - Imported `THEREMIN_SONGS` and `NOTE_FREQ_MAP`
   - Imported new UI functions: `showSongNote`, `advanceSongNote`
   - Added `checkThereminSong()` function for pitch/timing detection
   - Updated theremin detection logic to handle song mode
   - Initialized song UI on startup

5. **public/js/ui.js**
   - Imported songs and note frequency map
   - Added song lesson functions:
     - `buildSongProgressDots()`: renders progress indicators
     - `showSongNote(idx)`: displays current note/lyric/tips
     - `advanceSongNote()`: moves to next note with feedback
     - `loadSong(songId)`: initializes a new song
   - Added event handlers for:
     - Song mode button
     - Song selector dropdown
     - Restart and skip buttons
   - Updated mode switching to properly hide/show song panel

6. **public/js/render.js**
   - Added song hold progress bar update in theremin rendering
   - Updates `songHoldFill` width based on `state.songHoldFrac`

7. **public/style.css**
   - Added comprehensive styling for song lesson panel:
     - `.song-selector`: dropdown styling
     - `#songMetadata`: composer/BPM display
     - `#songTechniqueGuide`: technique instruction box
     - `#songNoteDisplay`: large note name display
     - `#songLyricDisplay`: prominent lyric text
     - `#songVolTip`: volume guidance text
     - `#songHoldWrap` / `#songHoldFill`: progress bar
     - `#songProgressRow`: progress dots container
     - `.song-controls`: button layout

8. **README.md**
   - Updated components table with all JavaScript modules
   - Added "Theremin Song Lessons" section
   - Listed all 4 available songs with descriptions
   - Updated instrument descriptions
   - Enhanced controls documentation

## Features Implemented

### Song Database
- **4 Classic Songs**:
  1. Twinkle Twinkle Little Star (Traditional)
  2. Somewhere Over the Rainbow (Harold Arlen)
  3. Ode to Joy (Beethoven)
  4. Jasmine Flower - 茉莉花 (Chinese Folk)

### Song Metadata
Each song includes:
- Title and composer
- BPM (beats per minute) for timing
- Musical scale and root note
- Technique guide with hand movement strategy

### Note-by-Note Guidance
Each note in a song provides:
- **Note name**: Musical pitch (e.g., C4, G4, C5)
- **Lyric**: Word or syllable to sing
- **Beats**: Duration relative to BPM
- **Volume tip**: Guidance for left hand position (e.g., "Swell UP (~85%)")

### Real-time Detection
- Detects when user plays correct pitch (±8.5% tolerance)
- Requires sufficient volume (>8% normalized)
- Hold duration calculated from beats and BPM
- Visual progress bar fills as user holds note
- Automatic advancement to next note when complete

### User Interface
- Song selector dropdown to choose from 4 songs
- Displays composer and BPM
- Shows technique guidance specific to each song
- Large note display with current lyric
- Volume tip updates per note
- Progress dots show position in song
- Restart button to begin song again
- Skip button to jump to next note
- Completion feedback when song finishes

## How It Works

### Detection Logic
1. **Pitch matching**: Compares theremin pitch to target frequency
   - Ratio must be between 0.915 and 1.092 (±8.5%)
2. **Volume check**: Ensures user is playing (>8% volume)
3. **Timing**: Hold duration based on `(beats × 60000ms / BPM) × 0.8`
4. **Progress**: Updates visual bar as user holds correct pitch
5. **Advancement**: Moves to next note automatically when timer completes

### State Management
- Song mode mutually exclusive with free play and note lesson
- Mode buttons update visibility of appropriate panels
- Hold state resets when switching modes or missing pitch
- Song progress persists until song restarts or changes

### Integration
- Seamlessly integrates with existing theremin synthesis
- Uses same pitch/volume detection as note lesson
- Renders alongside existing theremin visualization
- Shares instrument switching and mode management

## Usage

1. **Select Theremin** instrument
2. **Click "Song Lesson"** mode button
3. **Choose a song** from dropdown (default: Twinkle Twinkle)
4. **Read technique guide** for hand movement strategy
5. **Match pitch** with left hand (up = high, down = low)
6. **Control volume** with right hand (up = loud, down = soft)
7. **Hold notes** for specified duration to advance
8. **Follow lyrics** and volume tips for expression
9. **Watch progress dots** to track position
10. **Use restart** to practice again

## Technical Notes

- All timing calculations use JavaScript `Date.now()`
- Progress bar updates at 60fps via render loop
- DOM updates batched to minimize reflow
- State mutations follow existing pattern (direct property modification)
- Event handlers properly clean up song state on mode switch
- CSS follows existing design system (variables, spacing, colors)

## Future Enhancement Possibilities

- Add more songs to library
- Implement difficulty ratings
- Add practice mode with slowed tempo
- Record and playback user performance
- Add visual pitch guidance arrows (like note lesson)
- Support custom song uploads
- Add scoring based on accuracy and timing
- Multi-hand harmony support
- Export song progress statistics
