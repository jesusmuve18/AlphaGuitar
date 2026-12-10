import * as alphaTab from '@coderline/alphatab';
import { beforeEach, describe, expect, it } from 'vitest';
import { getBarFillInfo } from '../core/notation/barDuration';
import {
  scoreFromAlphaTab,
  scoreToAlphaTex,
} from '../core/notation/scoreConverter';
import { createBlankScore } from '../core/notation/scoreModel';
import { SCORE_EXAMPLES, SCORE_TEMPLATES } from '../core/notation/sampleLibrary';
import { useEditorStore } from '../store/useEditorStore';

function parseStrictAlphaTex(tex: string): alphaTab.model.Score {
  const imp = new alphaTab.importer.AlphaTexImporter();
  imp.initFromString(tex, new alphaTab.Settings());
  const score = imp.readScore();
  expect([...(imp.lexerDiagnostics ?? [])]).toEqual([]);
  expect([...(imp.parserDiagnostics ?? [])]).toEqual([]);
  expect([...(imp.semanticDiagnostics ?? [])]).toEqual([]);
  return score;
}

describe('AlphaGuitar — Bar Duration & Validation (Guitar Pro 8 parity)', () => {
  it('computes empty, incomplete, complete, and overflow bars accurately', () => {
    const mb44 = { timeSigNumerator: 4, timeSigDenominator: 4 };

    // Blank bar -> 0/4 empty (NOT red)
    const blank = createBlankScore();
    expect(getBarFillInfo(blank.tracks[0].bars[0], mb44)).toMatchObject({
      filled: 0,
      capacity: 4,
      status: 'empty',
      displayText: '0/4',
    });

    // Half note in 4/4 -> 2/4 incomplete
    expect(
      getBarFillInfo(
        { beats: [{ duration: 2, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] }] },
        mb44
      )
    ).toMatchObject({ filled: 2, status: 'incomplete', displayText: '2/4' });

    // Single eighth note in 4/4 -> 0.5/4 incomplete
    expect(
      getBarFillInfo(
        { beats: [{ duration: 8, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] }] },
        mb44
      )
    ).toMatchObject({ filled: 0.5, status: 'incomplete', displayText: '0.5/4' });

    // Dotted quarter + double-dotted quarter + triplets
    expect(
      getBarFillInfo(
        {
          beats: [
            { duration: 4, dotted: true, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] },
            { duration: 8, isRest: false, notes: [{ string: 1, fret: 7, techniques: {} }] },
            { duration: 2, isRest: false, notes: [{ string: 1, fret: 9, techniques: {} }] },
          ],
        },
        mb44
      )
    ).toMatchObject({ filled: 4, status: 'complete', displayText: '4/4' });

    // 3 eighth-note triplets = 1 quarter beat in 4/4
    expect(
      getBarFillInfo(
        {
          beats: [
            { duration: 8, triplet: true, isRest: false, notes: [{ string: 1, fret: 5, techniques: {} }] },
            { duration: 8, triplet: true, isRest: false, notes: [{ string: 1, fret: 7, techniques: {} }] },
            { duration: 8, triplet: true, isRest: false, notes: [{ string: 1, fret: 8, techniques: {} }] },
          ],
        },
        mb44
      )
    ).toMatchObject({ filled: 1, status: 'incomplete', displayText: '1/4' });

    // Overflow -> 5/4
    expect(
      getBarFillInfo(
        {
          beats: Array.from({ length: 5 }, () => ({
            duration: 4 as const,
            isRest: false,
            notes: [{ string: 1, fret: 0, techniques: {} }],
          })),
        },
        mb44
      )
    ).toMatchObject({ filled: 5, status: 'overflow', displayText: '5/4' });
  });
});

