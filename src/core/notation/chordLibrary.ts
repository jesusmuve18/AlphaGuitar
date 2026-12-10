import { normalizeChordToAmerican } from './chordNotation';

export interface ChordDefinition {
  /** Stable identifier (deduplicated per track/staff so diagrams never repeat in the header) */
  id: string;
  /** Canonical American chord name (e.g. "Am", "F#m7", "D/F#") — formatted dynamically to C D E or Do Re Mi */
  name: string;
  /**
   * Fret numbers from HIGHEST string (index 0 = string 1, high E) to LOWEST string (index N-1 = string 6, low E).
   * Matches alphaTab's `Chord.strings` convention: `-1` = muted (x), `0` = open (o), `>= 1` = absolute fret number.
   */
  strings: number[];
  /** Starting fret of the 5-fret diagram window (1 for open/1st-position chords) */
  firstFret: number;
  /** Absolute fret numbers that carry a barre across fretted strings */
  barreFrets: number[];
  /** Whether to display this chord's diagram in the score header under the title */
  showDiagram: boolean;
  /** True when saved by the user in local IndexedDB custom library */
  isCustom?: boolean;
  /** Database record ID for custom chords */
  customDbId?: number;
}

export type ChordQualityKey =
  | 'major'
  | 'm'
  | '7'
  | 'maj7'
  | 'm7'
  | 'sus2'
  | 'sus4'
  | 'add9'
  | 'dim'
  | 'aug'
  | '5';

export interface BuiltInChordEntry extends ChordDefinition {
  root: string;
  quality: ChordQualityKey;
}

export const CHORD_ROOTS: readonly string[] = [
  'C',
  'C#',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
];

export const CHORD_QUALITIES: readonly {
  key: ChordQualityKey;
  suffix: string;
  label: string;
}[] = [
  { key: 'major', suffix: '', label: 'Mayor' },
  { key: 'm', suffix: 'm', label: 'Menor (m)' },
  { key: '7', suffix: '7', label: 'Séptima (7)' },
  { key: 'maj7', suffix: 'maj7', label: 'Maj7' },
  { key: 'm7', suffix: 'm7', label: 'Menor 7 (m7)' },
  { key: 'sus2', suffix: 'sus2', label: 'Sus2' },
  { key: 'sus4', suffix: 'sus4', label: 'Sus4' },
  { key: 'add9', suffix: 'add9', label: 'Add9' },
  { key: 'dim', suffix: 'dim', label: 'Disminuido' },
  { key: 'aug', suffix: 'aug', label: 'Aumentado' },
  { key: '5', suffix: '5', label: 'Power (5)' },
];

/**
 * Helper to create a chord definition from standard guitar tab order (LOW E -> HIGH E: string 6..1),
 * automatically converting to alphaTab's high-to-low order (`strings[0] = string 1`).
 */
function defLowToHigh(
  root: string,
  quality: ChordQualityKey,
  name: string,
  lowToHigh: [number, number, number, number, number, number],
  firstFret = 1,
  barreFrets: number[] = []
): BuiltInChordEntry {
  return {
    id: `lib-${name.toLowerCase().replace(/[^a-z0-9#]/g, '_')}`,
    name,
    root,
    quality,
    strings: [...lowToHigh].reverse(),
    firstFret,
    barreFrets,
    showDiagram: true,
  };
}

/**
 * Generates movable barre voicings (E-shape on 6th string or A-shape on 5th string)
 * when a root/quality doesn't have an idiomatic open-position override.
 */
function transposeShape(
  root: string,
  quality: ChordQualityKey,
  name: string,
  baseLowToHigh: [number, number, number, number, number, number],
  semitoneShift: number,
  hasBarre: boolean
): BuiltInChordEntry {
  const shifted = baseLowToHigh.map((f) =>
    f < 0 ? -1 : f + semitoneShift
  ) as [number, number, number, number, number, number];
  const fretted = shifted.filter((f) => f > 0);
  const minFret = fretted.length > 0 ? Math.min(...fretted) : 1;
  const maxFret = fretted.length > 0 ? Math.max(...fretted) : 1;
  const firstFret = maxFret <= 4 ? 1 : minFret;
  const barreFrets = hasBarre && minFret >= 1 ? [minFret] : [];
  return defLowToHigh(root, quality, name, shifted, firstFret, barreFrets);
}

/**
 * Idiomatic open-position guitar chord voicings (Low E -> High E).
 */
