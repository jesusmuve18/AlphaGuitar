import { DEMO_SCORE_ALPHATEX } from './demoScore';
import {
  createTrackFromPreset,
  type EditableScore,
} from './scoreModel';

export interface ScoreTemplateItem {
  id: string;
  name: string;
  description: string;
  tracksSummary: string[];
  create: () => EditableScore;
}

export interface ScoreExampleItem {
  id: string;
  title: string;
  artist: string;
  tempo: number;
  tracksSummary: string[];
  alphaTex: string;
}

export const SCORE_TEMPLATES: readonly ScoreTemplateItem[] = [
  {
    id: 'tpl-guitar-6-std',
    name: 'Guitarra 6 cuerdas (Standard)',
    description: '1 compás en blanco listo para escribir en afinación E A D G B E',
    tracksSummary: ['Lead Guitar (E A D G B E)'],
    create: () => ({
      title: 'Nueva Tablatura',
      subtitle: '',
      artist: '',
      tempo: 120,
      masterBars: [{ timeSigNumerator: 4, timeSigDenominator: 4 }],
      tracks: [
        createTrackFromPreset(
          'electric-overdrive',
          1,
          'Lead Guitar',
          'guitar-6-standard'
        ),
      ],
    }),
  },
  {
    id: 'tpl-guitar-6-drop-d',
    name: 'Guitarra 6 cuerdas (Drop D)',
    description: 'Plantilla Rock/Metal con afinación Drop D (D A D G B E)',
    tracksSummary: ['Rhythm Guitar (Drop D)'],
    create: () => ({
      title: 'Nuevo Riff Drop D',
      subtitle: '',
      artist: '',
      tempo: 132,
      masterBars: [{ timeSigNumerator: 4, timeSigDenominator: 4 }],
      tracks: [
        createTrackFromPreset(
          'electric-distortion',
          1,
          'Rhythm Guitar',
          'guitar-6-drop-d'
        ),
      ],
    }),
  },
  {
    id: 'tpl-guitar-7-metal',
    name: 'Guitarra 7 cuerdas (Standard B)',
    description: 'Afinación extendida B E A D G B E para metal moderno',
    tracksSummary: ['7-String Guitar (B E A D G B E)'],
    create: () => ({
      title: 'Nuevo Tema 7 Cuerdas',
      subtitle: '',
      artist: '',
      tempo: 140,
      masterBars: [{ timeSigNumerator: 4, timeSigDenominator: 4 }],
      tracks: [
        createTrackFromPreset(
          'guitar-7-metal',
          1,
          '7-String Guitar',
          'guitar-7-standard'
        ),
      ],
    }),
  },
  {
    id: 'tpl-guitar-8-prog',
    name: 'Guitarra 8 cuerdas (Standard F#)',
    description: 'Rango extendido F# B E A D G B E para progresivo/djent',
    tracksSummary: ['8-String Guitar (F# B E A D G B E)'],
    create: () => ({
      title: 'Nuevo Tema 8 Cuerdas',
      subtitle: '',
      artist: '',
      tempo: 125,
      masterBars: [{ timeSigNumerator: 4, timeSigDenominator: 4 }],
      tracks: [
        createTrackFromPreset(
          'guitar-8-prog',
          1,
          '8-String Guitar',
          'guitar-8-standard'
        ),
      ],
    }),
  },
  {
    id: 'tpl-acoustic-fingerstyle',
    name: 'Guitarra Acústica / Clásica',
    description: 'Guitarra de cuerdas de nailon en blanco para fingerstyle',
    tracksSummary: ['Nylon Guitar (E A D G B E)'],
    create: () => ({
      title: 'Estudio Acústico',
      subtitle: '',
      artist: '',
      tempo: 92,
      masterBars: [{ timeSigNumerator: 4, timeSigDenominator: 4 }],
      tracks: [
        createTrackFromPreset(
          'acoustic-nylon',
          1,
          'Nylon Guitar',
          'guitar-6-standard'
        ),
      ],
    }),
  },
  {
    id: 'tpl-rock-band',
    name: 'Banda de Rock Completa (4 pistas)',
    description: 'Lead Guitar, Rhythm Guitar, Electric Bass y Drum Kit GM',
    tracksSummary: ['Lead Guitar', 'Rhythm Guitar', 'Electric Bass', 'Drum Kit'],
    create: () => ({
      title: 'Nuevo Tema de Banda',
      subtitle: '',
      artist: '',
      tempo: 120,
      masterBars: [{ timeSigNumerator: 4, timeSigDenominator: 4 }],
      tracks: [
        createTrackFromPreset('electric-overdrive', 1, 'Lead Guitar', 'guitar-6-standard'),
        createTrackFromPreset('electric-distortion', 1, 'Rhythm Guitar', 'guitar-6-standard'),
        createTrackFromPreset('bass-pick', 1, 'Electric Bass', 'bass-4-standard'),
        createTrackFromPreset('drums-kit', 1, 'Drum Kit', 'drums-gm'),
      ],
    }),
  },
  {
    id: 'tpl-piano',
    name: 'Piano / Teclado',
    description: 'Partitura de piano acústico en blanco',
    tracksSummary: ['Acoustic Grand Piano'],
    create: () => ({
      title: 'Pieza de Piano',
      subtitle: '',
      artist: '',
      tempo: 100,
      masterBars: [{ timeSigNumerator: 4, timeSigDenominator: 4 }],
      tracks: [
        createTrackFromPreset('piano-grand', 1, 'Grand Piano', 'keyboard-standard'),
      ],
    }),
  },
];

