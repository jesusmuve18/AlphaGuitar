import * as alphaTab from '@coderline/alphatab';
import {
  makeChordId,
  type ChordDefinition,
} from './chordLibrary';
import {
  formatChordName,
  normalizeChordToAmerican,
  type ChordNotationSystem,
} from './chordNotation';
import { midiToAlphaTexPitch } from './presets';
import type {
  BendPreset,
  BrushDirection,
  DynamicLevel,
  EditableBar,
  EditableBeat,
  EditableNote,
  EditableScore,
  EditableTrack,
  FadePreset,
  GracePreset,
  HairpinType,
  HarmonicPreset,
  NoteDuration,
  NoteTechniques,
  PickStrokeDirection,
  SlidePreset,
  TripletFeelMode,
  WhammyPreset,
} from './scoreModel';

const VALID_DURATIONS = new Set<number>([1, 2, 4, 8, 16, 32]);
const VALID_ALPHA_TEX_KEY_SIGNATURES = new Set<string>([
  'Ab',
  'Eb',
  'Bb',
  'F',
  'C',
  'G',
  'D',
  'A',
  'E',
  'B',
]);
const KEY_SIG_INT_TO_STR: Record<number, string> = {
  [-4]: 'Ab',
  [-3]: 'Eb',
  [-2]: 'Bb',
  [-1]: 'F',
  [0]: 'C',
  [1]: 'G',
  [2]: 'D',
  [3]: 'A',
  [4]: 'E',
  [5]: 'B',
};
const DYNAMIC_INT_TO_LEVEL: Record<number, DynamicLevel> = {
  0: 'ppp',
  1: 'pp',
  2: 'p',
  3: 'mp',
  4: 'mf',
  5: 'f',
  6: 'ff',
  7: 'fff',
};

function decodeAlternateEnding(mask: number): number | undefined {
  if (!mask || mask <= 0) return undefined;
  for (let n = 1; n <= 8; n++) {
    if ((mask & (1 << (n - 1))) !== 0) return n;
  }
  return undefined;
}

function decodeTripletFeel(tf: number): TripletFeelMode | undefined {
  if (tf === 1 || tf === 3 || tf === 5) return 'triplet16th';
  if (tf === 2 || tf === 4 || tf === 6) return 'triplet8th';
  return undefined;
}

function normalizeDuration(val: number): NoteDuration {
  if (VALID_DURATIONS.has(val)) return val as NoteDuration;
  if (val <= 1) return 1;
  if (val <= 2) return 2;
  if (val <= 4) return 4;
  if (val <= 8) return 8;
  if (val <= 16) return 16;
  return 32;
}