const OPEN_OVERRIDES: Record<string, BuiltInChordEntry> = {
  // C
  C: defLowToHigh('C', 'major', 'C', [-1, 3, 2, 0, 1, 0]),
  C7: defLowToHigh('C', '7', 'C7', [-1, 3, 2, 3, 1, 0]),
  Cmaj7: defLowToHigh('C', 'maj7', 'Cmaj7', [-1, 3, 2, 0, 0, 0]),
  Csus2: defLowToHigh('C', 'sus2', 'Csus2', [-1, 3, 0, 0, 1, 3]),
  Csus4: defLowToHigh('C', 'sus4', 'Csus4', [-1, 3, 3, 0, 1, 1], 1, [1]),
  Cadd9: defLowToHigh('C', 'add9', 'Cadd9', [-1, 3, 2, 0, 3, 0]),
  Caug: defLowToHigh('C', 'aug', 'Caug', [-1, 3, 2, 1, 1, 0]),
  C5: defLowToHigh('C', '5', 'C5', [-1, 3, 5, 5, -1, -1], 3),

  // D
  D: defLowToHigh('D', 'major', 'D', [-1, -1, 0, 2, 3, 2]),
  Dm: defLowToHigh('D', 'm', 'Dm', [-1, -1, 0, 2, 3, 1]),
  D7: defLowToHigh('D', '7', 'D7', [-1, -1, 0, 2, 1, 2]),
  Dmaj7: defLowToHigh('D', 'maj7', 'Dmaj7', [-1, -1, 0, 2, 2, 2], 1, [2]),
  Dm7: defLowToHigh('D', 'm7', 'Dm7', [-1, -1, 0, 2, 1, 1]),
  Dsus2: defLowToHigh('D', 'sus2', 'Dsus2', [-1, -1, 0, 2, 3, 0]),
  Dsus4: defLowToHigh('D', 'sus4', 'Dsus4', [-1, -1, 0, 2, 3, 3]),
  Dadd9: defLowToHigh('D', 'add9', 'Dadd9', [-1, -1, 0, 2, 3, 0]),
  Ddim: defLowToHigh('D', 'dim', 'Ddim', [-1, -1, 0, 1, 3, 1]),
  Daug: defLowToHigh('D', 'aug', 'Daug', [-1, -1, 0, 3, 3, 2]),
  D5: defLowToHigh('D', '5', 'D5', [-1, -1, 0, 2, 3, -1]),

  // E
  E: defLowToHigh('E', 'major', 'E', [0, 2, 2, 1, 0, 0]),
  Em: defLowToHigh('E', 'm', 'Em', [0, 2, 2, 0, 0, 0]),
  E7: defLowToHigh('E', '7', 'E7', [0, 2, 0, 1, 0, 0]),
  Emaj7: defLowToHigh('E', 'maj7', 'Emaj7', [0, 2, 1, 1, 0, 0]),
  Em7: defLowToHigh('E', 'm7', 'Em7', [0, 2, 0, 0, 0, 0]),
  Esus2: defLowToHigh('E', 'sus2', 'Esus2', [0, 2, 4, 4, 0, 0]),
  Esus4: defLowToHigh('E', 'sus4', 'Esus4', [0, 2, 2, 2, 0, 0]),
  Eadd9: defLowToHigh('E', 'add9', 'Eadd9', [0, 2, 4, 1, 0, 0]),
  Edim: defLowToHigh('E', 'dim', 'Edim', [0, 1, 2, 0, 2, 0]),
  Eaug: defLowToHigh('E', 'aug', 'Eaug', [0, 3, 2, 1, 1, 0]),
  E5: defLowToHigh('E', '5', 'E5', [0, 2, 2, -1, -1, -1]),

  // F
  F: defLowToHigh('F', 'major', 'F', [1, 3, 3, 2, 1, 1], 1, [1]),
  Fm: defLowToHigh('F', 'm', 'Fm', [1, 3, 3, 1, 1, 1], 1, [1]),
  F7: defLowToHigh('F', '7', 'F7', [1, 3, 1, 2, 1, 1], 1, [1]),
  Fmaj7: defLowToHigh('F', 'maj7', 'Fmaj7', [-1, -1, 3, 2, 1, 0]),
  Fm7: defLowToHigh('F', 'm7', 'Fm7', [1, 3, 1, 1, 1, 1], 1, [1]),
  Fadd9: defLowToHigh('F', 'add9', 'Fadd9', [-1, -1, 3, 2, 1, 3]),

  // G
  G: defLowToHigh('G', 'major', 'G', [3, 2, 0, 0, 0, 3]),
  G7: defLowToHigh('G', '7', 'G7', [3, 2, 0, 0, 0, 1]),
  Gmaj7: defLowToHigh('G', 'maj7', 'Gmaj7', [3, 2, 0, 0, 0, 2]),
  Gsus2: defLowToHigh('G', 'sus2', 'Gsus2', [3, 0, 0, 0, 3, 3]),
  Gsus4: defLowToHigh('G', 'sus4', 'Gsus4', [3, 3, 0, 0, 1, 3]),
  Gadd9: defLowToHigh('G', 'add9', 'Gadd9', [3, 2, 0, 2, 0, 3]),
  G5: defLowToHigh('G', '5', 'G5', [3, 5, 5, -1, -1, -1], 3),

  // A
  A: defLowToHigh('A', 'major', 'A', [-1, 0, 2, 2, 2, 0]),
  Am: defLowToHigh('A', 'm', 'Am', [-1, 0, 2, 2, 1, 0]),
  A7: defLowToHigh('A', '7', 'A7', [-1, 0, 2, 0, 2, 0]),
  Amaj7: defLowToHigh('A', 'maj7', 'Amaj7', [-1, 0, 2, 1, 2, 0]),
  Am7: defLowToHigh('A', 'm7', 'Am7', [-1, 0, 2, 0, 1, 0]),
  Asus2: defLowToHigh('A', 'sus2', 'Asus2', [-1, 0, 2, 2, 0, 0]),
  Asus4: defLowToHigh('A', 'sus4', 'Asus4', [-1, 0, 2, 2, 3, 0]),
  Aadd9: defLowToHigh('A', 'add9', 'Aadd9', [-1, 0, 2, 4, 2, 0]),
  Adim: defLowToHigh('A', 'dim', 'Adim', [-1, 0, 1, 2, 1, -1]),
  Aaug: defLowToHigh('A', 'aug', 'Aaug', [-1, 0, 3, 2, 2, 1]),
  A5: defLowToHigh('A', '5', 'A5', [-1, 0, 2, 2, -1, -1]),

  // B
  B7: defLowToHigh('B', '7', 'B7', [-1, 2, 1, 2, 0, 2]),
  Bm: defLowToHigh('B', 'm', 'Bm', [-1, 2, 4, 4, 3, 2], 2, [2]),
  Bm7: defLowToHigh('B', 'm7', 'Bm7', [-1, 2, 4, 2, 3, 2], 2, [2]),
};