export const SCORE_EXAMPLES: readonly ScoreExampleItem[] = [
  {
    id: 'ex-nylon-percussive',
    title: 'Rumba Percusiva (Nylon + Golpe)',
    artist: 'AlphaGuitar Estudio',
    tempo: 102,
    tracksSummary: ['Nylon Guitar (Golpe pulgar/dedo + Slap X)'],
    alphaTex: `
\\title "Rumba Percusiva"
\\subtitle "Guitarra Española con Golpe de Pulgar y Slap"
\\artist "AlphaGuitar Estudio"
\\tempo 102

\\track ("Nylon Guitar" "Nylon")
  \\staff {score tabs}
  \\instrument 24
  \\tuning (E4 B3 G3 D3 A2 E2)
  :8 (0.5 2.4 2.3 1.2 0.1){glpt} 0.1 x.1{ds} (2.4 2.3 1.2){glpf} :8 (0.5 2.4 2.3){glpt} 1.2 x.1{ds} (2.3 1.2 0.1) |
  :8 (3.6 2.5 0.4 0.3 0.2){glpt} 3.1 x.1{ds} (0.4 0.3 0.2){glpf} :8 (3.6 0.4 0.3){glpt} 0.2 x.1{ds} (0.3 0.2 3.1) |
  :8 (1.6 3.5 3.4 2.3 1.2){glpt} 1.1 x.1{ds} (3.4 2.3 1.2){glpf} :8 (1.6 3.4 2.3){glpt} 1.2 x.1{ds} (2.3 1.2 1.1) |
  :8 (0.6 2.5 2.4 1.3 0.2 0.1){glpt} 0.1 x.1{ds} (2.4 1.3 0.2){glpf} :4 (0.6 2.5 2.4 1.3 0.2 0.1){glpt} r
`,
  },
  {
    id: 'ex-midnight-riff',
    title: 'Midnight Riff (Demo)',
    artist: 'AlphaGuitar Studio',
    tempo: 116,
    tracksSummary: ['Lead Guitar', 'Rhythm Guitar', 'Electric Bass'],
    alphaTex: DEMO_SCORE_ALPHATEX,
  },
  {
    id: 'ex-acoustic-arpeggio',
    title: 'Nocturno en Mi menor',
    artist: 'AlphaGuitar Ejemplos',
    tempo: 84,
    tracksSummary: ['Nylon Guitar', 'Steel Guitar'],
    alphaTex: `
\\title "Nocturno en Mi menor"
\\subtitle "Arpegio Fingerstyle"
\\artist "AlphaGuitar Ejemplos"
\\tempo 84

\\track ("Nylon Guitar" "Nylon")
  \\staff {score tabs}
  \\instrument 24
  \\tuning (E4 B3 G3 D3 A2 E2)
  :8 0.6 2.4 0.3 0.2 0.1 0.2 0.3 2.4 |
  :8 3.5 2.4 0.3 1.2 0.1 1.2 0.3 2.4 |
  :8 0.5 2.4 2.3 1.2 0.1 1.2 2.3 2.4 |
  :8 2.5 1.4 2.3 0.2 2.1 0.2 2.3 1.4 |
  :2 (0.6 2.5 2.4 0.3 0.2 0.1) (0.6 2.5 2.4 0.3 0.2 0.1)

\\track ("Steel Guitar" "Steel")
  \\staff {score tabs}
  \\instrument 25
  \\tuning (E4 B3 G3 D3 A2 E2)
  :2 7.1{v} 5.1 |
  :2 3.1{v} 2.1 |
  :4 0.1 2.1 3.1{h} 5.1 |
  :2 2.1{v} 0.1 |
  :1 0.1{nh}
`,
  },
  {
    id: 'ex-blues-shuffle',
    title: 'Blues en La (12 compases)',
    artist: 'AlphaGuitar Ejemplos',
    tempo: 108,
    tracksSummary: ['Clean Guitar', 'Electric Bass'],
    alphaTex: `
\\title "Blues en La"
\\subtitle "Groove Shuffle"
\\artist "AlphaGuitar Ejemplos"
\\tempo 108

\\track ("Clean Guitar" "Gtr")
  \\staff {score tabs}
  \\instrument 27
  \\tuning (E4 B3 G3 D3 A2 E2)
  :8 (0.5 2.4) (0.5 2.4) (0.5 4.4) (0.5 4.4) (0.5 2.4) (0.5 2.4) (0.5 4.4) (0.5 2.4) |
  :8 (0.5 2.4) (0.5 2.4) (0.5 4.4) (0.5 4.4) (0.5 2.4) (0.5 2.4) (0.5 4.4) (0.5 2.4) |
  :8 (0.4 2.3) (0.4 2.3) (0.4 4.3) (0.4 4.3) (0.4 2.3) (0.4 2.3) (0.4 4.3) (0.4 2.3) |
  :8 (0.5 2.4) (0.5 2.4) (0.5 4.4) (0.5 4.4) :4 7.3{b (0 2)} 5.3{v}

\\track ("Electric Bass" "Bass")
  \\staff {tabs}
  \\instrument 33
  \\tuning (G2 D2 A1 E1)
  :4 0.3 4.3 2.2 4.2 |
  :4 0.3 4.3 2.2 4.2 |
  :4 0.2 4.2 2.1 4.1 |
  :4 0.3 4.3 2.2 0.3
`,
  },
];