describe('AlphaGuitar — Editor Store GP8 Workflows', () => {
  beforeEach(() => {
    useEditorStore.getState().registerMutatedHandler(null);
    useEditorStore.getState().createNewScore('Test Song');
  });

  it('starts a new score with 1 completely blank bar (no quarter rests)', () => {
    const { document } = useEditorStore.getState();
    expect(document?.masterBars).toHaveLength(1);
    expect(document?.tracks[0].bars[0].beats).toHaveLength(1);
    expect(document?.tracks[0].bars[0].beats[0].isBlank).toBe(true);
  });

  it('keeps cursor in place after typing a note and stays inside incomplete bar on ArrowRight until full', () => {
    const store = useEditorStore.getState();
    store.inputFretDigit(5);
    expect(useEditorStore.getState().cursor).toMatchObject({
      trackIndex: 0,
      barIndex: 0,
      beatIndex: 0,
      stringNumber: 1,
      activeStaff: 'tab',
    });

    // Bar has 1/4 -> ArrowRight inserts beat 1 inside bar 0 (does NOT leave bar 0!)
    useEditorStore.getState().moveCursor('right');
    expect(useEditorStore.getState().cursor.barIndex).toBe(0);
    expect(useEditorStore.getState().cursor.beatIndex).toBe(1);

    // Fill remaining 3 quarter beats (beats 1, 2, 3) -> bar becomes 4/4 full!
    useEditorStore.getState().inputFretDigit(7);
    useEditorStore.getState().moveCursor('right');
    useEditorStore.getState().inputFretDigit(8);
    useEditorStore.getState().moveCursor('right');
    useEditorStore.getState().inputFretDigit(10);
    expect(useEditorStore.getState().cursor.barIndex).toBe(0);
    expect(useEditorStore.getState().cursor.beatIndex).toBe(3);

    // Now bar 0 is 4/4 full -> ArrowRight creates bar 1 and moves cursor to bar 1 beat 0!
    useEditorStore.getState().moveCursor('right');
    expect(useEditorStore.getState().cursor.barIndex).toBe(1);
    expect(useEditorStore.getState().cursor.beatIndex).toBe(0);
  });

  it('shifts note to adjacent string keeping exact MIDI pitch with Alt+Up / Alt+Down', () => {
    const store = useEditorStore.getState();
    // Put fret 2 on string 1 (high E = 64 -> pitch 66 = F#4)
    store.setExactNote(1, 2);
    // Alt+Down moves visually down to string 2 (B = 59 -> fret = 66 - 59 = 7)
    useEditorStore.getState().shiftNoteString('down');
    let state = useEditorStore.getState();
    expect(state.cursor.stringNumber).toBe(2);
    expect(state.document?.tracks[0].bars[0].beats[0].notes[0]).toMatchObject({
      string: 2,
      fret: 7,
    });

    // Alt+Up moves back up to string 1 (E = 64 -> fret = 66 - 64 = 2)
    useEditorStore.getState().shiftNoteString('up');
    state = useEditorStore.getState();
    expect(state.cursor.stringNumber).toBe(1);
    expect(state.document?.tracks[0].bars[0].beats[0].notes[0]).toMatchObject({
      string: 1,
      fret: 2,
    });
  });

  it('supports Ctrl+Ins (insert between bars), Ctrl+Shift+Ins, and Ctrl+Supr (delete bar)', () => {
    const store = useEditorStore.getState();
    store.setExactNote(1, 1);
    store.addBarAfterCursor(); // bar 1
    useEditorStore.getState().setExactNote(1, 3);

    // Move back to bar 0 and insert a bar BETWEEN bar 0 (fret 1) and bar 1 (fret 3)
    useEditorStore.getState().setCursor({ barIndex: 0, beatIndex: 0 });
    useEditorStore.getState().addBarAfterCursor();
    let doc = useEditorStore.getState().document!;
    expect(doc.masterBars).toHaveLength(3);
    expect(doc.tracks[0].bars[0].beats[0].notes[0].fret).toBe(1);
    expect(doc.tracks[0].bars[1].beats[0].isBlank).toBe(true);
    expect(doc.tracks[0].bars[2].beats[0].notes[0].fret).toBe(3);

    // Delete middle bar with Ctrl+Supr
    useEditorStore.getState().deleteCurrentBar();
    doc = useEditorStore.getState().document!;
    expect(doc.masterBars).toHaveLength(2);
    expect(doc.tracks[0].bars[0].beats[0].notes[0].fret).toBe(1);
    expect(doc.tracks[0].bars[1].beats[0].notes[0].fret).toBe(3);
  });

  it('supports multi-note selection delete, clipboard copy/paste, repeat beat (C), and Undo/Redo', () => {
    const store = useEditorStore.getState();
    store.setExactNote(1, 5);
    useEditorStore.getState().repeatPreviousBeat(); // C duplicates beat 0 -> beat 1 (fret 5)
    useEditorStore.getState().setExactNote(1, 7);
    useEditorStore.getState().repeatPreviousBeat(); // beat 2 (fret 7)

    // Select beats 0..1 with Shift+Left and copy
    useEditorStore.getState().setCursor({ barIndex: 0, beatIndex: 0 });
    useEditorStore.getState().extendSelection('right');
    useEditorStore.getState().copySelection();
    expect(useEditorStore.getState().clipboard).toHaveLength(2);

    // Delete selected beats 0..1 -> only beat 2 (fret 7) remains
    useEditorStore.getState().deleteAtCursor();
    expect(useEditorStore.getState().document?.tracks[0].bars[0].beats).toHaveLength(1);
    expect(useEditorStore.getState().document?.tracks[0].bars[0].beats[0].notes[0].fret).toBe(7);

    // Paste clipboard -> adds the 2 copied beats back
    useEditorStore.getState().pasteAtCursor();
    expect(useEditorStore.getState().document?.tracks[0].bars[0].beats).toHaveLength(3);

    // Undo restores pre-paste state
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().document?.tracks[0].bars[0].beats).toHaveLength(1);
  });
});