// Semitone offset from E (low string) or A (5th string)
const E_ROOT_FRET: Record<string, number> = {
  E: 0,
  F: 1,
  'F#': 2,
  G: 3,
  Ab: 4,
  A: 5,
  Bb: 6,
  B: 7,
  C: 8,
  'C#': 9,
  D: 10,
  Eb: 11,
};

const A_ROOT_FRET: Record<string, number> = {
  A: 0,
  Bb: 1,
  B: 2,
  C: 3,
  'C#': 4,
  D: 5,
  Eb: 6,
  E: 7,
  F: 8,
  'F#': 9,
  G: 10,
  Ab: 11,
};

// Movable E-shape (6th string root) & A-shape (5th string root) templates at fret 0
const E_SHAPES: Record<ChordQualityKey, { shape: [number, number, number, number, number, number]; barre: boolean }> = {
  major: { shape: [0, 2, 2, 1, 0, 0], barre: true },
  m: { shape: [0, 2, 2, 0, 0, 0], barre: true },
  '7': { shape: [0, 2, 0, 1, 0, 0], barre: true },
  maj7: { shape: [0, 2, 1, 1, 0, 0], barre: true },
  m7: { shape: [0, 2, 0, 0, 0, 0], barre: true },
  sus2: { shape: [0, 2, 4, 4, 0, 0], barre: true },
  sus4: { shape: [0, 2, 2, 2, 0, 0], barre: true },
  add9: { shape: [0, 2, 4, 1, 0, 0], barre: true },
  dim: { shape: [0, 1, 2, 0, -1, -1], barre: false },
  aug: { shape: [0, 3, 2, 1, 1, -1], barre: false },
  '5': { shape: [0, 2, 2, -1, -1, -1], barre: false },
};

