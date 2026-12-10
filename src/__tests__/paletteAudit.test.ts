import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import {
  scoreFromAlphaTab,
  scoreToAlphaTex,
} from '../core/notation/scoreConverter';
import {
  createBlankScore,
  KEY_SIGNATURES,
  type EditableBeat,
  type EditableScore,
} from '../core/notation/scoreModel';
import { useEditorStore } from '../store/useEditorStore';

function parseAlphaTexStrict(doc: EditableScore): {
  tex: string;
  score: alphaTab.model.Score;
  diagnostics: string[];
} {
  const tex = scoreToAlphaTex(doc, 'american');
  const settings = new alphaTab.Settings();
  const imp = new alphaTab.importer.AlphaTexImporter();
  imp.initFromString(tex, settings);
  const score = imp.readScore();
  score.finish(settings);

  const diagnostics = [
    ...(imp.lexerDiagnostics ?? []),
    ...(imp.parserDiagnostics ?? []),
    ...(imp.semanticDiagnostics ?? []),
  ].map((d) => `${d.code}: ${d.message}`);

  return { tex, score, diagnostics };
}

describe('Comprehensive EditorPalette, Bar Insertion & alphaTex Audit', () => {
  it('parses all durations, dots, double-dots, and triplets cleanly', () => {
    const doc = createBlankScore('Durations');
    doc.tracks[0].bars[0].beats = [
      { duration: 1, isRest: false, notes: [{ string: 1, fret: 0, techniques: {} }] },
      { duration: 2, dotted: true, isRest: false, notes: [{ string: 2, fret: 1, techniques: {} }] },
      { duration: 4, doubleDotted: true, isRest: false, notes: [{ string: 3, fret: 2, techniques: {} }] },
      { duration: 8, triplet: true, isRest: false, notes: [{ string: 4, fret: 2, techniques: {} }] },
      { duration: 16, isRest: false, notes: [{ string: 5, fret: 0, techniques: {} }] },
      { duration: 32, isRest: false, notes: [{ string: 6, fret: 3, techniques: {} }] },
    ];
    const { diagnostics, tex } = parseAlphaTexStrict(doc);
    expect(diagnostics, tex).toEqual([]);
  });

  it('parses every dynamic and hairpin cleanly', () => {
    for (const dyn of ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'] as const) {
      const doc = createBlankScore('Dyn');
      doc.tracks[0].bars[0].beats = [
        { duration: 4, dynamic: dyn, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] },
      ];
      const { diagnostics, tex } = parseAlphaTexStrict(doc);
      expect(diagnostics, `dyn=${dyn}\n${tex}`).toEqual([]);
    }
    for (const hp of ['crescendo', 'decrescendo'] as const) {
      const doc = createBlankScore('HP');
      doc.tracks[0].bars[0].beats = [
        { duration: 4, hairpin: hp, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] },
      ];
      const { diagnostics, tex } = parseAlphaTexStrict(doc);
      expect(diagnostics, `hp=${hp}\n${tex}`).toEqual([]);
    }
  });

  it('parses every single note technique cleanly', () => {
    const cases: Array<[string, Record<string, unknown>]> = [
      ['hammerPull', { hammerPull: true }],
      ['bend:half', { bend: 'half' }],
      ['bend:full', { bend: 'full' }],
      ['bend:release', { bend: 'release' }],
      ['slide:legato', { slide: true, slideType: 'legato' }],
      ['slide:shift', { slide: true, slideType: 'shift' }],
      ['slide:intoBelow', { slide: true, slideType: 'intoBelow' }],
      ['slide:intoAbove', { slide: true, slideType: 'intoAbove' }],
      ['slide:outDown', { slide: true, slideType: 'outDown' }],
      ['slide:outUp', { slide: true, slideType: 'outUp' }],
      ['palmMute', { palmMute: true }],
      ['harmonic:natural', { harmonic: 'natural' }],
      ['harmonic:artificial', { harmonic: 'artificial' }],
      ['harmonic:pinch', { harmonic: 'pinch' }],
      ['harmonic:tap', { harmonic: 'tap' }],
      ['vibrato', { vibrato: true }],
      ['wideVibrato', { wideVibrato: true }],
      ['deadNote', { deadNote: true }],
      ['ghostNote', { ghostNote: true }],
      ['letRing', { letRing: true }],
      ['accent', { accent: true }],
      ['heavyAccent', { heavyAccent: true }],
      ['staccato', { staccato: true }],
      ['tied', { tied: true }],
      ['trill', { trill: true }],
    ];

    for (const [label, tech] of cases) {
      const doc = createBlankScore(label);
      doc.tracks[0].bars[0].beats = [
        { duration: 4, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] },
        { duration: 4, isRest: false, notes: [{ string: 1, fret: 7, techniques: tech as never }] },
      ];
      const { diagnostics, tex } = parseAlphaTexStrict(doc);
      expect(diagnostics, `tech=${label}\n${tex}`).toEqual([]);
    }
  });

  it('parses every beat technique including fadeOut, volumeSwell, graceType, sustainPedal, and pickStroke (sd/su)', () => {
    const beatProps: Array<[string, Partial<EditableBeat>]> = [
      ['tap', { tap: true }],
      ['slap', { slap: true }],
      ['pop', { pop: true }],
      ['golpe:thumb', { golpe: 'thumb' }],
      ['golpe:finger', { golpe: 'finger' }],
      ['deadSlapped', { deadSlapped: true }],
      ['fade:fadeIn', { fade: 'fadeIn' }],
      ['fade:fadeOut', { fade: 'fadeOut' }],
      ['fade:volumeSwell', { fade: 'volumeSwell' }],
      ['grace:beforeBeat', { graceType: 'beforeBeat' }],
      ['grace:onBeat', { graceType: 'onBeat' }],
      ['sustainPedal', { sustainPedal: true }],
      ['tremoloPicking', { tremoloPicking: true }],
      ['whammy:dive', { whammy: 'dive' }],
      ['whammy:dip', { whammy: 'dip' }],
      ['brush:down', { brush: 'down' }],
      ['brush:up', { brush: 'up' }],
      ['brush:arpeggioDown', { brush: 'arpeggioDown' }],
      ['brush:arpeggioUp', { brush: 'arpeggioUp' }],
      ['pickStroke:down', { pickStroke: 'down' }],
      ['pickStroke:up', { pickStroke: 'up' }],
      ['lyrics', { lyrics: 'Hola' }],
    ];

    for (const [label, props] of beatProps) {
      const doc = createBlankScore(label);
      doc.tracks[0].bars[0].beats = [
        {
          duration: 4,
          isRest: false,
          ...props,
          notes: [{ string: 1, fret: 5, techniques: {} }],
        },
      ];
      const { diagnostics, tex, score } = parseAlphaTexStrict(doc);
      expect(diagnostics, `beat=${label}\n${tex}`).toEqual([]);

      if (label === 'pickStroke:down') {
        expect(tex).toContain('sd');
        expect(score.tracks[0].staves[0].bars[0].voices[0].beats[0].pickStroke).toBe(2);
      }
      if (label === 'pickStroke:up') {
        expect(tex).toContain('su');
        expect(score.tracks[0].staves[0].bars[0].voices[0].beats[0].pickStroke).toBe(1);
      }
    }
  });

  it('parses all key signatures, triplet feels, and masterBar markers cleanly', () => {
    for (const ks of KEY_SIGNATURES) {
      const doc = createBlankScore(ks.value);
      doc.masterBars[0].keySignature = ks.value;
      doc.tracks[0].bars[0].beats = [
        { duration: 4, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] },
      ];
      const { diagnostics, tex } = parseAlphaTexStrict(doc);
      expect(diagnostics, `ks=${ks.value}\n${tex}`).toEqual([]);
    }

    for (const tf of ['triplet8th', 'triplet16th'] as const) {
      const doc = createBlankScore(tf);
      doc.masterBars[0].tripletFeel = tf;
      doc.tracks[0].bars[0].beats = [
        { duration: 4, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] },
      ];
      const { diagnostics, tex } = parseAlphaTexStrict(doc);
      expect(diagnostics, `tf=${tf}\n${tex}`).toEqual([]);
    }

    const doc = createBlankScore('MasterBarAll');
    doc.masterBars = [
      {
        timeSigNumerator: 3,
        timeSigDenominator: 4,
        repeatStart: true,
        sectionTitle: 'Intro',
        alternateEnding: 1,
      },
      {
        timeSigNumerator: 6,
        timeSigDenominator: 8,
        repeatEnd: true,
        doubleBar: true,
        displayScale: 1.25,
      },
    ];
    doc.tracks[0].bars = [
      { beats: [{ duration: 4, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] }] },
      { beats: [{ duration: 8, isRest: false, notes: [{ string: 1, fret: 7, techniques: {} }] }] },
    ];
    const { diagnostics, tex } = parseAlphaTexStrict(doc);
    expect(diagnostics, `masterBarAll\n${tex}`).toEqual([]);
  });

  it('round-trips extended beat & masterBar attributes through scoreFromAlphaTab', () => {
    const doc = createBlankScore('RoundTrip');
    doc.masterBars[0].keySignature = 'G';
    doc.masterBars[0].tripletFeel = 'triplet8th';
    doc.masterBars[0].alternateEnding = 2;
    doc.tracks[0].bars[0].beats = [
      {
        duration: 4,
        dynamic: 'ff',
        hairpin: 'crescendo',
        brush: 'down',
        pickStroke: 'up',
        fade: 'volumeSwell',
        graceType: 'onBeat',
        whammy: 'dive',
        isRest: false,
        notes: [{ string: 1, fret: 5, techniques: {} }],
      },
    ];
    const { score } = parseAlphaTexStrict(doc);
    const extracted = scoreFromAlphaTab(score);
    expect(extracted.masterBars[0].keySignature).toBe('G');
    expect(extracted.masterBars[0].tripletFeel).toBe('triplet8th');
    expect(extracted.masterBars[0].alternateEnding).toBe(2);
    const beat = extracted.tracks[0].bars[0].beats[0];
    expect(beat.dynamic).toBe('ff');
    expect(beat.hairpin).toBe('crescendo');
    expect(beat.brush).toBe('down');
    expect(beat.pickStroke).toBe('up');
    expect(beat.fade).toBe('volumeSwell');
    expect(beat.graceType).toBe('onBeat');
    expect(beat.whammy).toBe('dive');
  });

  it('inserts and deletes bars cleanly without leaking flags or desyncing systemsLayout', () => {
    const store = useEditorStore.getState();
    store.registerMutatedHandler(null);
    store.createNewScore('BarInsertTest');
    store.inputFretDigit(5);
    store.toggleBarRepeat('start');
    store.toggleBarRepeat('end');
    store.toggleCurrentBarDoubleBar();
    store.setBarSectionTitle('Intro');

    // Give a custom systemsLayout [1] to simulate Design Mode active
    useEditorStore.setState((s) => ({
      document: s.document
        ? { ...s.document, systemsLayout: [1], defaultSystemsLayout: 2 }
        : null,
    }));

    // Insert empty bar after cursor (end of song)
    store.addBarAfterCursor();
    let doc = useEditorStore.getState().document!;
    expect(doc.masterBars).toHaveLength(2);
    expect(doc.masterBars[1].repeatStart).toBeUndefined();
    expect(doc.masterBars[1].repeatEnd).toBeUndefined();
    expect(doc.masterBars[1].doubleBar).toBeUndefined();
    expect(doc.masterBars[1].sectionTitle).toBeUndefined();
    expect(doc.systemsLayout?.reduce((a, b) => a + b, 0)).toBe(2);

    // Insert empty bar BEFORE bar 2 (middle)
    store.insertBarBeforeCursor();
    doc = useEditorStore.getState().document!;
    expect(doc.masterBars).toHaveLength(3);
    expect(doc.systemsLayout?.reduce((a, b) => a + b, 0)).toBe(3);

    // Move right from empty trailing bar appends a new empty bar (never gets stuck!)
    useEditorStore.getState().setCursor({ barIndex: 2, beatIndex: 0 });
    useEditorStore.getState().moveCursor('right');
    doc = useEditorStore.getState().document!;
    expect(doc.masterBars).toHaveLength(4);
    expect(useEditorStore.getState().cursor.barIndex).toBe(3);
    expect(doc.systemsLayout?.reduce((a, b) => a + b, 0)).toBe(4);

    // Pressing ArrowRight twice on a partially filled incomplete bar advances cleanly
    useEditorStore.getState().setCursor({ barIndex: 1, beatIndex: 0 });
    useEditorStore.getState().inputFretDigit(7); // partial 1/4 bar
    useEditorStore.getState().moveCursor('right'); // inserts blank beat at beatIndex 1
    expect(useEditorStore.getState().cursor.barIndex).toBe(1);
    expect(useEditorStore.getState().cursor.beatIndex).toBe(1);
    useEditorStore.getState().moveCursor('right'); // second right advances to bar 2!
    expect(useEditorStore.getState().cursor.barIndex).toBe(2);

    // Delete bar preserves systemsLayout invariant
    useEditorStore.getState().deleteCurrentBar();
    doc = useEditorStore.getState().document!;
    expect(doc.masterBars).toHaveLength(3);
    expect(doc.systemsLayout?.reduce((a, b) => a + b, 0)).toBe(3);
  });
});