describe('AlphaGuitar — alphaTex v1.9 Serialization, Examples, Templates & Binary Exports', () => {
  it('parses all built-in examples and templates with 0 diagnostics', () => {
    for (const ex of SCORE_EXAMPLES) {
      const score = parseStrictAlphaTex(ex.alphaTex);
      expect(score.tracks.length).toBeGreaterThan(0);
      // Roundtrip through scoreFromAlphaTab -> scoreToAlphaTex -> AlphaTexImporter
      const editable = scoreFromAlphaTab(score);
      const reserialized = scoreToAlphaTex(editable);
      parseStrictAlphaTex(reserialized);
    }

    for (const tpl of SCORE_TEMPLATES) {
      const doc = tpl.create();
      const tex = scoreToAlphaTex(doc);
      parseStrictAlphaTex(tex);
    }
  });

  it('serializes ALL GP8 effects and exports valid SMF1 MIDI and GP7 binary files', () => {
    const store = useEditorStore.getState();
    store.registerMutatedHandler(null);
    store.createNewScore('Full GP8 Test');

    store.setCurrentBarKeySignature('G');
    store.toggleCurrentBarTripletFeel();
    store.toggleBarRepeat('start');
    store.setExactNote(1, 5);
    store.toggleTechniqueAtCursor('hammerPull');
    store.toggleTechniqueAtCursor('bend');
    store.toggleTechniqueAtCursor('palmMute');
    store.toggleTechniqueAtCursor('vibrato');
    store.setBeatDynamic('mf');
    store.setBeatChord('Em');
    store.setBeatLyrics('Hey');
    store.setBeatHairpin('crescendo');
    store.setBeatBrush('down');

    store.moveCursor('right');
    store.setExactNote(1, 7);
    store.setSlideTypeAtCursor('intoBelow');
    store.toggleTechniqueAtCursor('naturalHarmonic');
    store.toggleTechniqueAtCursor('staccato');
    store.toggleTechniqueAtCursor('trill');
    store.toggleDoubleDottedAtCursor();
    store.cycleBeatWhammy();

    store.moveCursor('right');
    store.setExactNote(1, 7);
    store.toggleTechniqueAtCursor('tied');
    store.toggleBeatGraceNote();

    store.toggleBarRepeat('end');
    store.toggleCurrentBarDoubleBar();

    const doc = useEditorStore.getState().document!;
    const tex = scoreToAlphaTex(doc);
    const parsedScore = parseStrictAlphaTex(tex);

    // Export SMF1 MIDI
    const midiFile = new alphaTab.midi.MidiFile();
    const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midiFile, true);
    const gen = new alphaTab.midi.MidiFileGenerator(parsedScore, new alphaTab.Settings(), handler);
    gen.generate();
    const midiBytes = midiFile.toBinary();
    expect(midiBytes.length).toBeGreaterThan(50);

    // Export GP7
    const gp7Bytes = new alphaTab.exporter.Gp7Exporter().export(parsedScore, new alphaTab.Settings());
    expect(gp7Bytes.length).toBeGreaterThan(100);
  });
});