function escapeTexString(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function detectBendPreset(note: alphaTab.model.Note): BendPreset {
  if (!note.hasBend || !note.bendPoints || note.bendPoints.length < 2) {
    return 'none';
  }
  const values = note.bendPoints.map((p) => p.value);
  const maxVal = Math.max(...values);
  const lastVal = values[values.length - 1];
  if (maxVal >= 4 && lastVal < maxVal) return 'release';
  if (maxVal >= 4) return 'full';
  if (maxVal >= 1) return 'half';
  return 'none';
}

function detectHarmonicPreset(note: alphaTab.model.Note): HarmonicPreset {
  if (!note.isHarmonic) return 'none';
  // 1 = Natural, 2 = Artificial, 3 = Pinch, 4 = Tap
  if (note.harmonicType === 1) return 'natural';
  if (note.harmonicType === 3) return 'pinch';
  if (note.harmonicType === 4) return 'tap';
  return 'artificial';
}

function detectSlidePreset(note: alphaTab.model.Note): SlidePreset {
  // SlideOutType: 1=Shift, 2=Legato, 3=OutDown, 4=OutUp
  if (note.slideOutType === 2) return 'legato';
  if (note.slideOutType === 1) return 'shift';
  if (note.slideOutType === 3) return 'outDown';
  if (note.slideOutType === 4) return 'outUp';
  // SlideInType: 1=IntoFromBelow, 2=IntoFromAbove
  if (note.slideInType === 1) return 'intoBelow';
  if (note.slideInType === 2) return 'intoAbove';
  return 'none';
}

/**
 * Extracts our editable multi-track document model from any loaded alphaTab Score
 * (.gp, .gp3-.gp7, .gpx, MusicXML, or alphaTex).
 */
export function scoreFromAlphaTab(score: alphaTab.model.Score): EditableScore {
  const masterBars = score.masterBars.map((mb) => {
    const rawScale = mb.displayScale;
    const displayScale =
      typeof rawScale === 'number' &&
      Number.isFinite(rawScale) &&
      rawScale > 0 &&
      Math.abs(rawScale - 1) > 0.005
        ? rawScale
        : undefined;
    return {
      timeSigNumerator: mb.timeSignatureNumerator || 4,
      timeSigDenominator: mb.timeSignatureDenominator || 4,
      keySignature: KEY_SIG_INT_TO_STR[Number(mb.keySignature)] || undefined,
      tripletFeel: decodeTripletFeel(Number(mb.tripletFeel)),
      doubleBar: mb.isDoubleBar || undefined,
      alternateEnding: decodeAlternateEnding(mb.alternateEndings),
      repeatStart: mb.isRepeatStart || undefined,
      repeatEnd: mb.repeatCount > 1 || undefined,
      sectionTitle: mb.section?.text || undefined,
      displayScale,
    };
  });

  const tracks: EditableTrack[] = score.tracks.map((track, idx) => {
    const staff = track.staves[0];
    const isPercussion =
      Boolean(staff?.isPercussion) || track.playbackInfo.primaryChannel === 9;
    const rawTuning = staff?.stringTuning?.tunings ?? [];
    const tuning = isPercussion
      ? []
      : rawTuning.length > 0
        ? [...rawTuning]
        : [64, 59, 55, 50, 45, 40];
    const stringCount = isPercussion ? 6 : tuning.length;

    // Extract deduplicated chord definitions (diagrams) from the alphaTab staff
    const trackChords: Record<string, ChordDefinition> = {};
    if (staff?.chords) {
      for (const [, ch] of staff.chords) {
        if (!ch?.name) continue;
        const canonicalName = normalizeChordToAmerican(ch.name);
        if (!canonicalName || trackChords[canonicalName]) continue;
        const rawStrings = Array.isArray(ch.strings) ? [...ch.strings] : [];
        trackChords[canonicalName] = {
          id: makeChordId(canonicalName),
          name: canonicalName,
          strings:
            rawStrings.length > 0
              ? rawStrings
              : Array.from({ length: stringCount }, () => -1),
          firstFret: Math.max(1, ch.firstFret || 1),
          barreFrets: Array.isArray(ch.barreFrets) ? [...ch.barreFrets] : [],
          showDiagram: ch.showDiagram !== false && rawStrings.some((f) => f >= 0),
        };
      }
    }

    let prevExtractedDynamic: DynamicLevel | undefined = undefined;
    const hideDyn = Boolean(score.stylesheet?.hideDynamics);

    const bars: EditableBar[] = (staff?.bars ?? []).map((bar) => {
      const voice = bar.voices[0];
      const beats: EditableBeat[] = (voice?.beats ?? []).map((beat) => {
        const duration = normalizeDuration(Number(beat.duration));
        const dotted = beat.dots === 1;
        const doubleDotted = beat.dots >= 2;

        const golpe: 'thumb' | 'finger' | undefined =
          beat.golpe === 1 ? 'thumb' : beat.golpe === 2 ? 'finger' : undefined;
        const deadSlapped = beat.deadSlapped || undefined;

        const beatChordCanonical = beat.chord?.name
          ? normalizeChordToAmerican(beat.chord.name)
          : undefined;

        const rawDyn = DYNAMIC_INT_TO_LEVEL[Number(beat.dynamics)];
        let dynamic: DynamicLevel | undefined = undefined;
        if (!hideDyn && rawDyn && rawDyn !== prevExtractedDynamic) {
          dynamic = rawDyn;
          prevExtractedDynamic = rawDyn;
        }

        const hairpin: HairpinType | undefined =
          beat.crescendo === 1
            ? 'crescendo'
            : beat.crescendo === 2
              ? 'decrescendo'
              : undefined;

        const brush: BrushDirection | undefined =
          beat.brushType === 1
            ? 'up'
            : beat.brushType === 2
              ? 'down'
              : beat.brushType === 3
                ? 'arpeggioUp'
                : beat.brushType === 4
                  ? 'arpeggioDown'
                  : undefined;

        const pickStroke: PickStrokeDirection | undefined =
          beat.pickStroke === 1 ? 'up' : beat.pickStroke === 2 ? 'down' : undefined;

        const fade: FadePreset | undefined =
          beat.fade === 1
            ? 'fadeIn'
            : beat.fade === 2
              ? 'fadeOut'
              : beat.fade === 3
                ? 'volumeSwell'
                : undefined;

        const graceType: GracePreset | undefined =
          beat.graceType === 1
            ? 'onBeat'
            : beat.graceType === 2
              ? 'beforeBeat'
              : undefined;

        const whammy: WhammyPreset | undefined = beat.hasWhammyBar
          ? 'dive'
          : undefined;

        if (beat.isEmpty || (beat.isRest && !deadSlapped) || (beat.notes.length === 0 && !deadSlapped)) {
          return {
            duration,
            dotted,
            doubleDotted,
            dynamic,
            hairpin,
            chord: beatChordCanonical,
            golpe,
            deadSlapped,
            isRest: !deadSlapped,
            isBlank: Boolean(beat.isEmpty) && !golpe && !deadSlapped && !beatChordCanonical,
            notes: [],
          };
        }

        const notes: EditableNote[] = [];
        for (const note of beat.notes) {
          // alphaTab Note.string is 1-based from LOWEST string to HIGHEST string;
          // invert to standard tab convention: 1 = top/highest string .. stringCount = lowest string.
          const tabString = isPercussion
            ? Math.max(1, Math.min(6, note.string || 1))
            : Math.max(1, Math.min(stringCount, stringCount - note.string + 1));

          const techniques: NoteTechniques = {};
          if (note.isHammerPullOrigin) techniques.hammerPull = true;
          const bend = detectBendPreset(note);
          if (bend !== 'none') techniques.bend = bend;
          const slideType = detectSlidePreset(note);
          if (slideType !== 'none') {
            techniques.slide = true;
            techniques.slideType = slideType;
          }
          if (note.isPalmMute) techniques.palmMute = true;
          const harmonic = detectHarmonicPreset(note);
          if (harmonic !== 'none') techniques.harmonic = harmonic;
          if (note.vibrato === 2 || beat.vibrato === 2) techniques.wideVibrato = true;
          else if (note.vibrato !== 0 || beat.vibrato !== 0) techniques.vibrato = true;
          if (note.isDead) techniques.deadNote = true;
          if (note.isGhost) techniques.ghostNote = true;
          if (note.isLetRing) techniques.letRing = true;
          if (note.accentuated === 2) techniques.heavyAccent = true;
          else if (note.accentuated === 1) techniques.accent = true;
          if (note.isStaccato) techniques.staccato = true;
          if (note.isTieDestination) techniques.tied = true;
          if (note.isTrill) techniques.trill = true;

          notes.push({
            string: tabString,
            fret: Math.max(0, Math.min(24, note.fret)),
            techniques,
          });
        }

        const uniqueByString = new Map<number, EditableNote>();
        for (const n of notes) {
          uniqueByString.set(n.string, n);
        }

        return {
          duration,
          dotted,
          doubleDotted,
          triplet: beat.tupletNumerator === 3 && beat.tupletDenominator === 2 ? true : undefined,
          dynamic,
          hairpin,
          chord: beatChordCanonical,
          lyrics: beat.text || undefined,
          tap: beat.tap || undefined,
          slap: beat.slap || undefined,
          pop: beat.pop || undefined,
          golpe,
          deadSlapped,
          fadeIn: fade === 'fadeIn' || undefined,
          fade,
          graceNote: Boolean(graceType) || undefined,
          graceType,
          tremoloPicking: beat.isTremolo || undefined,
          whammy,
          brush,
          pickStroke,
          isRest: uniqueByString.size === 0 && !deadSlapped,
          notes: [...uniqueByString.values()].sort((a, b) => a.string - b.string),
        };
      });

      if (beats.length === 0) {
        return {
          beats: [{ duration: 4, isRest: true, isBlank: true, notes: [] }],
        };
      }
      return { beats };
    });

    return {
      id: `track-${idx}-${Date.now()}`,
      name: track.name || `Track ${idx + 1}`,
      shortName: track.shortName || `T${idx + 1}`,
      gmProgram: track.playbackInfo.program,
      isPercussion,
      capo: staff?.capo || 0,
      tuning,
      stringCount,
      showStandardNotation: staff ? staff.showStandardNotation : true,
      showTablature: staff ? staff.showTablature : !isPercussion,
      chords: Object.keys(trackChords).length > 0 ? trackChords : undefined,
      bars,
    };
  });

  const trackSystemsLayout =
    score.tracks[0]?.systemsLayout && score.tracks[0].systemsLayout.length > 0
      ? [...score.tracks[0].systemsLayout]
      : undefined;
  const systemsLayout =
    score.systemsLayout && score.systemsLayout.length > 0
      ? [...score.systemsLayout]
      : trackSystemsLayout;

  return {
    title: score.title || 'Untitled Score',
    subtitle: score.subTitle || '',
    artist: score.artist || '',
    tempo: score.tempo || 120,
    systemsLayout,
    defaultSystemsLayout: score.defaultSystemsLayout || undefined,
    masterBars:
      masterBars.length > 0
        ? masterBars
        : [{ timeSigNumerator: 4, timeSigDenominator: 4 }],
    tracks,
  };
}

const DRUM_STRING_ARTICULATIONS: readonly string[] = [
  'Crash high (hit)',     // row 1
  'Hi-Hat (closed)',      // row 2
  'Ride (middle)',        // row 3
  'Snare (hit)',          // row 4
  'Low Floor Tom (hit)',  // row 5
  'Kick (hit)',           // row 6
];

function serializeNote(note: EditableNote, isPercussion: boolean): string {
  if (isPercussion) {
    const idx = Math.max(
      0,
      Math.min(DRUM_STRING_ARTICULATIONS.length - 1, note.string - 1)
    );
    return `"${DRUM_STRING_ARTICULATIONS[idx]}"`;
  }

  const base = note.techniques.tied
    ? `-.${note.string}`
    : note.techniques.deadNote
      ? `x.${note.string}`
      : `${note.fret}.${note.string}`;

  const props: string[] = [];
  const t = note.techniques;

  if (t.hammerPull) props.push('h');
  if (t.bend === 'half') props.push('b (0 2)');
  else if (t.bend === 'full') props.push('b (0 4)');
  else if (t.bend === 'release') props.push('b (0 4 4 0)');

  const slideType = t.slideType ?? (t.slide ? 'legato' : 'none');
  if (slideType === 'legato') props.push('sl');
  else if (slideType === 'shift') props.push('ss');
  else if (slideType === 'intoBelow') props.push('sib');
  else if (slideType === 'intoAbove') props.push('sia');
  else if (slideType === 'outDown') props.push('sod');
  else if (slideType === 'outUp') props.push('sou');

  if (t.palmMute) props.push('pm');
  if (t.harmonic === 'natural') props.push('nh');
  else if (t.harmonic === 'artificial') props.push('ah');
  else if (t.harmonic === 'pinch') props.push('ph');
  else if (t.harmonic === 'tap') props.push('th');

  if (t.wideVibrato) props.push('vw');
  else if (t.vibrato) props.push('v');

  if (t.ghostNote) props.push('g');
  if (t.letRing) props.push('lr');
  if (t.heavyAccent) props.push('hac');
  else if (t.accent) props.push('ac');
  if (t.staccato) props.push('st');
  if (t.trill) props.push(`tr (${Math.min(24, note.fret + 2)} 16)`);

  return props.length > 0 ? `${base}{${props.join(' ')}}` : base;
}

/**
 * Serializes an EditableScore into clean alphaTab v1.9-compliant alphaTex
 * (verified zero parser/semantic diagnostics across all GP8 effects).
 */
export function scoreToAlphaTex(
  doc: EditableScore,
  chordNotation: ChordNotationSystem = 'american'
): string {
  const lines: string[] = [];

  lines.push(`\\title "${escapeTexString(doc.title || 'Untitled')}"`);
  if (doc.subtitle) {
    lines.push(`\\subtitle "${escapeTexString(doc.subtitle)}"`);
  }
  if (doc.artist) {
    lines.push(`\\artist "${escapeTexString(doc.artist)}"`);
  }
  lines.push(`\\tempo ${Math.max(30, Math.min(300, Math.round(doc.tempo || 120)))}`);
  if (doc.defaultSystemsLayout && doc.defaultSystemsLayout > 0) {
    lines.push(`\\defaultSystemsLayout ${Math.round(doc.defaultSystemsLayout)}`);
  }
  if (doc.systemsLayout && doc.systemsLayout.length > 0) {
    lines.push(
      `\\systemsLayout (${doc.systemsLayout.map((n) => Math.max(1, Math.round(n))).join(' ')})`
    );
  }
  lines.push('');

  for (const track of doc.tracks) {
    lines.push(
      `\\track ("${escapeTexString(track.name)}" "${escapeTexString(track.shortName)}")`
    );

    const staffFlags: string[] = [];
    if (track.showStandardNotation) staffFlags.push('score');
    if (track.showTablature && !track.isPercussion) staffFlags.push('tabs');
    if (staffFlags.length === 0) staffFlags.push('tabs');
    lines.push(`  \\staff {${staffFlags.join(' ')}}`);

    if (track.isPercussion) {
      lines.push('  \\instrument percussion');
      lines.push('  \\articulation defaults');
    } else {
      lines.push(`  \\instrument ${Math.max(0, Math.min(127, track.gmProgram))}`);
      if (track.capo && track.capo > 0) {
        lines.push(`  \\capo ${Math.min(12, Math.max(0, Math.round(track.capo)))}`);
      }
      if (track.tuning.length > 0) {
        const pitchTokens = track.tuning.map(midiToAlphaTexPitch).join(' ');
        lines.push(`  \\tuning (${pitchTokens})`);
      }

      // Emit deduplicated chord definitions (header diagrams) once per unique chord
      if (track.chords) {
        const emittedKeys = new Set<string>();
        for (const def of Object.values(track.chords)) {
          const displayName = formatChordName(def.name, chordNotation);
          if (!displayName || emittedKeys.has(displayName.toLowerCase())) continue;
          emittedKeys.add(displayName.toLowerCase());

          const fretTokens = def.strings
            .slice(0, track.stringCount || 6)
            .map((f) => (f < 0 ? 'x' : String(Math.max(0, Math.round(f)))));
          while (fretTokens.length < (track.stringCount || 6)) {
            fretTokens.push('x');
          }

          const chordProps: string[] = [
            `firstFret ${Math.max(1, Math.round(def.firstFret || 1))}`,
            `showDiagram ${def.showDiagram ? 'true' : 'false'}`,
          ];
          if (def.barreFrets && def.barreFrets.length > 0) {
            const barres = def.barreFrets
              .map((b) => Math.max(1, Math.round(b)))
              .join(' ');
            chordProps.push(`barre (${barres})`);
          }
          lines.push(
            `  \\chord ("${escapeTexString(displayName)}" ${fretTokens.join(' ')}) {${chordProps.join(' ')}}`
          );
        }
      }
    }

    let prevDuration: NoteDuration | null = null;
    let prevTimeSig = '';
    let prevKeySig = '';
    let prevTripletFeel = '';

    const barCount = Math.max(doc.masterBars.length, track.bars.length);
    for (let barIdx = 0; barIdx < barCount; barIdx++) {
      const mb = doc.masterBars[barIdx] ?? {
        timeSigNumerator: 4,
        timeSigDenominator: 4,
      };
      const bar = track.bars[barIdx] ?? {
        beats: [{ duration: 4 as NoteDuration, isRest: true, isBlank: true, notes: [] }],
      };

      const tokens: string[] = [];
      if (mb.sectionTitle) {
        tokens.push(`\\section "${escapeTexString(mb.sectionTitle)}"`);
      }
      if (mb.keySignature && VALID_ALPHA_TEX_KEY_SIGNATURES.has(mb.keySignature) && mb.keySignature !== prevKeySig) {
        if (mb.keySignature !== 'C' || barIdx > 0) {
          tokens.push(`\\ks ${mb.keySignature}`);
        }
        prevKeySig = mb.keySignature;
      }
      if (mb.tripletFeel && mb.tripletFeel !== prevTripletFeel) {
        if (mb.tripletFeel !== 'none' || barIdx > 0) {
          tokens.push(`\\tf ${mb.tripletFeel}`);
        }
        prevTripletFeel = mb.tripletFeel;
      }
      if (mb.alternateEnding && mb.alternateEnding > 0) {
        tokens.push(`\\ae (${mb.alternateEnding})`);
      }
      if (mb.repeatStart) {
        tokens.push('\\ro');
      }
      if (mb.displayScale && Math.abs(mb.displayScale - 1) > 0.005) {
        tokens.push(`\\scale ${mb.displayScale.toFixed(3)}`);
      }

      const tsKey = `${mb.timeSigNumerator}/${mb.timeSigDenominator}`;
      if (tsKey !== prevTimeSig) {
        if (barIdx > 0 || tsKey !== '4/4') {
          tokens.push(`\\ts (${mb.timeSigNumerator} ${mb.timeSigDenominator})`);
        }
        prevTimeSig = tsKey;
      }

      for (const beat of bar.beats) {
        if (beat.duration !== prevDuration) {
          tokens.push(`:${beat.duration}`);
          prevDuration = beat.duration;
        }

        const beatPropsList: string[] = [];
        if (beat.doubleDotted) beatPropsList.push('dd');
        else if (beat.dotted) beatPropsList.push('d');
        if (beat.triplet) beatPropsList.push('tu 3');
        if (beat.dynamic) beatPropsList.push(`dy ${beat.dynamic}`);
        if (beat.hairpin === 'crescendo') beatPropsList.push('cre');
        else if (beat.hairpin === 'decrescendo') beatPropsList.push('dec');
        if (beat.chord) {
          const displayChord = formatChordName(beat.chord, chordNotation);
          beatPropsList.push(`ch "${escapeTexString(displayChord)}"`);
        }
        if (beat.lyrics) beatPropsList.push(`txt "${escapeTexString(beat.lyrics)}"`);
        if (beat.tap) beatPropsList.push('tt');
        if (beat.slap) beatPropsList.push('s');
        if (beat.pop) beatPropsList.push('p');
        if (beat.golpe === 'thumb') beatPropsList.push('glpt');
        else if (beat.golpe === 'finger') beatPropsList.push('glpf');
        if (beat.deadSlapped) beatPropsList.push('ds');
        const effectiveFade = beat.fade ?? (beat.fadeIn ? 'fadeIn' : 'none');
        if (effectiveFade === 'fadeIn') beatPropsList.push('f');
        else if (effectiveFade === 'fadeOut') beatPropsList.push('fo');
        else if (effectiveFade === 'volumeSwell') beatPropsList.push('vs');

        const effectiveGrace =
          beat.graceType ?? (beat.graceNote ? 'beforeBeat' : 'none');
        if (effectiveGrace === 'beforeBeat') beatPropsList.push('gr');
        else if (effectiveGrace === 'onBeat') beatPropsList.push('gr ob');

        if (beat.sustainPedal) beatPropsList.push('spd');
        if (beat.tremoloPicking) beatPropsList.push('tp 16');
        if (beat.whammy === 'dive') beatPropsList.push('tb (0 -4)');
        else if (beat.whammy === 'dip') beatPropsList.push('tb (0 -4 0)');

        if (beat.brush === 'down') beatPropsList.push('bd');
        else if (beat.brush === 'up') beatPropsList.push('bu');
        else if (beat.brush === 'arpeggioDown') beatPropsList.push('ad');
        else if (beat.brush === 'arpeggioUp') beatPropsList.push('au');

        if (beat.pickStroke === 'down') beatPropsList.push('sd');
        else if (beat.pickStroke === 'up') beatPropsList.push('su');

        const beatProps =
          beatPropsList.length > 0 ? `{${beatPropsList.join(' ')}}` : '';

        if (beat.deadSlapped && beat.notes.length === 0) {
          tokens.push(`x.1${beatProps}`);
        } else if (beat.isRest || beat.notes.length === 0) {
          tokens.push(`r${beatProps}`);
        } else if (beat.notes.length === 1) {
          tokens.push(
            `${serializeNote(beat.notes[0], track.isPercussion)}${beatProps}`
          );
        } else {
          const chordNotes = beat.notes
            .map((n) => serializeNote(n, track.isPercussion))
            .join(' ');
          tokens.push(`(${chordNotes})${beatProps}`);
        }
      }

      if (mb.repeatEnd) {
        tokens.push('\\rc 2');
      }
      if (mb.doubleBar) {
        tokens.push('\\db');
      }

      const barSuffix = barIdx < barCount - 1 ? ' |' : '';
      lines.push(`  ${tokens.join(' ')}${barSuffix}`);
    }

    lines.push('');
  }

  return lines.join('\n');
}
