import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { sanitizeDeadNotesInMidiFile } from '../core/audio/deadNoteMidiSanitizer';

function generateMidiFromAlphaTex(tex: string): {
  score: alphaTab.model.Score;
  tickCache: alphaTab.midi.MidiTickLookup;
  midiFile: alphaTab.midi.MidiFile;
} {
  const settings = new alphaTab.Settings();
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, settings);
  const score = importer.readScore();
  score.finish(settings);

  const midiFile = new alphaTab.midi.MidiFile();
  const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midiFile);
  const generator = new alphaTab.midi.MidiFileGenerator(score, settings, handler);
  // Matches AlphaTabApi.loadMidiForScore()
  generator.applyTranspositionPitches = false;
  generator.generate();

  return {
    score,
    tickCache: generator.tickLookup,
    midiFile,
  };
}

function getNoteEvents(
  midiFile: alphaTab.midi.MidiFile,
  type: alphaTab.midi.MidiEventType,
  channel?: number
): alphaTab.midi.NoteEvent[] {
  return midiFile.tracks
    .flatMap((t) => t.events)
    .filter(
      (e): e is alphaTab.midi.NoteEvent =>
        e.type === type &&
        (channel === undefined || (e as alphaTab.midi.NoteEvent).channel === channel)
    );
}

describe('Dead-note MIDI silencing and string choke', () => {
  it('strips pitched MIDI events for 4-string x dead notes with capo and chokes ringing strings', () => {
    const tex = `
      \\tempo 80
      \\track "Guitar"
      \\capo 4
      0.5{lr}.16 (0.1{lr} 1.2{lr} 2.3{lr}).16 (x.1 x.2 x.3 x.5).16 (0.1 1.2 2.3).16 |
    `;
    const { score, tickCache, midiFile } = generateMidiFromAlphaTex(tex);
    const deadBeatTick = 480; // Third 16th note (0, 240, 480)

    const noteOnsBefore = getNoteEvents(midiFile, alphaTab.midi.MidiEventType.NoteOn);
    const deadBeatNoteOnsBefore = noteOnsBefore.filter((e) => e.tick === deadBeatTick);
    expect(deadBeatNoteOnsBefore.length).toBe(4);

    const result = sanitizeDeadNotesInMidiFile(score, tickCache, midiFile);
    expect(result.removedDeadNotes).toBe(4);
    expect(result.chokedNotes).toBeGreaterThanOrEqual(3);

    const noteOnsAfter = getNoteEvents(midiFile, alphaTab.midi.MidiEventType.NoteOn);
    const noteOffsAfter = getNoteEvents(midiFile, alphaTab.midi.MidiEventType.NoteOff);

    // No pitched MIDI notes fire at the x dead-note beat, while normal beats stay intact
    expect(noteOnsAfter.filter((e) => e.tick === deadBeatTick)).toHaveLength(0);
    expect(noteOnsAfter).toHaveLength(noteOnsBefore.length - 4);
    expect(noteOffsAfter).toHaveLength(noteOnsAfter.length);

    // Ringing letRing NoteOffs started before tick 480 must stop cleanly before tick 480
    const priorNoteOffsSpanningDeadBeat = noteOffsAfter.filter((e) => e.tick >= deadBeatTick && e.tick < 720);
    // Beat 4 starts at 720 and ends after 720, while Beats 1 & 2 (ticks 0, 240) must all be clamped <= 479
    expect(
      priorNoteOffsSpanningDeadBeat.every((e) => e.tick <= deadBeatTick - 1)
    ).toBe(true);
  });

  it('sanitizes dead notes and chokes across repeated bars', () => {
    const tex = `
      \\tempo 100
      \\track "Guitar"
      \\ro 0.5{lr}.8 (0.1{lr} 1.2{lr}).8 (x.1 x.2 x.3).8 0.1.8 \\rc 2 |
    `;
    const { score, tickCache, midiFile } = generateMidiFromAlphaTex(tex);

    const noteOnsBefore = getNoteEvents(midiFile, alphaTab.midi.MidiEventType.NoteOn);
    // 2 repetitions * (1 + 2 + 3 + 1 = 7 notes) = 14 NoteOn events before sanitization
    expect(noteOnsBefore).toHaveLength(14);

    const result = sanitizeDeadNotesInMidiFile(score, tickCache, midiFile);
    // 3 dead notes * 2 repeat passes = 6 removed
    expect(result.removedDeadNotes).toBe(6);
    expect(result.chokedNotes).toBeGreaterThanOrEqual(4);

    const noteOnsAfter = getNoteEvents(midiFile, alphaTab.midi.MidiEventType.NoteOn);
    const noteOffsAfter = getNoteEvents(midiFile, alphaTab.midi.MidiEventType.NoteOff);
    expect(noteOnsAfter).toHaveLength(8);
    expect(noteOffsAfter).toHaveLength(8);
  });

  it('strips a single dead note without choking a ringing bass note', () => {
    const tex = `
      \\tempo 90
      \\track "Guitar"
      0.6{lr}.4 x.1.4 0.1.2 |
    `;
    const { score, tickCache, midiFile } = generateMidiFromAlphaTex(tex);
    const noteOnsBefore = getNoteEvents(midiFile, alphaTab.midi.MidiEventType.NoteOn);
    expect(noteOnsBefore).toHaveLength(3);

    const result = sanitizeDeadNotesInMidiFile(score, tickCache, midiFile);
    expect(result.removedDeadNotes).toBe(1);
    expect(result.chokedNotes).toBe(0);

    const noteOnsAfter = getNoteEvents(midiFile, alphaTab.midi.MidiEventType.NoteOn);
    const noteOffsAfter = getNoteEvents(midiFile, alphaTab.midi.MidiEventType.NoteOff);
    expect(noteOnsAfter).toHaveLength(2);
    // Bass string still rings past beat 2 (tick 960)
    expect(noteOffsAfter[0].tick).toBeGreaterThan(960);
  });

  it('chokes only the guitar MIDI channel and leaves other tracks untouched', () => {
    const tex = `
      \\tempo 90
      \\track "Guitar"
        0.5{lr}.4 (x.1 x.2 x.3).4 r.2 |
      \\track "Bass"
        \\tuning E2 A2 D3 G3
        0.4{lr}.1 |
    `;
    const { score, tickCache, midiFile } = generateMidiFromAlphaTex(tex);
    const guitarChannel = score.tracks[0].playbackInfo.primaryChannel;
    const bassChannel = score.tracks[1].playbackInfo.primaryChannel;
    expect(guitarChannel).not.toBe(bassChannel);

    const bassOffBefore = getNoteEvents(
      midiFile,
      alphaTab.midi.MidiEventType.NoteOff,
      bassChannel
    )[0]?.tick;

    const result = sanitizeDeadNotesInMidiFile(score, tickCache, midiFile);
    expect(result.removedDeadNotes).toBe(3);
    expect(result.chokedNotes).toBe(1);

    const guitarNoteOffAfter = getNoteEvents(
      midiFile,
      alphaTab.midi.MidiEventType.NoteOff,
      guitarChannel
    )[0]?.tick;
    const bassOffAfter = getNoteEvents(
      midiFile,
      alphaTab.midi.MidiEventType.NoteOff,
      bassChannel
    )[0]?.tick;

    expect(guitarNoteOffAfter).toBeLessThan(960);
    expect(bassOffAfter).toBe(bassOffBefore);
  });
});
