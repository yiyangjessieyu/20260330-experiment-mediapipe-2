/**
 * ============================================================================
 * Vision Theremin - Learner Mode Songs Database (`js/songs.js`)
 * ============================================================================
 * 
 * Developer Note:
 * Contains note sequences, lyrics, metadata, volume hand tips, and rhythmic
 * beat durations for timing & pitch practice mode.
 */

export const THEREMIN_SONGS = {
  rainbow: {
    id: 'rainbow',
    title: 'Somewhere Over the Rainbow (Full Lesson)',
    composer: 'Harold Arlen',
    scale: 'major',
    root: 'C',
    octave: 4,
    bpm: 72,
    techniqueGuide: 'Left-Hand Strategy: Start low/medium on "Some-", then raise hand UP for the soaring C5 octave leap on "-where"! Dip slightly between notes for clean separation.',
    notes: [
      // Verse 1
      { note: 'C4', name: 'C4', lyric: 'Some-', beats: 2.0, volTip: 'Medium Vol (~35%)' },
      { note: 'C5', name: 'C5', lyric: '-where', beats: 2.0, volTip: 'Swell UP (~85%) Octave Leap!' },
      { note: 'B4', name: 'B4', lyric: 'o-', beats: 1.0, volTip: 'Keep Steady (~65%)' },
      { note: 'G4', name: 'G4', lyric: '-ver', beats: 1.0, volTip: 'Keep Steady (~60%)' },
      { note: 'A4', name: 'A4', lyric: 'the', beats: 1.0, volTip: 'Quick Dip & Lift' },
      { note: 'B4', name: 'B4', lyric: 'rain-', beats: 1.0, volTip: 'Keep Steady (~60%)' },
      { note: 'C5', name: 'C5', lyric: '-bow', beats: 2.0, volTip: 'Gentle Swell (~75%)' },
      { note: 'C4', name: 'C4', lyric: 'way', beats: 2.0, volTip: 'Soften Vol (~40%)' },
      { note: 'A4', name: 'A4', lyric: 'up', beats: 2.0, volTip: 'Keep Steady (~55%)' },
      { note: 'G4', name: 'G4', lyric: 'high', beats: 3.0, volTip: 'Hold & Gently Fade Out' },
      
      // Verse 2
      { note: 'F4', name: 'F4', lyric: 'There\'s', beats: 1.0, volTip: 'Medium Vol (~45%)' },
      { note: 'E4', name: 'E4', lyric: 'a', beats: 1.0, volTip: 'Quick Dip & Lift' },
      { note: 'C4', name: 'C4', lyric: 'land', beats: 1.0, volTip: 'Soften (~35%)' },
      { note: 'D4', name: 'D4', lyric: 'that', beats: 1.0, volTip: 'Keep Steady (~45%)' },
      { note: 'E4', name: 'E4', lyric: 'I', beats: 1.0, volTip: 'Quick Dip & Lift' },
      { note: 'F4', name: 'F4', lyric: 'heard', beats: 1.0, volTip: 'Keep Steady (~55%)' },
      { note: 'D4', name: 'D4', lyric: 'of', beats: 1.0, volTip: 'Soften (~40%)' },
      { note: 'B3', name: 'B3', lyric: 'once', beats: 1.0, volTip: 'Warm Low Vol (~30%)' },
      { note: 'C4', name: 'C4', lyric: 'in', beats: 1.0, volTip: 'Keep Steady (~40%)' },
      { note: 'D4', name: 'D4', lyric: 'a', beats: 1.0, volTip: 'Quick Dip & Lift' },
      { note: 'E4', name: 'E4', lyric: 'lul-', beats: 1.5, volTip: 'Keep Steady (~50%)' },
      { note: 'C4', name: 'C4', lyric: '-la-', beats: 0.5, volTip: 'Soften (~35%)' },
      { note: 'D4', name: 'D4', lyric: '-by', beats: 3.0, volTip: 'Hold & Gently Fade Out' },
      
      // Chorus
      { note: 'C4', name: 'C4', lyric: 'Some-', beats: 2.0, volTip: 'Medium Vol (~35%)' },
      { note: 'C5', name: 'C5', lyric: '-where', beats: 2.0, volTip: 'Swell UP (~85%) Octave Leap!' },
      { note: 'B4', name: 'B4', lyric: 'o-', beats: 1.0, volTip: 'Keep Steady (~65%)' },
      { note: 'G4', name: 'G4', lyric: '-ver', beats: 1.0, volTip: 'Keep Steady (~60%)' },
      { note: 'A4', name: 'A4', lyric: 'the', beats: 1.0, volTip: 'Quick Dip & Lift' },
      { note: 'B4', name: 'B4', lyric: 'rain-', beats: 1.0, volTip: 'Keep Steady (~60%)' },
      { note: 'C5', name: 'C5', lyric: '-bow', beats: 2.0, volTip: 'Gentle Swell (~75%)' },
      { note: 'C4', name: 'C4', lyric: 'skies', beats: 2.0, volTip: 'Soften Vol (~40%)' },
      { note: 'A4', name: 'A4', lyric: 'are', beats: 2.0, volTip: 'Keep Steady (~55%)' },
      { note: 'G4', name: 'G4', lyric: 'blue', beats: 3.0, volTip: 'Hold & Gently Fade Out' },
      
      // Outro
      { note: 'F4', name: 'F4', lyric: 'And', beats: 1.0, volTip: 'Medium Vol (~45%)' },
      { note: 'E4', name: 'E4', lyric: 'the', beats: 1.0, volTip: 'Quick Dip & Lift' },
      { note: 'C4', name: 'C4', lyric: 'dreams', beats: 1.0, volTip: 'Soften (~35%)' },
      { note: 'D4', name: 'D4', lyric: 'that', beats: 1.0, volTip: 'Keep Steady (~45%)' },
      { note: 'E4', name: 'E4', lyric: 'you', beats: 1.0, volTip: 'Quick Dip & Lift' },
      { note: 'F4', name: 'F4', lyric: 'dare', beats: 1.0, volTip: 'Keep Steady (~55%)' },
      { note: 'D4', name: 'D4', lyric: 'to', beats: 1.0, volTip: 'Soften (~40%)' },
      { note: 'B3', name: 'B3', lyric: 'dream', beats: 1.0, volTip: 'Warm Low Vol (~30%)' },
      { note: 'C4', name: 'C4', lyric: 'come', beats: 2.0, volTip: 'Gentle Crescendo' },
      { note: 'D4', name: 'D4', lyric: 'true', beats: 3.0, volTip: 'Final Grand Fade Out' }
    ]
  },
  twinkle: {
    id: 'twinkle',
    title: 'Twinkle Twinkle Little Star',
    composer: 'Traditional',
    scale: 'major',
    root: 'C',
    octave: 4,
    bpm: 80,
    techniqueGuide: 'Left-Hand Strategy: Dip left hand quickly between identical notes (C4->C4, G4->G4) to articulate separate beats!',
    notes: [
      { note: 'C4', name: 'C4', lyric: 'Twin-', beats: 1.0, volTip: 'Steady (~50%)' },
      { note: 'C4', name: 'C4', lyric: '-kle', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'G4', name: 'G4', lyric: 'twin-', beats: 1.0, volTip: 'Swell (~70%)' },
      { note: 'G4', name: 'G4', lyric: '-kle', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'A4', name: 'A4', lyric: 'lit-', beats: 1.0, volTip: 'Swell (~75%)' },
      { note: 'A4', name: 'A4', lyric: '-tle', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'G4', name: 'G4', lyric: 'star', beats: 2.0, volTip: 'Hold & Fade' },
      { note: 'F4', name: 'F4', lyric: 'how', beats: 1.0, volTip: 'Steady (~60%)' },
      { note: 'F4', name: 'F4', lyric: 'I', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'E4', name: 'E4', lyric: 'won-', beats: 1.0, volTip: 'Steady (~50%)' },
      { note: 'E4', name: 'E4', lyric: '-der', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'D4', name: 'D4', lyric: 'what', beats: 1.0, volTip: 'Steady (~40%)' },
      { note: 'D4', name: 'D4', lyric: 'you', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'C4', name: 'C4', lyric: 'are', beats: 2.0, volTip: 'Fade Out' }
    ]
  },
  odeToJoy: {
    id: 'odeToJoy',
    title: 'Ode to Joy',
    composer: 'L. v. Beethoven',
    scale: 'major',
    root: 'C',
    octave: 4,
    bpm: 90,
    techniqueGuide: 'Left-Hand Strategy: Keep left hand raised high for a majestic, loud orchestral sound (~75-85% volume).',
    notes: [
      { note: 'E4', name: 'E4', lyric: 'Joy', beats: 1.0, volTip: 'Majestic Vol (~75%)' },
      { note: 'E4', name: 'E4', lyric: 'bright', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'F4', name: 'F4', lyric: 'spark', beats: 1.0, volTip: 'Swell (~80%)' },
      { note: 'G4', name: 'G4', lyric: 'of', beats: 1.0, volTip: 'Swell (~85%)' },
      { note: 'G4', name: 'G4', lyric: 'god-', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'F4', name: 'F4', lyric: '-ly', beats: 1.0, volTip: 'Steady (~80%)' },
      { note: 'E4', name: 'E4', lyric: 'gla-', beats: 1.0, volTip: 'Steady (~75%)' },
      { note: 'D4', name: 'D4', lyric: 'mor', beats: 1.0, volTip: 'Steady (~70%)' },
      { note: 'C4', name: 'C4', lyric: 'daugh-', beats: 1.0, volTip: 'Steady (~65%)' },
      { note: 'C4', name: 'C4', lyric: '-ter', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'D4', name: 'D4', lyric: 'of', beats: 1.0, volTip: 'Steady (~70%)' },
      { note: 'E4', name: 'E4', lyric: 'E-', beats: 1.0, volTip: 'Swell (~80%)' },
      { note: 'E4', name: 'E4', lyric: '-ly-', beats: 1.5, volTip: 'Dip & Lift' },
      { note: 'D4', name: 'D4', lyric: '-si-', beats: 0.5, volTip: 'Steady (~60%)' },
      { note: 'D4', name: 'D4', lyric: '-um', beats: 2.0, volTip: 'Grand Fade Out' }
    ]
  },
  jasmine: {
    id: 'jasmine',
    title: 'Jasmine Flower (茉莉花)',
    composer: 'Chinese Folk Song',
    scale: 'pentatonic',
    root: 'G',
    octave: 4,
    bpm: 66,
    techniqueGuide: 'Left-Hand Strategy: Gentle, flowing volume curves. Soft volume on low notes, graceful swells on high C5.',
    notes: [
      { note: 'E4', name: 'E4', lyric: '好', beats: 1.0, volTip: 'Gentle Vol (~40%)' },
      { note: 'E4', name: 'E4', lyric: '一', beats: 1.0, volTip: 'Dip & Lift' },
      { note: 'G4', name: 'G4', lyric: '朵', beats: 1.0, volTip: 'Gentle Swell (~60%)' },
      { note: 'A4', name: 'A4', lyric: '美', beats: 1.0, volTip: 'Swell (~75%)' },
      { note: 'C5', name: 'C5', lyric: '麗', beats: 1.5, volTip: 'High Peak Swell (~90%)' },
      { note: 'C5', name: 'C5', lyric: '的', beats: 0.5, volTip: 'Dip & Lift' },
      { note: 'A4', name: 'A4', lyric: '茉', beats: 1.0, volTip: 'Soften (~65%)' },
      { note: 'G4', name: 'G4', lyric: '莉', beats: 2.0, volTip: 'Soften (~45%)' },
      { note: 'G4', name: 'G4', lyric: '花', beats: 2.0, volTip: 'Peaceful Fade Out' }
    ]
  }
};