const A_SHAPES: Record<ChordQualityKey, { shape: [number, number, number, number, number, number]; barre: boolean }> = {
  major: { shape: [-1, 0, 2, 2, 2, 0], barre: true },
  m: { shape: [-1, 0, 2, 2, 1, 0], barre: true },
  '7': { shape: [-1, 0, 2, 0, 2, 0], barre: true },
  maj7: { shape: [-1, 0, 2, 1, 2, 0], barre: true },
  m7: { shape: [-1, 0, 2, 0, 1, 0], barre: true },
  sus2: { shape: [-1, 0, 2, 2, 0, 0], barre: true },
  sus4: { shape: [-1, 0, 2, 2, 3, 0], barre: true },
  add9: { shape: [-1, 0, 2, 4, 2, 0], barre: true },
  dim: { shape: [-1, 0, 1, 2, 1, -1], barre: false },
  aug: { shape: [-1, 0, 3, 2, 2, 1], barre: false },
  '5': { shape: [-1, 0, 2, 2, -1, -1], barre: false },
};

const POPULAR_SLASH_CHORDS: BuiltInChordEntry[] = [
  defLowToHigh('C', 'major', 'C/G', [3, 3, 2, 0, 1, 0]),
  defLowToHigh('D', 'major', 'D/F#', [2, 0, 0, 2, 3, 2]),
  defLowToHigh('G', 'major', 'G/B', [-1, 2, 0, 0, 0, 3]),
  defLowToHigh('A', 'm', 'Am/G', [3, 0, 2, 2, 1, 0]),
  defLowToHigh('A', 'm', 'Am/E', [0, 0, 2, 2, 1, 0]),
];

function buildLibrary(): BuiltInChordEntry[] {
  const list: BuiltInChordEntry[] = [];

  for (const root of CHORD_ROOTS) {
    for (const q of CHORD_QUALITIES) {
      const name = `${root}${q.suffix}`;
      if (OPEN_OVERRIDES[name]) {
        list.push(OPEN_OVERRIDES[name]);
        continue;
      }
      // Pick whichever barre position (E-shape vs A-shape) sits lower on the neck
      const eFret = E_ROOT_FRET[root] ?? 1;
      const aFret = A_ROOT_FRET[root] ?? 1;
      if (aFret >= 1 && aFret <= 6 && (eFret > 5 || aFret < eFret)) {
        const tpl = A_SHAPES[q.key];
        list.push(transposeShape(root, q.key, name, tpl.shape, aFret, tpl.barre));
      } else {
        const tpl = E_SHAPES[q.key];
        list.push(transposeShape(root, q.key, name, tpl.shape, eFret, tpl.barre));
      }
    }
  }

  return [...list, ...POPULAR_SLASH_CHORDS];
}

export const BUILTIN_CHORD_LIBRARY: readonly BuiltInChordEntry[] = buildLibrary();

const ENHARMONIC_ALIASES: Record<string, string> = {
  Db: 'C#',
  'D#': 'Eb',
  Gb: 'F#',
  'G#': 'Ab',
  'A#': 'Bb',
};

/**
 * Looks up a built-in chord definition by American OR Latin name (handling enharmonics like Db <-> C#).
 */
export function lookupBuiltInChord(rawName: string): BuiltInChordEntry | null {
  const canonical = normalizeChordToAmerican(rawName);
  if (!canonical) return null;

  const exact = BUILTIN_CHORD_LIBRARY.find(
    (c) => c.name.toLowerCase() === canonical.toLowerCase()
  );
  if (exact) return exact;

  // Try enharmonic root alias (e.g. Db -> C#, G#m -> Abm)
  const m = canonical.match(/^([A-G][#b])(.*)$/);
  if (m && ENHARMONIC_ALIASES[m[1]]) {
    const alt = `${ENHARMONIC_ALIASES[m[1]]}${m[2]}`;
    const aliasMatch = BUILTIN_CHORD_LIBRARY.find(
      (c) => c.name.toLowerCase() === alt.toLowerCase()
    );
    if (aliasMatch) return { ...aliasMatch, name: canonical };
  }

  return null;
}

/**
 * Generates a stable chord ID for deduplication inside a track/score.
 */
export function makeChordId(name: string): string {
  const canonical = normalizeChordToAmerican(name);
  const slug = canonical
    .toLowerCase()
    .replace(/#/g, 'sharp')
    .replace(/\//g, '_slash_')
    .replace(/[^a-z0-9_]/g, '');
  return `ch_${slug || 'custom'}`;
}

