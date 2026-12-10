export type InstrumentCategory = 'guitar' | 'bass' | 'drums' | 'keyboard';

export interface TuningPreset {
  id: string;
  label: string;
  strings: number;
  /** High-to-low MIDI notes (alphaTab / alphaTex order: string 1 -> string N) */
  tunings: number[];
}

export interface InstrumentPreset {
  id: string;
  name: string;
  shortName: string;
  category: InstrumentCategory;
  alphaTexInstrument: string;
  gmProgram: number;
  isPercussion: boolean;
  defaultTuningId: string;
  showStandardNotation: boolean;
  showTablature: boolean;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function midiToAlphaTexPitch(midi: number): string {
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

export const TUNING_PRESETS: readonly TuningPreset[] = [
  // 6-string guitars (E4=64, B3=59, G3=55, D3=50, A2=45, E2=40)
  {
    id: 'guitar-6-standard',
    label: '6 cuerdas — Standard (E A D G B E)',
    strings: 6,
    tunings: [64, 59, 55, 50, 45, 40],
  },
  {
    id: 'guitar-6-drop-d',
    label: '6 cuerdas — Drop D (D A D G B E)',
    strings: 6,
    tunings: [64, 59, 55, 50, 45, 38],
  },
  {
    id: 'guitar-6-eb',
    label: '6 cuerdas — Eb Standard (Eb Ab Db Gb Bb Eb)',
    strings: 6,
    tunings: [63, 58, 54, 49, 44, 39],
  },
  {
    id: 'guitar-6-d-standard',
    label: '6 cuerdas — D Standard (D G C F A D)',
    strings: 6,
    tunings: [62, 57, 53, 48, 43, 38],
  },
  {
    id: 'guitar-6-drop-c',
    label: '6 cuerdas — Drop C (C G C F A D)',
    strings: 6,
    tunings: [62, 57, 53, 48, 43, 36],
  },
  {
    id: 'guitar-6-dadgad',
    label: '6 cuerdas — DADGAD (D A D G A D)',
    strings: 6,
    tunings: [62, 57, 55, 50, 45, 38],
  },
  {
    id: 'guitar-6-open-g',
    label: '6 cuerdas — Open G (D G D G B D)',
    strings: 6,
    tunings: [62, 59, 55, 50, 43, 38],
  },
  // 7-string guitars (B1=35, A1=33)
  {
    id: 'guitar-7-standard',
    label: '7 cuerdas — Standard B (B E A D G B E)',
    strings: 7,
    tunings: [64, 59, 55, 50, 45, 40, 35],
  },
  {
    id: 'guitar-7-drop-a',
    label: '7 cuerdas — Drop A (A E A D G B E)',
    strings: 7,
    tunings: [64, 59, 55, 50, 45, 40, 33],
  },
  // 8-string guitars (F#1=30, E1=28)
  {
    id: 'guitar-8-standard',
    label: '8 cuerdas — Standard F# (F# B E A D G B E)',
    strings: 8,
    tunings: [64, 59, 55, 50, 45, 40, 35, 30],
  },
  {
    id: 'guitar-8-drop-e',
    label: '8 cuerdas — Drop E (E B E A D G B E)',
    strings: 8,
    tunings: [64, 59, 55, 50, 45, 40, 35, 28],
  },
  // Bass 4 & 5 strings (G2=43, D2=38, A1=33, E1=28, B0=23)
  {
    id: 'bass-4-standard',
    label: 'Bajo 4 cuerdas — Standard (E A D G)',
    strings: 4,
    tunings: [43, 38, 33, 28],
  },
  {
    id: 'bass-4-drop-d',
    label: 'Bajo 4 cuerdas — Drop D (D A D G)',
    strings: 4,
    tunings: [43, 38, 33, 26],
  },
  {
    id: 'bass-5-standard',
    label: 'Bajo 5 cuerdas — Standard (B E A D G)',
    strings: 5,
    tunings: [43, 38, 33, 28, 23],
  },
  // Keyboard / Piano (mapped to 6-line staff reference if needed, score only)
  {
    id: 'keyboard-standard',
    label: 'Teclado / Piano (Partitura estándar)',
    strings: 6,
    tunings: [64, 59, 55, 50, 45, 40],
  },
  // Drums
  {
    id: 'drums-gm',
    label: 'Batería GM (Percusión)',
    strings: 6,
    tunings: [],
  },
];

export const INSTRUMENT_PRESETS: readonly InstrumentPreset[] = [
  {
    id: 'electric-overdrive',
    name: 'Electric Guitar (Overdrive)',
    shortName: 'Lead',
    category: 'guitar',
    alphaTexInstrument: 'electricguitaroverdriven',
    gmProgram: 29,
    isPercussion: false,
    defaultTuningId: 'guitar-6-standard',
    showStandardNotation: true,
    showTablature: true,
  },
  {
    id: 'electric-distortion',
    name: 'Electric Guitar (Distortion)',
    shortName: 'Dist',
    category: 'guitar',
    alphaTexInstrument: 'electricguitardistortion',
    gmProgram: 30,
    isPercussion: false,
    defaultTuningId: 'guitar-6-drop-d',
    showStandardNotation: true,
    showTablature: true,
  },
  {
    id: 'electric-clean',
    name: 'Electric Guitar (Clean)',
    shortName: 'Clean',
    category: 'guitar',
    alphaTexInstrument: 'electricguitarclean',
    gmProgram: 27,
    isPercussion: false,
    defaultTuningId: 'guitar-6-standard',
    showStandardNotation: true,
    showTablature: true,
  },
  {
    id: 'acoustic-steel',
    name: 'Acoustic Guitar (Steel)',
    shortName: 'Acst',
    category: 'guitar',
    alphaTexInstrument: 'acousticguitarsteel',
    gmProgram: 25,
    isPercussion: false,
    defaultTuningId: 'guitar-6-standard',
    showStandardNotation: true,
    showTablature: true,
  },
  {
    id: 'acoustic-nylon',
    name: 'Classical Guitar (Nylon)',
    shortName: 'Nylon',
    category: 'guitar',
    alphaTexInstrument: 'acousticguitarnylon',
    gmProgram: 24,
    isPercussion: false,
    defaultTuningId: 'guitar-6-standard',
    showStandardNotation: true,
    showTablature: true,
  },
  {
    id: 'guitar-7-metal',
    name: '7-String Guitar (Distortion)',
    shortName: '7-Str',
    category: 'guitar',
    alphaTexInstrument: 'electricguitardistortion',
    gmProgram: 30,
    isPercussion: false,
    defaultTuningId: 'guitar-7-standard',
    showStandardNotation: true,
    showTablature: true,
  },
  {
    id: 'guitar-8-prog',
    name: '8-String Guitar (Distortion)',
    shortName: '8-Str',
    category: 'guitar',
    alphaTexInstrument: 'electricguitardistortion',
    gmProgram: 30,
    isPercussion: false,
    defaultTuningId: 'guitar-8-standard',
    showStandardNotation: true,
    showTablature: true,
  },
  {
    id: 'bass-pick',
    name: 'Electric Bass (Pick)',
    shortName: 'Bass',
    category: 'bass',
    alphaTexInstrument: 'electricbasspick',
    gmProgram: 34,
    isPercussion: false,
    defaultTuningId: 'bass-4-standard',
    showStandardNotation: false,
    showTablature: true,
  },
  {
    id: 'bass-finger',
    name: 'Electric Bass (Finger)',
    shortName: 'Bass',
    category: 'bass',
    alphaTexInstrument: 'electricbassfinger',
    gmProgram: 33,
    isPercussion: false,
    defaultTuningId: 'bass-5-standard',
    showStandardNotation: false,
    showTablature: true,
  },
  {
    id: 'drums-kit',
    name: 'Drum Kit (GM)',
    shortName: 'Drums',
    category: 'drums',
    alphaTexInstrument: 'percussion',
    gmProgram: 0,
    isPercussion: true,
    defaultTuningId: 'drums-gm',
    showStandardNotation: true,
    showTablature: false,
  },
  {
    id: 'piano-grand',
    name: 'Acoustic Grand Piano',
    shortName: 'Piano',
    category: 'keyboard',
    alphaTexInstrument: 'acousticgrandpiano',
    gmProgram: 0,
    isPercussion: false,
    defaultTuningId: 'keyboard-standard',
    showStandardNotation: true,
    showTablature: true,
  },
  {
    id: 'electric-piano',
    name: 'Electric Piano',
    shortName: 'EP',
    category: 'keyboard',
    alphaTexInstrument: 'electricpiano1',
    gmProgram: 4,
    isPercussion: false,
    defaultTuningId: 'keyboard-standard',
    showStandardNotation: true,
    showTablature: true,
  },
];

export function getTuningPreset(id: string): TuningPreset {
  return (
    TUNING_PRESETS.find((t) => t.id === id) ?? TUNING_PRESETS[0]
  );
}

export function getInstrumentPreset(id: string): InstrumentPreset {
  return (
    INSTRUMENT_PRESETS.find((p) => p.id === id) ?? INSTRUMENT_PRESETS[0]
  );
}

