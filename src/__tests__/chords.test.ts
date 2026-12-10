import { describe, expect, it } from 'vitest';
import {
  BUILTIN_CHORD_LIBRARY,
  lookupBuiltInChord,
  makeChordId,
} from '../core/notation/chordLibrary';
import {
  formatChordName,
  formatPitchNote,
  formatTuningLabel,
  normalizeChordToAmerican,
} from '../core/notation/chordNotation';
import { scoreToAlphaTex } from '../core/notation/scoreConverter';
import { createBlankScore } from '../core/notation/scoreModel';

describe('Chord Notation (C D E <-> Do Re Mi)', () => {
  it('converts standard, accidental, quality, and slash chords accurately in both directions', () => {
    const cases: Array<[string, string]> = [
      ['C', 'Do'],
      ['Am', 'Lam'],
      ['Em', 'Mim'],
      ['Dm', 'Rem'],
      ['F#m7', 'Fa#m7'],
      ['Bbmaj7', 'Sibmaj7'],
      ['Gsus4', 'Solsus4'],
      ['Fadd9', 'Faadd9'],
      ['Faug', 'Faaug'],
      ['C/G', 'Do/Sol'],
      ['D/F#', 'Re/Fa#'],
      ['Am/E', 'Lam/Mi'],
      ['G/B', 'Sol/Si'],
    ];

    for (const [american, latin] of cases) {
      expect(formatChordName(american, 'latin')).toBe(latin);
      expect(formatChordName(latin, 'american')).toBe(american);
      expect(normalizeChordToAmerican(latin)).toBe(american);
      expect(normalizeChordToAmerican(american)).toBe(american);
      // Idempotence
      expect(formatChordName(latin, 'latin')).toBe(latin);
      expect(formatChordName(american, 'american')).toBe(american);
    }
  });

  it('formats pitch notes and guitar tuning labels into Latin notation', () => {
    expect(formatPitchNote('G#4', 'latin')).toBe('Sol#4');
    expect(formatPitchNote('Sol#4', 'american')).toBe('G#4');
    expect(formatTuningLabel('E A D G B E', 'latin')).toBe('Mi La Re Sol Si Mi');
    expect(formatTuningLabel('E A D G B E', 'american')).toBe('E A D G B E');
  });

  it('finds built-in chords by American, Latin, and enharmonic names', () => {
    expect(BUILTIN_CHORD_LIBRARY.length).toBeGreaterThan(100);
    const am = lookupBuiltInChord('Lam');
    expect(am?.name).toBe('Am');
    expect(am?.strings).toEqual([0, 1, 2, 2, 0, -1]);

    const dSharp = lookupBuiltInChord('Re#m');
    expect(dSharp?.name).toBe('D#m');
    expect(dSharp?.strings.length).toBe(6);
  });

  it('serializes deduplicated chord diagrams with showDiagram and active notation into alphaTex', () => {
    const doc = createBlankScore('Test');
    const am = lookupBuiltInChord('Am')!;
    const em = lookupBuiltInChord('Em')!;

    doc.tracks[0].chords = {
      Am: { ...am, id: makeChordId('Am'), showDiagram: true },
      Em: { ...em, id: makeChordId('Em'), showDiagram: false },
    };
    doc.tracks[0].bars[0].beats = [
      { duration: 4, isRest: false, notes: [{ string: 1, fret: 0, techniques: {} }], chord: 'Am' },
      { duration: 4, isRest: false, notes: [{ string: 1, fret: 0, techniques: {} }], chord: 'Am' },
      { duration: 4, isRest: false, notes: [{ string: 1, fret: 0, techniques: {} }], chord: 'Em' },
    ];

    const texLatin = scoreToAlphaTex(doc, 'latin');
    // Header diagram defined ONCE for Lam despite being used on 2 beats
    expect(texLatin.match(/\\chord \("Lam"/g)?.length).toBe(1);
    expect(texLatin).toContain('\\chord ("Lam" 0 1 2 2 0 x) {firstFret 1 showDiagram true}');
    expect(texLatin).toContain('\\chord ("Mim" 0 0 0 2 2 0) {firstFret 1 showDiagram false}');
    expect(texLatin).toContain('{ch "Lam"}');
    expect(texLatin).toContain('{ch "Mim"}');

    const texAmerican = scoreToAlphaTex(doc, 'american');
    expect(texAmerican).toContain('\\chord ("Am" 0 1 2 2 0 x) {firstFret 1 showDiagram true}');
    expect(texAmerican).toContain('{ch "Am"}');
  });
});

