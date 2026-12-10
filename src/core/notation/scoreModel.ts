import type { ChordDefinition } from './chordLibrary';
import {
  getInstrumentPreset,
  getTuningPreset,
} from './presets';

export type NoteDuration = 1 | 2 | 4 | 8 | 16 | 32;
export type BendPreset = 'none' | 'half' | 'full' | 'release';
export type HarmonicPreset = 'none' | 'natural' | 'artificial' | 'pinch' | 'tap';
export type SlidePreset =
  | 'none'
  | 'legato'
  | 'shift'
  | 'intoBelow'
  | 'intoAbove'
  | 'outDown'
  | 'outUp';
export type DynamicLevel = 'ppp' | 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff' | 'fff';
export type PickStrokeDirection = 'none' | 'down' | 'up';
export type BrushDirection = 'none' | 'down' | 'up' | 'arpeggioDown' | 'arpeggioUp';
export type WhammyPreset = 'none' | 'dive' | 'dip';
export type HairpinType = 'none' | 'crescendo' | 'decrescendo';
export type TripletFeelMode = 'none' | 'triplet8th' | 'triplet16th';
export type FadePreset = 'none' | 'fadeIn' | 'fadeOut' | 'volumeSwell';
export type GracePreset = 'none' | 'beforeBeat' | 'onBeat';

export interface NoteTechniques {
  hammerPull?: boolean;
  bend?: BendPreset;
  slide?: boolean;
  slideType?: SlidePreset;
  palmMute?: boolean;
  harmonic?: HarmonicPreset;
  vibrato?: boolean;
  wideVibrato?: boolean;
  deadNote?: boolean;
  ghostNote?: boolean;
  letRing?: boolean;
  accent?: boolean;
  heavyAccent?: boolean;
  staccato?: boolean;
  tied?: boolean;
  trill?: boolean;
}

export interface EditableNote {
  /** 1 = top/highest string (e.g. high E), stringCount = bottom/lowest string (e.g. low E) */
  string: number;
  fret: number;
  techniques: NoteTechniques;
}

export interface EditableBeat {
  duration: NoteDuration;
  dotted?: boolean;
  doubleDotted?: boolean;
  triplet?: boolean;
  dynamic?: DynamicLevel;
  hairpin?: HairpinType;
  chord?: string;
  lyrics?: string;
  tap?: boolean;
  slap?: boolean;
  pop?: boolean;
  golpe?: 'thumb' | 'finger';
  deadSlapped?: boolean;
  fadeIn?: boolean;
  fade?: FadePreset;
  graceNote?: boolean;
  graceType?: GracePreset;
  sustainPedal?: boolean;
  tremoloPicking?: boolean;
  whammy?: WhammyPreset;
  brush?: BrushDirection;
  pickStroke?: PickStrokeDirection;
  isRest: boolean;
  /** True for untouched blank placeholder beats (rendered without rest glyphs) */
  isBlank?: boolean;
  notes: EditableNote[];
}

export interface EditableBar {
  beats: EditableBeat[];
}

export interface EditableMasterBar {
  timeSigNumerator: number;
  timeSigDenominator: number;
  keySignature?: string; // e.g. 'C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Am', 'Em', 'Dm'
  tripletFeel?: TripletFeelMode;
  doubleBar?: boolean;
  alternateEnding?: number; // 1, 2, etc.
  repeatStart?: boolean;
  repeatEnd?: boolean;
  sectionTitle?: string;
  /** Relative bar width multiplier used by GP8 Design Mode (default 1) */
  displayScale?: number;
}

export interface EditableTrack {
  id: string;
  name: string;
  shortName: string;
  gmProgram: number;
  isPercussion: boolean;
  capo?: number;
  /** High-to-low MIDI notes matching alphaTex string 1..N */
  tuning: number[];
  stringCount: number;
  showStandardNotation: boolean;
  showTablature: boolean;
  /** Automatic ring-through ("Dejar sonar automático") for arpeggios during playback */
  autoLetRing?: boolean;
  /** Deduplicated chord diagram definitions keyed by canonical American chord name */
  chords?: Record<string, ChordDefinition>;
  bars: EditableBar[];
}

export interface EditableScore {
  title: string;
  subtitle: string;
  artist: string;
  tempo: number;
  /** GP8 Design Mode: bars per system line (e.g. [2, 3, 2]) */
  systemsLayout?: number[];
  defaultSystemsLayout?: number;
  masterBars: EditableMasterBar[];
  tracks: EditableTrack[];
}

export const NOTE_DURATIONS: readonly NoteDuration[] = [1, 2, 4, 8, 16, 32];

export const KEY_SIGNATURES: readonly { value: string; label: string }[] = [
  { value: 'C', label: 'C / Am (0)' },
  { value: 'G', label: 'G / Em (1♯)' },
  { value: 'D', label: 'D / Bm (2♯)' },
  { value: 'A', label: 'A / F♯m (3♯)' },
  { value: 'E', label: 'E / C♯m (4♯)' },
  { value: 'B', label: 'B / G♯m (5♯)' },
  { value: 'F', label: 'F / Dm (1♭)' },
  { value: 'Bb', label: 'B♭ / Gm (2♭)' },
  { value: 'Eb', label: 'E♭ / Cm (3♭)' },
  { value: 'Ab', label: 'A♭ / Fm (4♭)' },
];

export function createEmptyBar(
  _timeSigNumerator = 4,
  beatDuration: NoteDuration = 4
): EditableBar {
  return {
    beats: [
      {
        duration: beatDuration,
        isRest: true,
        isBlank: true,
        notes: [],
      },
    ],
  };
}

export function createTrackFromPreset(
  presetId: string,
  barCount: number,
  customName?: string,
  customTuningId?: string
): EditableTrack {
  const preset = getInstrumentPreset(presetId);
  const tuningPreset = getTuningPreset(customTuningId ?? preset.defaultTuningId);
  const stringCount = preset.isPercussion ? 6 : Math.max(4, tuningPreset.strings);

  return {
    id: `track-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: customName?.trim() || preset.name,
    shortName: preset.shortName,
    gmProgram: preset.gmProgram,
    isPercussion: preset.isPercussion,
    tuning: preset.isPercussion ? [] : [...tuningPreset.tunings],
    stringCount,
    showStandardNotation: preset.showStandardNotation,
    showTablature: preset.showTablature,
    bars: Array.from({ length: Math.max(1, barCount) }, () =>
      createEmptyBar(4, 4)
    ),
  };
}

export function createBlankScore(title = 'Nueva Tablatura'): EditableScore {
  const barCount = 1;
  return {
    title,
    subtitle: '',
    artist: '',
    tempo: 120,
    masterBars: Array.from({ length: barCount }, () => ({
      timeSigNumerator: 4,
      timeSigDenominator: 4,
    })),
    tracks: [
      createTrackFromPreset(
        'electric-overdrive',
        barCount,
        'Lead Guitar',
        'guitar-6-standard'
      ),
    ],
  };
}

export function cloneEditableScore(score: EditableScore): EditableScore {
  return structuredClone(score);
}
