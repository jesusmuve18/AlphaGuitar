/**
 * Bidirectional chord, note, and tuning notation converter between:
 * - American / Anglo-Saxon notation: C, D, E, F, G, A, B
 * - Latin / Romance notation: Do, Re, Mi, Fa, Sol, La, Si
 *
 * Handles accidentals (#, b, ♯, ♭), qualities (m, maj7, sus4, add9, dim, aug, m7b5, 5...),
 * slash chords (C/G <-> Do/Sol, D/F# <-> Re/Fa#), note+octave labels (G#4 <-> Sol#4),
 * and tuning strings (E A D G B E <-> Mi La Re Sol Si Mi).
 */

export type ChordNotationSystem = 'american' | 'latin';

const AMERICAN_TO_LATIN: Record<string, string> = {
  C: 'Do',
  D: 'Re',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Si',
};

const LATIN_TO_AMERICAN: Record<string, string> = {
  do: 'C',
  re: 'D',
  mi: 'E',
  fa: 'F',
  sol: 'G',
  la: 'A',
  si: 'B',
};

const LATIN_ROOT_REGEX = /^(Sol|Do|Re|Mi|Fa|La|Si)([#b♯♭]?)(.*)$/i;
const AMERICAN_ROOT_REGEX = /^([A-G])([#b♯♭]?)(.*)$/;

function capitalizeLatin(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower === 'sol') return 'Sol';
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/**
 * Converts a single chord part (without slash bass) to American canonical form (e.g. "Lam7" -> "Am7").
 */
function partToAmerican(part: string): string {
  const trimmed = part.trim();
  if (!trimmed || /^N\.?C\.?$/i.test(trimmed)) return trimmed;

  // Check Latin first (note: "Do", "Re", "Mi", "Fa", "Sol", "La", "Si")
  // Guard against American "Dm" / "F" / "A" / "B" — Latin roots are 2-3 letters matching exact Sol/Do/Re/Mi/Fa/La/Si
  const latinMatch = trimmed.match(LATIN_ROOT_REGEX);
  if (latinMatch) {
    const [, root, acc, rest] = latinMatch;
    // Disambiguate: "Do" followed by nothing/m/7/maj/sus/dim/aug/add/5/9/etc. vs English words
    const mapped = LATIN_TO_AMERICAN[root.toLowerCase()];
    if (mapped) {
      // Avoid false match on "Fadd9" -> "Fa" + "dd9"!!
      if (root.toLowerCase() === 'fa' && /^dd\d/i.test(rest)) {
        return trimmed;
      }
      // Avoid false match on "Eaug" / "Faug" -> only "Fa" starts with F
      if (root.toLowerCase() === 'fa' && /^ug/i.test(rest)) {
        return trimmed;
      }
      return `${mapped}${acc}${rest}`;
    }
  }

  return trimmed;
}

/**
 * Converts a single chord part (without slash bass) from American to Latin (e.g. "Am7" -> "Lam7").
 */
function partToLatin(part: string): string {
  const canonical = partToAmerican(part);
  if (!canonical || /^N\.?C\.?$/i.test(canonical)) return canonical;

  const amMatch = canonical.match(AMERICAN_ROOT_REGEX);
  if (!amMatch) return canonical;
  const [, root, acc, rest] = amMatch;
  const latinRoot = AMERICAN_TO_LATIN[root];
  if (!latinRoot) return canonical;
  return `${latinRoot}${acc}${rest}`;
}

/**
 * Normalizes any chord name (American or Latin, with or without slash bass) to canonical American (`C D E`).
 * Examples:
 * - "Lam" -> "Am"
 * - "Sol/Si" -> "G/B"
 * - "Re/Fa#" -> "D/F#"
 * - "Fadd9" -> "Fadd9"
 */
export function normalizeChordToAmerican(chordName: string): string {
  const trimmed = chordName.trim();
  if (!trimmed) return '';
  if (/^N\.?C\.?$/i.test(trimmed)) return trimmed;

  const slashIdx = trimmed.indexOf('/');
  if (slashIdx > 0) {
    const main = partToAmerican(trimmed.slice(0, slashIdx));
    const bass = partToAmerican(trimmed.slice(slashIdx + 1));
    return `${main}/${bass}`;
  }
  return partToAmerican(trimmed);
}

/**
 * Formats any chord name (whether originally stored in American or Latin) into the requested notation system.
 * Examples:
 * - formatChordName("Am", "latin") -> "Lam"
 * - formatChordName("F#m7", "latin") -> "Fa#m7"
 * - formatChordName("D/F#", "latin") -> "Re/Fa#"
 * - formatChordName("Lam", "american") -> "Am"
 * - formatChordName("Fadd9", "latin") -> "Faadd9" -> cleanly "Fa add9"? Keep "Faadd9" or "Fa(add9)"?
 *   Standard Spanish guitar notation keeps concise "Faadd9" / "Fadd9" — wait: "Fa" + "add9" is unambiguous and round-trips cleanly!
 */
export function formatChordName(
  chordName: string,
  notation: ChordNotationSystem
): string {
  const trimmed = chordName.trim();
  if (!trimmed) return '';
  if (/^N\.?C\.?$/i.test(trimmed)) return trimmed;

  const american = normalizeChordToAmerican(trimmed);
  if (notation === 'american') return american;

  const slashIdx = american.indexOf('/');
  if (slashIdx > 0) {
    const main = partToLatin(american.slice(0, slashIdx));
    const bass = partToLatin(american.slice(slashIdx + 1));
    return `${main}/${bass}`;
  }
  return partToLatin(american);
}

/**
 * Formats a single pitch note label (e.g. "G#4", "Eb", "C") into the requested notation system.
 */
export function formatPitchNote(
  noteLabel: string,
  notation: ChordNotationSystem
): string {
  const trimmed = noteLabel.trim();
  if (!trimmed) return '';
  if (notation === 'american') {
    const m = trimmed.match(/^(Sol|Do|Re|Mi|Fa|La|Si)([#b♯♭]?)(\d*)$/i);
    if (!m) return trimmed;
    return `${LATIN_TO_AMERICAN[m[1].toLowerCase()] ?? m[1]}${m[2]}${m[3]}`;
  }
  const m = trimmed.match(/^([A-G])([#b♯♭]?)(\d*)$/);
  if (!m) return trimmed;
  return `${AMERICAN_TO_LATIN[m[1]] ?? m[1]}${m[2]}${m[3]}`;
}

/**
 * Formats a space-separated tuning label (e.g. "E A D G B E" -> "Mi La Re Sol Si Mi").
 */
export function formatTuningLabel(
  tuningLabel: string,
  notation: ChordNotationSystem
): string {
  if (notation === 'american') return tuningLabel;
  return tuningLabel
    .split(/\s+/)
    .map((tok) => formatPitchNote(tok, 'latin'))
    .join(' ');
}

/**
 * Formats a Latin root cleanly for UI chips / selectors.
 */
export function formatRootLabel(
  americanRoot: string,
  notation: ChordNotationSystem
): string {
  if (notation === 'american') return americanRoot;
  const m = americanRoot.match(/^([A-G])([#b♯♭]?)$/);
  if (!m) return americanRoot;
  return `${capitalizeLatin(AMERICAN_TO_LATIN[m[1]] ?? m[1])}${m[2]}`;
}

