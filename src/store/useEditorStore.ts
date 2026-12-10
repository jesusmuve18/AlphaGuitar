import { create } from 'zustand';
import { audioEffectsEngine } from '../core/audio/audioEffectsEngine';
import { getBarFillInfo } from '../core/notation/barDuration';
import {
  lookupBuiltInChord,
  makeChordId,
  type ChordDefinition,
} from '../core/notation/chordLibrary';
import { normalizeChordToAmerican } from '../core/notation/chordNotation';
import {
  cloneEditableScore,
  createBlankScore,
  createEmptyBar,
  createTrackFromPreset,
  NOTE_DURATIONS,
  type BendPreset,
  type BrushDirection,
  type DynamicLevel,
  type EditableBeat,
  type EditableMasterBar,
  type EditableNote,
  type EditableScore,
  type EditableTrack,
  type FadePreset,
  type GracePreset,
  type HairpinType,
  type HarmonicPreset,
  type NoteDuration,
  type NoteTechniques,
  type PickStrokeDirection,
  type SlidePreset,
  type TripletFeelMode,
  type WhammyPreset,
} from '../core/notation/scoreModel';

export type EditStaffFocus = 'tab' | 'score';

export interface EditCursor {
  trackIndex: number;
  barIndex: number;
  beatIndex: number;
  /** 1 = top/highest string .. track.stringCount = bottom/lowest string */
  stringNumber: number;
  /** Which staff currently holds the active edit cursor (the counterpart shows the GP8 shadow cursor) */
  activeStaff?: EditStaffFocus;
}

export interface EditSelection {
  trackIndex: number;
  anchorBar: number;
  anchorBeat: number;
  focusBar: number;
  focusBeat: number;
}

export interface NormalizedSelection {
  trackIndex: number;
  startBar: number;
  startBeat: number;
  endBar: number;
  endBeat: number;
}

export function normalizeSelection(sel: EditSelection): NormalizedSelection {
  const forward =
    sel.anchorBar < sel.focusBar ||
    (sel.anchorBar === sel.focusBar && sel.anchorBeat <= sel.focusBeat);
  return forward
    ? {
        trackIndex: sel.trackIndex,
        startBar: sel.anchorBar,
        startBeat: sel.anchorBeat,
        endBar: sel.focusBar,
        endBeat: sel.focusBeat,
      }
    : {
        trackIndex: sel.trackIndex,
        startBar: sel.focusBar,
        startBeat: sel.focusBeat,
        endBar: sel.anchorBar,
        endBeat: sel.anchorBeat,
      };
}

interface FretBuffer {
  barIndex: number;
  beatIndex: number;
  stringNumber: number;
  digit: string;
  timestamp: number;
}

const MAX_HISTORY = 80;
const TWO_DIGIT_WINDOW_MS = 650;

export type TechniqueToggleKey =
  | 'hammerPull'
  | 'bend'
  | 'slide'
  | 'palmMute'
  | 'vibrato'
  | 'wideVibrato'
  | 'naturalHarmonic'
  | 'artificialHarmonic'
  | 'pinchHarmonic'
  | 'tapHarmonic'
  | 'deadNote'
  | 'ghostNote'
  | 'letRing'
  | 'accent'
  | 'heavyAccent'
  | 'staccato'
  | 'tied'
  | 'trill';

interface EditorState {
  isEditMode: boolean;
  document: EditableScore | null;
  cursor: EditCursor;
  selection: EditSelection | null;
  clipboard: EditableBeat[];
  activeDuration: NoteDuration;
  past: EditableScore[];
  future: EditableScore[];
  fretBuffer: FretBuffer | null;
  isDirty: boolean;
  /** Callback registered by alphaTabBridge to re-render reactively on edits */
  onDocumentMutated: ((doc: EditableScore) => void) | null;

  registerMutatedHandler: (cb: ((doc: EditableScore) => void) | null) => void;
  setEditMode: (enabled: boolean) => void;
  toggleEditMode: () => void;
  hydrateFromScore: (doc: EditableScore, preserveCursor?: boolean) => void;
  createNewScore: (title?: string) => void;
  loadEditableScore: (doc: EditableScore) => void;
  setCursor: (partial: Partial<EditCursor>, extendSelection?: boolean) => void;
  moveCursor: (dir: 'up' | 'down' | 'left' | 'right') => void;
  extendSelection: (dir: 'left' | 'right') => void;
  selectAllInBarOrTrack: () => void;
  clearSelection: () => void;

  // Clipboard & GP8 Speed-Editing
  copySelection: () => void;
  cutSelection: () => void;
  pasteAtCursor: () => void;
  repeatPreviousBeat: () => void;

  // Musical editing mutations (all push Undo history & trigger reactive re-render)
  inputFretDigit: (digit: number) => void;
  setExactNote: (stringNumber: number, fret: number) => void;
  shiftNoteString: (dir: 'up' | 'down') => void;
  deleteAtCursor: () => void;
  toggleRestAtCursor: () => void;
  setBeatDuration: (duration: NoteDuration) => void;
  stepDuration: (direction: 'longer' | 'shorter') => void;
  toggleDottedAtCursor: () => void;
  toggleDoubleDottedAtCursor: () => void;
  toggleTripletAtCursor: () => void;
  setBeatDynamic: (dynamic: DynamicLevel | undefined) => void;
  setBeatHairpin: (hairpin: HairpinType) => void;
  setBeatChord: (
    chord: string | undefined,
    definition?: ChordDefinition
  ) => void;
  updateTrackChordDefinition: (definition: ChordDefinition) => void;
  setBeatLyrics: (lyrics: string | undefined) => void;
  toggleBeatTap: () => void;
  toggleBeatSlap: () => void;
  toggleBeatPop: () => void;
  toggleBeatGolpe: (mode: 'thumb' | 'finger') => void;
  toggleBeatDeadSlap: () => void;
  toggleBeatFadeIn: () => void;
  setBeatFade: (fade: FadePreset) => void;
  toggleBeatGraceNote: () => void;
  setBeatGrace: (grace: GracePreset) => void;
  toggleBeatSustainPedal: () => void;
  toggleBeatTremoloPicking: () => void;
  cycleBeatWhammy: () => void;
  setBeatBrush: (dir: BrushDirection) => void;
  setBeatPickStroke: (dir: PickStrokeDirection) => void;
  setSlideTypeAtCursor: (slideType: SlidePreset) => void;
  toggleBarRepeat: (side: 'start' | 'end') => void;
  toggleCurrentBarDoubleBar: () => void;
  cycleCurrentBarAlternateEnding: () => void;
  setCurrentBarKeySignature: (ks: string) => void;
  toggleCurrentBarTripletFeel: () => void;
  setBarSectionTitle: (title: string | undefined) => void;
  toggleTechniqueAtCursor: (tech: TechniqueToggleKey) => void;
  insertBeatAfterCursor: () => void;
  addBarAfterCursor: () => void;
  insertBarBeforeCursor: () => void;
  clearCurrentBar: () => void;
  deleteCurrentBar: () => void;
  setCurrentBarTimeSignature: (numerator: number, denominator: number) => void;
  findNextInvalidBarIndex: () => number | null;
  addTrack: (presetId: string, customName?: string, customTuningId?: string) => number | null;
  updateTrackTuning: (trackIndex: number, tunings: number[]) => void;
  updateTrackProperties: (
    trackIndex: number,
    fields: Partial<
      Pick<
        EditableTrack,
        | 'name'
        | 'shortName'
        | 'gmProgram'
        | 'capo'
        | 'showStandardNotation'
        | 'showTablature'
        | 'autoLetRing'
      >
    >
  ) => void;
  updateScoreMetadata: (fields: Partial<Pick<EditableScore, 'title' | 'subtitle' | 'artist' | 'tempo'>>) => void;

  undo: () => void;
  redo: () => void;
}

function clampCursor(doc: EditableScore, cursor: EditCursor): EditCursor {
  const trackIndex = Math.max(0, Math.min(doc.tracks.length - 1, cursor.trackIndex));
  const track = doc.tracks[trackIndex];
  if (!track) {
    return { trackIndex: 0, barIndex: 0, beatIndex: 0, stringNumber: 1 };
  }
  const barIndex = Math.max(0, Math.min(track.bars.length - 1, cursor.barIndex));
  const bar = track.bars[barIndex];
  const beatIndex = Math.max(
    0,
    Math.min((bar?.beats.length ?? 1) - 1, cursor.beatIndex)
  );
  const stringNumber = Math.max(
    1,
    Math.min(track.stringCount || 6, cursor.stringNumber)
  );
  let activeStaff: EditStaffFocus = cursor.activeStaff ?? 'tab';
  if (track.isPercussion || (!track.showTablature && track.showStandardNotation)) {
    activeStaff = 'score';
  } else if (track.showTablature && !track.showStandardNotation) {
    activeStaff = 'tab';
  }
  return { trackIndex, barIndex, beatIndex, stringNumber, activeStaff };
}

function createInheritedMasterBar(refMb?: EditableMasterBar): EditableMasterBar {
  return {
    timeSigNumerator: refMb?.timeSigNumerator ?? 4,
    timeSigDenominator: refMb?.timeSigDenominator ?? 4,
    keySignature: refMb?.keySignature,
    tripletFeel: refMb?.tripletFeel,
  };
}

function syncSystemsLayoutOnBarInsert(
  draft: EditableScore,
  insertIdx: number
): void {
  if (!draft.systemsLayout || draft.systemsLayout.length === 0) return;
  const layout = [...draft.systemsLayout];
  let acc = 0;
  let handled = false;
  for (let i = 0; i < layout.length; i++) {
    const count = Math.max(1, layout[i]);
    if (insertIdx < acc + count) {
      layout[i] = count + 1;
      handled = true;
      break;
    }
    acc += count;
  }
  if (!handled) {
    const lastIdx = layout.length - 1;
    const targetMax = Math.max(2, draft.defaultSystemsLayout ?? 2);
    if (layout[lastIdx] < targetMax) {
      layout[lastIdx] = layout[lastIdx] + 1;
    } else {
      layout.push(1);
    }
  }
  draft.systemsLayout = layout;
}

function syncSystemsLayoutOnBarDelete(
  draft: EditableScore,
  deleteIdx: number
): void {
  if (!draft.systemsLayout || draft.systemsLayout.length === 0) return;
  const layout = [...draft.systemsLayout];
  let acc = 0;
  for (let i = 0; i < layout.length; i++) {
    const count = Math.max(1, layout[i]);
    if (deleteIdx < acc + count) {
      if (count > 1) layout[i] = count - 1;
      else layout.splice(i, 1);
      break;
    }
    acc += count;
  }
  draft.systemsLayout = layout.length > 0 ? layout : undefined;
}

function getBeatAt(doc: EditableScore, cursor: EditCursor): EditableBeat | null {
  return doc.tracks[cursor.trackIndex]?.bars[cursor.barIndex]?.beats[cursor.beatIndex] ?? null;
}

function getSelectedBeatRefs(
  doc: EditableScore,
  selection: EditSelection | null,
  fallbackCursor: EditCursor
): { barIndex: number; beatIndex: number; beat: EditableBeat }[] {
  const trackIndex = selection ? selection.trackIndex : fallbackCursor.trackIndex;
  const track = doc.tracks[trackIndex];
  if (!track) return [];

  if (!selection) {
    const beat = track.bars[fallbackCursor.barIndex]?.beats[fallbackCursor.beatIndex];
    return beat
      ? [{ barIndex: fallbackCursor.barIndex, beatIndex: fallbackCursor.beatIndex, beat }]
      : [];
  }

  const norm = normalizeSelection(selection);
  const refs: { barIndex: number; beatIndex: number; beat: EditableBeat }[] = [];
  for (let b = norm.startBar; b <= norm.endBar && b < track.bars.length; b++) {
    const bar = track.bars[b];
    if (!bar) continue;
    const firstBeat = b === norm.startBar ? norm.startBeat : 0;
    const lastBeat =
      b === norm.endBar ? Math.min(norm.endBeat, bar.beats.length - 1) : bar.beats.length - 1;
    for (let bi = firstBeat; bi <= lastBeat; bi++) {
      const beat = bar.beats[bi];
      if (beat) refs.push({ barIndex: b, beatIndex: bi, beat });
    }
  }
  return refs;
}

function nextBend(current: BendPreset | undefined): BendPreset {
  switch (current) {
    case undefined:
    case 'none':
      return 'half';
    case 'half':
      return 'full';
    case 'full':
      return 'release';
    default:
      return 'none';
  }
}

export const useEditorStore = create<EditorState>((set, get) => {
  const commitMutation = (
    mutator: (draft: EditableScore, cursor: EditCursor) => EditCursor | void,
    clearBuffer = true
  ) => {
    const state = get();
    if (!state.document) return;

    const snapshotBefore = cloneEditableScore(state.document);
    const draft = cloneEditableScore(state.document);
    const safeCursor = clampCursor(draft, state.cursor);
    const nextCursorRaw = mutator(draft, safeCursor) ?? safeCursor;
    const nextCursor = clampCursor(draft, nextCursorRaw);

    const nextPast = [...state.past, snapshotBefore].slice(-MAX_HISTORY);
    const currentBeat = getBeatAt(draft, nextCursor);

    set({
      document: draft,
      cursor: nextCursor,
      activeDuration: currentBeat?.duration ?? state.activeDuration,
      past: nextPast,
      future: [],
      isDirty: true,
      fretBuffer: clearBuffer ? null : state.fretBuffer,
    });

    state.onDocumentMutated?.(draft);
  };

  return {
    isEditMode: false,
    document: null,
    cursor: { trackIndex: 0, barIndex: 0, beatIndex: 0, stringNumber: 1, activeStaff: 'tab' },
    selection: null,
    clipboard: [],
    activeDuration: 4,
    past: [],
    future: [],
    fretBuffer: null,
    isDirty: false,
    onDocumentMutated: null,

    registerMutatedHandler: (onDocumentMutated) => set({ onDocumentMutated }),

    setEditMode: (isEditMode) => set({ isEditMode, fretBuffer: null, selection: null }),

    toggleEditMode: () =>
      set((state) => ({ isEditMode: !state.isEditMode, fretBuffer: null, selection: null })),

    hydrateFromScore: (doc, preserveCursor = false) =>
      set((state) => {
        const nextCursor = preserveCursor
          ? clampCursor(doc, state.cursor)
          : { trackIndex: 0, barIndex: 0, beatIndex: 0, stringNumber: 1 };
        const beat = getBeatAt(doc, nextCursor);
        return {
          document: doc,
          cursor: nextCursor,
          selection: null,
          activeDuration: beat?.duration ?? 4,
          past: preserveCursor ? state.past : [],
          future: preserveCursor ? state.future : [],
          fretBuffer: null,
          isDirty: preserveCursor ? state.isDirty : false,
        };
      }),

    createNewScore: (title) => {
      const fresh = createBlankScore(title);
      get().loadEditableScore(fresh);
    },

    loadEditableScore: (doc) => {
      const fresh = cloneEditableScore(doc);
      const { onDocumentMutated } = get();
      set({
        document: fresh,
        isEditMode: true,
        cursor: { trackIndex: 0, barIndex: 0, beatIndex: 0, stringNumber: 1, activeStaff: 'tab' },
        selection: null,
        activeDuration: 4,
        past: [],
        future: [],
        fretBuffer: null,
        isDirty: true,
      });
      onDocumentMutated?.(fresh);
    },

    setCursor: (partial, extend = false) =>
      set((state) => {
        if (!state.document) return state;
        const next = clampCursor(state.document, { ...state.cursor, ...partial });
        const beat = getBeatAt(state.document, next);

        let nextSelection: EditSelection | null = null;
        if (extend && next.trackIndex === state.cursor.trackIndex) {
          const anchorBar = state.selection?.anchorBar ?? state.cursor.barIndex;
          const anchorBeat = state.selection?.anchorBeat ?? state.cursor.beatIndex;
          nextSelection = {
            trackIndex: next.trackIndex,
            anchorBar,
            anchorBeat,
            focusBar: next.barIndex,
            focusBeat: next.beatIndex,
          };
        }

        return {
          cursor: next,
          selection: nextSelection,
          activeDuration: beat?.duration ?? state.activeDuration,
          fretBuffer: null,
        };
      }),

    clearSelection: () => set({ selection: null }),

    copySelection: () => {
      const state = get();
      if (!state.document) return;
      const refs = getSelectedBeatRefs(state.document, state.selection, state.cursor);
      if (refs.length === 0) return;
      set({ clipboard: refs.map((r) => structuredClone(r.beat)) });
    },

    cutSelection: () => {
      get().copySelection();
      get().deleteAtCursor();
    },

    pasteAtCursor: () => {
      const clip = get().clipboard;
      if (clip.length === 0) return;
      commitMutation((draft, safeCursor) => {
        const track = draft.tracks[safeCursor.trackIndex];
        const bar = track?.bars[safeCursor.barIndex];
        if (!bar) return;

        const clonedBeats = clip.map((b) => structuredClone(b));
        const currentBeat = bar.beats[safeCursor.beatIndex];
        const isCurrentBlank =
          Boolean(currentBeat?.isBlank) && (currentBeat?.notes.length ?? 0) === 0;

        if (isCurrentBlank) {
          bar.beats.splice(safeCursor.beatIndex, 1, ...clonedBeats);
          return {
            ...safeCursor,
            beatIndex: safeCursor.beatIndex + clonedBeats.length - 1,
          };
        } else {
          bar.beats.splice(safeCursor.beatIndex + 1, 0, ...clonedBeats);
          return {
            ...safeCursor,
            beatIndex: safeCursor.beatIndex + clonedBeats.length,
          };
        }
      });
      set({ selection: null });
    },

    repeatPreviousBeat: () => {
      commitMutation((draft, safeCursor) => {
        const track = draft.tracks[safeCursor.trackIndex];
        const bar = track?.bars[safeCursor.barIndex];
        if (!track || !bar) return;

        // Look at current beat if it has content (to duplicate after it), or previous beat if current is blank
        const curBeat = bar.beats[safeCursor.beatIndex];
        const curIsBlank =
          Boolean(curBeat?.isBlank) && (curBeat?.notes.length ?? 0) === 0;

        let sourceBeat: EditableBeat | undefined;
        if (!curIsBlank && curBeat) {
          sourceBeat = curBeat;
        } else if (safeCursor.beatIndex > 0) {
          sourceBeat = bar.beats[safeCursor.beatIndex - 1];
        } else if (safeCursor.barIndex > 0) {
          const prevBar = track.bars[safeCursor.barIndex - 1];
          sourceBeat = prevBar?.beats[prevBar.beats.length - 1];
        }
        if (!sourceBeat) return;

        const dup = structuredClone(sourceBeat);
        if (curIsBlank) {
          bar.beats[safeCursor.beatIndex] = dup;
          return safeCursor;
        } else {
          const insertIdx = safeCursor.beatIndex + 1;
          bar.beats.splice(insertIdx, 0, dup);
          return { ...safeCursor, beatIndex: insertIdx };
        }
      });
    },

    extendSelection: (dir) => {
      const state = get();
      if (!state.document) return;
      const { document: doc, cursor } = state;
      const track = doc.tracks[cursor.trackIndex];
      if (!track) return;

      const anchorBar = state.selection?.anchorBar ?? cursor.barIndex;
      const anchorBeat = state.selection?.anchorBeat ?? cursor.beatIndex;
      let focusBar = state.selection?.focusBar ?? cursor.barIndex;
      let focusBeat = state.selection?.focusBeat ?? cursor.beatIndex;

      if (dir === 'left') {
        if (focusBeat > 0) {
          focusBeat -= 1;
        } else if (focusBar > 0) {
          focusBar -= 1;
          focusBeat = Math.max(0, track.bars[focusBar].beats.length - 1);
        }
      } else {
        const curBar = track.bars[focusBar];
        if (curBar && focusBeat < curBar.beats.length - 1) {
          focusBeat += 1;
        } else if (focusBar < track.bars.length - 1) {
          focusBar += 1;
          focusBeat = 0;
        }
      }

      const nextCursor = clampCursor(doc, {
        ...cursor,
        barIndex: focusBar,
        beatIndex: focusBeat,
      });

      set({
        cursor: nextCursor,
        selection: {
          trackIndex: cursor.trackIndex,
          anchorBar,
          anchorBeat,
          focusBar: nextCursor.barIndex,
          focusBeat: nextCursor.beatIndex,
        },
        fretBuffer: null,
      });
    },

    selectAllInBarOrTrack: () => {
      const state = get();
      if (!state.document) return;
      const { document: doc, cursor, selection } = state;
      const track = doc.tracks[cursor.trackIndex];
      if (!track || track.bars.length === 0) return;

      const curBar = track.bars[cursor.barIndex];
      const curBarLast = Math.max(0, (curBar?.beats.length ?? 1) - 1);

      // If current bar is already fully selected, expand to entire track!
      const alreadyBarSelected =
        selection &&
        selection.trackIndex === cursor.trackIndex &&
        selection.anchorBar === cursor.barIndex &&
        selection.anchorBeat === 0 &&
        selection.focusBar === cursor.barIndex &&
        selection.focusBeat === curBarLast;

      if (alreadyBarSelected) {
        const lastBar = track.bars.length - 1;
        const lastBeat = Math.max(0, track.bars[lastBar].beats.length - 1);
        set({
          selection: {
            trackIndex: cursor.trackIndex,
            anchorBar: 0,
            anchorBeat: 0,
            focusBar: lastBar,
            focusBeat: lastBeat,
          },
        });
      } else {
        set({
          selection: {
            trackIndex: cursor.trackIndex,
            anchorBar: cursor.barIndex,
            anchorBeat: 0,
            focusBar: cursor.barIndex,
            focusBeat: curBarLast,
          },
        });
      }
    },

    moveCursor: (dir) => {
      const state = get();
      if (!state.document) return;
      const { document: doc, cursor } = state;
      const track = doc.tracks[cursor.trackIndex];
      if (!track) return;

      // Clear any active range selection when moving with plain arrow keys
      if (state.selection) {
        set({ selection: null });
      }

      let { barIndex, beatIndex, stringNumber } = cursor;

      if (dir === 'up') {
        stringNumber = Math.max(1, stringNumber - 1);
      } else if (dir === 'down') {
        stringNumber = Math.min(track.stringCount, stringNumber + 1);
      } else if (dir === 'left') {
        if (beatIndex > 0) {
          beatIndex -= 1;
        } else if (barIndex > 0) {
          barIndex -= 1;
          beatIndex = Math.max(0, track.bars[barIndex].beats.length - 1);
        }
      } else if (dir === 'right') {
        const currentBar = track.bars[barIndex];
        if (currentBar && beatIndex < currentBar.beats.length - 1) {
          beatIndex += 1;
        } else if (currentBar) {
          const fill = getBarFillInfo(currentBar, doc.masterBars[barIndex]);
          const currentBeat = currentBar.beats[beatIndex];
          const isBarFull = fill.filled >= fill.capacity - 1e-4;

          if (isBarFull) {
            // Bar is full: advance to next existing bar or append a new blank bar at the end
            if (barIndex < track.bars.length - 1) {
              barIndex += 1;
              beatIndex = 0;
            } else {
              get().addBarAfterCursor();
              return;
            }
          } else if (fill.status === 'empty') {
            // Empty bar: move to next bar if one exists, or append a new blank bar when at song end
            if (barIndex < track.bars.length - 1) {
              barIndex += 1;
              beatIndex = 0;
            } else {
              get().addBarAfterCursor();
              return;
            }
          } else {
            // Bar has content but is NOT full yet: stay in this bar!
            // If current beat already has content, insert a blank beat after it;
            // if already sitting on a trailing blank beat, advance to next bar (or append one at song end)
            const currentIsBlank =
              Boolean(currentBeat?.isBlank) && (currentBeat?.notes.length ?? 0) === 0;
            if (!currentIsBlank) {
              get().insertBeatAfterCursor();
              return;
            }
            if (barIndex < track.bars.length - 1) {
              barIndex += 1;
              beatIndex = 0;
            } else {
              get().addBarAfterCursor();
              return;
            }
          }
        }
      }

      const next = clampCursor(doc, {
        trackIndex: cursor.trackIndex,
        barIndex,
        beatIndex,
        stringNumber,
      });
      const beat = getBeatAt(doc, next);
      set({
        cursor: next,
        activeDuration: beat?.duration ?? state.activeDuration,
        fretBuffer: null,
      });
    },

    inputFretDigit: (digit) => {
      const state = get();
      if (!state.document) return;
      const now = Date.now();
      const { cursor, fretBuffer } = state;

      let targetFret = digit;
      let nextBuffer: FretBuffer | null = {
        barIndex: cursor.barIndex,
        beatIndex: cursor.beatIndex,
        stringNumber: cursor.stringNumber,
        digit: String(digit),
        timestamp: now,
      };

      // Combine into 2-digit fret (10..24) if typed rapidly on the exact same string/beat
      if (
        fretBuffer &&
        fretBuffer.barIndex === cursor.barIndex &&
        fretBuffer.beatIndex === cursor.beatIndex &&
        fretBuffer.stringNumber === cursor.stringNumber &&
        now - fretBuffer.timestamp <= TWO_DIGIT_WINDOW_MS
      ) {
        const combined = Number.parseInt(`${fretBuffer.digit}${digit}`, 10);
        if (combined >= 10 && combined <= 24) {
          targetFret = combined;
          nextBuffer = null;
        }
      }

      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;

        beat.isRest = false;
        beat.isBlank = false;
        const existing = beat.notes.find((n) => n.string === safeCursor.stringNumber);
        if (existing) {
          existing.fret = targetFret;
          existing.techniques.deadNote = false;
        } else {
          beat.notes.push({
            string: safeCursor.stringNumber,
            fret: targetFret,
            techniques: {},
          });
          beat.notes.sort((a, b) => a.string - b.string);
        }
      }, false);

      set({ fretBuffer: nextBuffer });
    },

    setExactNote: (stringNumber, fret) => {
      const clampedFret = Math.max(0, Math.min(24, Math.round(fret)));
      commitMutation((draft, safeCursor) => {
        const track = draft.tracks[safeCursor.trackIndex];
        const beat = getBeatAt(draft, safeCursor);
        if (!track || !beat) return;
        const clampedStr = Math.max(1, Math.min(track.stringCount, stringNumber));
        beat.isRest = false;
        beat.isBlank = false;
        const existing = beat.notes.find((n) => n.string === clampedStr);
        if (existing) {
          existing.fret = clampedFret;
          existing.techniques.deadNote = false;
        } else {
          beat.notes.push({
            string: clampedStr,
            fret: clampedFret,
            techniques: {},
          });
          beat.notes.sort((a, b) => a.string - b.string);
        }
        return { ...safeCursor, stringNumber: clampedStr };
      });
    },

    shiftNoteString: (dir) => {
      const activeSelection = get().selection;
      commitMutation((draft, safeCursor) => {
        const track = draft.tracks[safeCursor.trackIndex];
        if (!track || track.isPercussion || track.tuning.length < 2) return;

        const delta = dir === 'down' ? 1 : -1;

        // If a multi-beat selection is active, shift all movable notes inside the selection
        if (activeSelection) {
          const refs = getSelectedBeatRefs(draft, activeSelection, safeCursor);
          for (const { beat } of refs) {
            // Process in safe order so notes in a chord don't collide unnecessarily
            const ordered = [...beat.notes].sort((a, b) =>
              delta > 0 ? b.string - a.string : a.string - b.string
            );
            for (const note of ordered) {
              const targetStr = note.string + delta;
              if (targetStr < 1 || targetStr > track.stringCount) continue;
              const oldOpen = track.tuning[note.string - 1];
              const newOpen = track.tuning[targetStr - 1];
              if (oldOpen === undefined || newOpen === undefined) continue;
              const newFret = oldOpen + note.fret - newOpen;
              if (newFret < 0 || newFret > 24) continue;
              const occupied = beat.notes.some(
                (other) => other !== note && other.string === targetStr
              );
              if (occupied) continue;
              note.string = targetStr;
              note.fret = newFret;
            }
            beat.notes.sort((a, b) => a.string - b.string);
          }
          return safeCursor;
        }

        // Single cursor: shift the note on the current string (keeping exact MIDI pitch!)
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        const note = beat.notes.find((n) => n.string === safeCursor.stringNumber);
        if (!note) return;

        const targetStr = note.string + delta;
        if (targetStr < 1 || targetStr > track.stringCount) return;

        const oldOpen = track.tuning[note.string - 1];
        const newOpen = track.tuning[targetStr - 1];
        if (oldOpen === undefined || newOpen === undefined) return;

        const newFret = oldOpen + note.fret - newOpen;
        if (newFret < 0 || newFret > 24) return;

        const occupied = beat.notes.some(
          (other) => other !== note && other.string === targetStr
        );
        if (occupied) return;

        note.string = targetStr;
        note.fret = newFret;
        beat.notes.sort((a, b) => a.string - b.string);

        return { ...safeCursor, stringNumber: targetStr };
      });
    },

    deleteAtCursor: () => {
      const activeSelection = get().selection;
      if (activeSelection) {
        const norm = normalizeSelection(activeSelection);
        commitMutation((draft, safeCursor) => {
          const track = draft.tracks[norm.trackIndex];
          if (!track) return;

          for (
            let b = norm.startBar;
            b <= norm.endBar && b < track.bars.length;
            b++
          ) {
            const bar = track.bars[b];
            if (!bar) continue;
            const firstBeat = b === norm.startBar ? norm.startBeat : 0;
            const lastBeat =
              b === norm.endBar
                ? Math.min(norm.endBeat, bar.beats.length - 1)
                : bar.beats.length - 1;

            const deleteCount = lastBeat - firstBeat + 1;
            if (deleteCount >= bar.beats.length) {
              // Entire bar selected: leave it cleanly blank (1 empty beat, no rest glyphs)
              const mb = draft.masterBars[b];
              track.bars[b] = createEmptyBar(
                mb?.timeSigNumerator ?? 4,
                mb?.timeSigDenominator === 8 ? 8 : 4
              );
            } else {
              bar.beats.splice(firstBeat, deleteCount);
            }
          }

          return {
            ...safeCursor,
            trackIndex: norm.trackIndex,
            barIndex: norm.startBar,
            beatIndex: Math.min(
              norm.startBeat,
              Math.max(0, (track.bars[norm.startBar]?.beats.length ?? 1) - 1)
            ),
          };
        });
        set({ selection: null });
        return;
      }

      commitMutation((draft, safeCursor) => {
        const bar = draft.tracks[safeCursor.trackIndex]?.bars[safeCursor.barIndex];
        const beat = bar?.beats[safeCursor.beatIndex];
        if (!bar || !beat) return;

        const hasNoteOnString = beat.notes.some(
          (n) => n.string === safeCursor.stringNumber
        );

        if (hasNoteOnString) {
          beat.notes = beat.notes.filter(
            (n) => n.string !== safeCursor.stringNumber
          );
          if (beat.notes.length === 0) {
            beat.isRest = true;
            beat.isBlank = true;
          }
        } else if (beat.notes.length > 0) {
          // If cursor string is empty but beat has notes, clear the beat to blank
          beat.notes = [];
          beat.isRest = true;
          beat.isBlank = true;
        } else if (bar.beats.length > 1) {
          // If beat is already empty/rest and there are multiple beats in bar, remove this beat
          bar.beats.splice(safeCursor.beatIndex, 1);
          return {
            ...safeCursor,
            beatIndex: Math.max(0, safeCursor.beatIndex - 1),
          };
        } else if (!beat.isBlank) {
          // Allow emptying the last remaining rest in a bar so the bar becomes completely blank
          beat.isRest = true;
          beat.isBlank = true;
          beat.notes = [];
        }
      });
    },

    toggleRestAtCursor: () => {
      const activeSelection = get().selection;
      commitMutation((draft, safeCursor) => {
        const refs = getSelectedBeatRefs(draft, activeSelection, safeCursor);
        for (const { beat } of refs) {
          beat.isRest = true;
          beat.isBlank = false;
          beat.notes = [];
        }
      });
    },

    setBeatDuration: (duration) => {
      set({ activeDuration: duration });
      const activeSelection = get().selection;
      commitMutation((draft, safeCursor) => {
        const refs = getSelectedBeatRefs(draft, activeSelection, safeCursor);
        for (const { beat } of refs) {
          beat.duration = duration;
        }
      });
    },

    stepDuration: (direction) => {
      const state = get();
      if (!state.document) return;
      const beat = getBeatAt(state.document, state.cursor);
      const current = beat?.duration ?? state.activeDuration;
      const idx = NOTE_DURATIONS.indexOf(current);
      if (idx === -1) return;

      // NOTE_DURATIONS is [1, 2, 4, 8, 16, 32] (index 0 = longest, index 5 = shortest)
      const nextIdx =
        direction === 'longer'
          ? Math.max(0, idx - 1)
          : Math.min(NOTE_DURATIONS.length - 1, idx + 1);
      const nextDur = NOTE_DURATIONS[nextIdx];
      get().setBeatDuration(nextDur);
    },

    toggleDottedAtCursor: () => {
      const activeSelection = get().selection;
      commitMutation((draft, safeCursor) => {
        const refs = getSelectedBeatRefs(draft, activeSelection, safeCursor);
        const targetVal = !(refs[0]?.beat.dotted);
        for (const { beat } of refs) {
          beat.dotted = targetVal;
          if (targetVal) beat.doubleDotted = false;
        }
      });
    },

    toggleDoubleDottedAtCursor: () => {
      const activeSelection = get().selection;
      commitMutation((draft, safeCursor) => {
        const refs = getSelectedBeatRefs(draft, activeSelection, safeCursor);
        const targetVal = !(refs[0]?.beat.doubleDotted);
        for (const { beat } of refs) {
          beat.doubleDotted = targetVal;
          if (targetVal) beat.dotted = false;
        }
      });
    },

    toggleTripletAtCursor: () => {
      const activeSelection = get().selection;
      commitMutation((draft, safeCursor) => {
        const refs = getSelectedBeatRefs(draft, activeSelection, safeCursor);
        const targetVal = !(refs[0]?.beat.triplet);
        for (const { beat } of refs) {
          beat.triplet = targetVal;
        }
      });
    },

    setBeatDynamic: (dynamic) => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        beat.dynamic = beat.dynamic === dynamic ? undefined : dynamic;
      });
    },

    setBeatHairpin: (hairpin) => {
      const activeSelection = get().selection;
      commitMutation((draft, safeCursor) => {
        const refs = getSelectedBeatRefs(draft, activeSelection, safeCursor);
        const nextVal: HairpinType =
          refs[0]?.beat.hairpin === hairpin ? 'none' : hairpin;
        for (const { beat } of refs) {
          beat.hairpin = nextVal;
        }
      });
    },

    setBeatChord: (chord, definition) => {
      commitMutation((draft, safeCursor) => {
        const track = draft.tracks[safeCursor.trackIndex];
        const beat = getBeatAt(draft, safeCursor);
        if (!track || !beat) return;

        const prevChord = beat.chord;
        const rawName = (definition?.name ?? chord ?? '').trim();

        if (!rawName) {
          beat.chord = undefined;
          // Prune orphaned chord diagram from header if no other beat uses it
          if (prevChord && track.chords?.[prevChord]) {
            const stillUsed = track.bars.some((b) =>
              b.beats.some((bt) => bt.chord === prevChord)
            );
            if (!stillUsed) {
              delete track.chords[prevChord];
            }
          }
          return;
        }

        const canonicalName = normalizeChordToAmerican(rawName);
        beat.chord = canonicalName;
        if (beat.isBlank) {
          beat.isBlank = false;
        }

        if (!track.chords) {
          track.chords = {};
        }

        if (definition) {
          track.chords[canonicalName] = {
            ...definition,
            id: definition.id || makeChordId(canonicalName),
            name: canonicalName,
            strings: [...definition.strings],
            barreFrets: [...(definition.barreFrets ?? [])],
          };
        } else if (!track.chords[canonicalName]) {
          // Auto-enrich from built-in library if known, otherwise text-only chord
          const builtIn = lookupBuiltInChord(canonicalName);
          if (builtIn) {
            track.chords[canonicalName] = {
              ...builtIn,
              name: canonicalName,
              showDiagram: true,
            };
          } else {
            track.chords[canonicalName] = {
              id: makeChordId(canonicalName),
              name: canonicalName,
              strings: Array.from(
                { length: track.stringCount || 6 },
                () => -1
              ),
              firstFret: 1,
              barreFrets: [],
              showDiagram: false,
            };
          }
        }
      });
    },

    updateTrackChordDefinition: (definition) => {
      commitMutation((draft, safeCursor) => {
        const track = draft.tracks[safeCursor.trackIndex];
        if (!track) return;
        const canonicalName = normalizeChordToAmerican(definition.name);
        if (!canonicalName) return;
        if (!track.chords) track.chords = {};
        track.chords[canonicalName] = {
          ...definition,
          id: definition.id || makeChordId(canonicalName),
          name: canonicalName,
          strings: [...definition.strings],
          barreFrets: [...(definition.barreFrets ?? [])],
        };
      });
    },

    setBeatLyrics: (lyrics) => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        beat.lyrics = lyrics?.trim() || undefined;
      });
    },

    toggleBeatTap: () => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        beat.tap = !beat.tap;
      });
    },

    toggleBeatSlap: () => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        beat.slap = !beat.slap;
        if (beat.slap) audioEffectsEngine.triggerPercussiveHit('slap', 0.85);
      });
    },

    toggleBeatPop: () => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        beat.pop = !beat.pop;
        if (beat.pop) audioEffectsEngine.triggerPercussiveHit('pop', 0.85);
      });
    },

    toggleBeatGolpe: (mode) => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        const next = beat.golpe === mode ? undefined : mode;
        beat.golpe = next;
        if (next) {
          beat.isBlank = false;
          audioEffectsEngine.triggerPercussiveHit(
            next === 'thumb' ? 'golpe-thumb' : 'golpe-finger',
            0.9
          );
        }
      });
    },

    toggleBeatDeadSlap: () => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        const next = !beat.deadSlapped;
        beat.deadSlapped = next || undefined;
        if (next) {
          beat.isBlank = false;
          beat.isRest = false;
          beat.notes = [];
          audioEffectsEngine.triggerPercussiveHit('dead-slap', 0.95);
        } else if (beat.notes.length === 0) {
          beat.isRest = true;
        }
      });
    },

    toggleBeatFadeIn: () => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        const next = !(beat.fade === 'fadeIn' || beat.fadeIn);
        beat.fade = next ? 'fadeIn' : 'none';
        beat.fadeIn = next || undefined;
      });
    },

    setBeatFade: (fade) => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        const current = beat.fade ?? (beat.fadeIn ? 'fadeIn' : 'none');
        const next: FadePreset = current === fade ? 'none' : fade;
        beat.fade = next;
        beat.fadeIn = next === 'fadeIn' || undefined;
      });
    },

    toggleBeatGraceNote: () => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        const next = !(
          (beat.graceType && beat.graceType !== 'none') ||
          beat.graceNote
        );
        beat.graceType = next ? 'beforeBeat' : 'none';
        beat.graceNote = next || undefined;
      });
    },

    setBeatGrace: (grace) => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        const current =
          beat.graceType ?? (beat.graceNote ? 'beforeBeat' : 'none');
        const next: GracePreset = current === grace ? 'none' : grace;
        beat.graceType = next;
        beat.graceNote = next !== 'none' || undefined;
      });
    },

    toggleBeatSustainPedal: () => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        beat.sustainPedal = !beat.sustainPedal || undefined;
      });
    },

    toggleBeatTremoloPicking: () => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        beat.tremoloPicking = !beat.tremoloPicking;
      });
    },

    cycleBeatWhammy: () => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        const order: WhammyPreset[] = ['none', 'dip', 'dive'];
        const nextIdx = (order.indexOf(beat.whammy ?? 'none') + 1) % order.length;
        beat.whammy = order[nextIdx];
      });
    },

    setBeatBrush: (dir) => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        beat.brush = beat.brush === dir ? 'none' : dir;
      });
    },

    setBeatPickStroke: (dir) => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        beat.pickStroke = beat.pickStroke === dir ? 'none' : dir;
      });
    },

    setSlideTypeAtCursor: (slideType) => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;
        const target =
          beat.notes.find((n) => n.string === safeCursor.stringNumber) ??
          beat.notes[0];
        if (!target) return;
        const nextType: SlidePreset =
          target.techniques.slideType === slideType ? 'none' : slideType;
        target.techniques.slideType = nextType;
        target.techniques.slide = nextType !== 'none';
      });
    },

    toggleBarRepeat: (side) => {
      commitMutation((draft, safeCursor) => {
        const mb = draft.masterBars[safeCursor.barIndex];
        if (!mb) return;
        if (side === 'start') mb.repeatStart = !mb.repeatStart;
        else mb.repeatEnd = !mb.repeatEnd;
      });
    },

    toggleCurrentBarDoubleBar: () => {
      commitMutation((draft, safeCursor) => {
        const mb = draft.masterBars[safeCursor.barIndex];
        if (!mb) return;
        mb.doubleBar = !mb.doubleBar;
      });
    },

    cycleCurrentBarAlternateEnding: () => {
      commitMutation((draft, safeCursor) => {
        const mb = draft.masterBars[safeCursor.barIndex];
        if (!mb) return;
        const cur = mb.alternateEnding ?? 0;
        mb.alternateEnding = cur >= 2 ? undefined : cur + 1;
      });
    },

    setCurrentBarKeySignature: (ks) => {
      commitMutation((draft, safeCursor) => {
        const mb = draft.masterBars[safeCursor.barIndex];
        if (!mb) return;
        mb.keySignature = ks;
      });
    },

    toggleCurrentBarTripletFeel: () => {
      commitMutation((draft, safeCursor) => {
        const mb = draft.masterBars[safeCursor.barIndex];
        if (!mb) return;
        const next: TripletFeelMode =
          mb.tripletFeel === 'triplet8th' ? 'none' : 'triplet8th';
        mb.tripletFeel = next;
      });
    },

    setBarSectionTitle: (title) => {
      commitMutation((draft, safeCursor) => {
        const mb = draft.masterBars[safeCursor.barIndex];
        if (!mb) return;
        mb.sectionTitle = title?.trim() || undefined;
      });
    },

    toggleTechniqueAtCursor: (tech) => {
      commitMutation((draft, safeCursor) => {
        const beat = getBeatAt(draft, safeCursor);
        if (!beat) return;

        let targetNote: EditableNote | undefined = beat.notes.find(
          (n) => n.string === safeCursor.stringNumber
        );

        // If deadNote is pressed on an empty string, create a dead note directly!
        if (!targetNote && tech === 'deadNote') {
          beat.isRest = false;
          beat.isBlank = false;
          targetNote = {
            string: safeCursor.stringNumber,
            fret: 0,
            techniques: { deadNote: true },
          };
          beat.notes.push(targetNote);
          beat.notes.sort((a, b) => a.string - b.string);
          return;
        }

        // Fall back to first note in chord if cursor is on another string
        if (!targetNote && beat.notes.length > 0) {
          targetNote = beat.notes[0];
        }
        if (!targetNote) return;

        const t: NoteTechniques = targetNote.techniques;
        switch (tech) {
          case 'hammerPull':
            t.hammerPull = !t.hammerPull;
            break;
          case 'bend':
            t.bend = nextBend(t.bend);
            break;
          case 'slide': {
            const nextSlide = !t.slide;
            t.slide = nextSlide;
            t.slideType = nextSlide ? 'legato' : 'none';
            break;
          }
          case 'palmMute':
            t.palmMute = !t.palmMute;
            break;
          case 'vibrato':
            t.vibrato = !t.vibrato;
            if (t.vibrato) t.wideVibrato = false;
            break;
          case 'wideVibrato':
            t.wideVibrato = !t.wideVibrato;
            if (t.wideVibrato) t.vibrato = false;
            break;
          case 'naturalHarmonic': {
            const nextH: HarmonicPreset =
              t.harmonic === 'natural' ? 'none' : 'natural';
            t.harmonic = nextH;
            break;
          }
          case 'artificialHarmonic': {
            const nextH: HarmonicPreset =
              t.harmonic === 'artificial' ? 'none' : 'artificial';
            t.harmonic = nextH;
            break;
          }
          case 'pinchHarmonic': {
            const nextH: HarmonicPreset =
              t.harmonic === 'pinch' ? 'none' : 'pinch';
            t.harmonic = nextH;
            break;
          }
          case 'tapHarmonic': {
            const nextH: HarmonicPreset =
              t.harmonic === 'tap' ? 'none' : 'tap';
            t.harmonic = nextH;
            break;
          }
          case 'deadNote':
            t.deadNote = !t.deadNote;
            break;
          case 'ghostNote':
            t.ghostNote = !t.ghostNote;
            break;
          case 'letRing':
            t.letRing = !t.letRing;
            break;
          case 'accent':
            t.accent = !t.accent;
            if (t.accent) t.heavyAccent = false;
            break;
          case 'heavyAccent':
            t.heavyAccent = !t.heavyAccent;
            if (t.heavyAccent) t.accent = false;
            break;
          case 'staccato':
            t.staccato = !t.staccato;
            break;
          case 'tied':
            t.tied = !t.tied;
            break;
          case 'trill':
            t.trill = !t.trill;
            break;
        }
      });
    },

    insertBeatAfterCursor: () => {
      const duration = get().activeDuration;
      commitMutation((draft, safeCursor) => {
        const bar = draft.tracks[safeCursor.trackIndex]?.bars[safeCursor.barIndex];
        if (!bar) return;
        const insertIdx = safeCursor.beatIndex + 1;
        bar.beats.splice(insertIdx, 0, {
          duration,
          isRest: true,
          isBlank: true,
          notes: [],
        });
        return { ...safeCursor, beatIndex: insertIdx };
      });
    },

    addBarAfterCursor: () => {
      commitMutation((draft, safeCursor) => {
        const insertIdx = safeCursor.barIndex + 1;
        const currentMb = draft.masterBars[safeCursor.barIndex];
        const nextMb = createInheritedMasterBar(currentMb);

        draft.masterBars.splice(insertIdx, 0, nextMb);
        syncSystemsLayoutOnBarInsert(draft, insertIdx);
        for (const track of draft.tracks) {
          track.bars.splice(
            insertIdx,
            0,
            createEmptyBar(
              nextMb.timeSigNumerator,
              nextMb.timeSigDenominator === 8 ? 8 : 4
            )
          );
        }

        return { ...safeCursor, barIndex: insertIdx, beatIndex: 0 };
      });
    },

    insertBarBeforeCursor: () => {
      commitMutation((draft, safeCursor) => {
        const insertIdx = safeCursor.barIndex;
        const currentMb = draft.masterBars[safeCursor.barIndex];
        const nextMb = createInheritedMasterBar(currentMb);

        draft.masterBars.splice(insertIdx, 0, nextMb);
        syncSystemsLayoutOnBarInsert(draft, insertIdx);
        for (const track of draft.tracks) {
          track.bars.splice(
            insertIdx,
            0,
            createEmptyBar(
              nextMb.timeSigNumerator,
              nextMb.timeSigDenominator === 8 ? 8 : 4
            )
          );
        }

        return { ...safeCursor, barIndex: insertIdx, beatIndex: 0 };
      });
    },

    clearCurrentBar: () => {
      commitMutation((draft, safeCursor) => {
        const track = draft.tracks[safeCursor.trackIndex];
        if (!track || !track.bars[safeCursor.barIndex]) return;
        const mb = draft.masterBars[safeCursor.barIndex];
        track.bars[safeCursor.barIndex] = createEmptyBar(
          mb?.timeSigNumerator ?? 4,
          mb?.timeSigDenominator === 8 ? 8 : 4
        );
        return { ...safeCursor, beatIndex: 0 };
      });
    },

    deleteCurrentBar: () => {
      commitMutation((draft, safeCursor) => {
        if (draft.masterBars.length <= 1) return;
        draft.masterBars.splice(safeCursor.barIndex, 1);
        syncSystemsLayoutOnBarDelete(draft, safeCursor.barIndex);
        for (const track of draft.tracks) {
          track.bars.splice(safeCursor.barIndex, 1);
        }
        return {
          ...safeCursor,
          barIndex: Math.max(0, safeCursor.barIndex - 1),
          beatIndex: 0,
        };
      });
    },

    setCurrentBarTimeSignature: (numerator, denominator) => {
      commitMutation((draft, safeCursor) => {
        const mb = draft.masterBars[safeCursor.barIndex];
        if (!mb) return;
        mb.timeSigNumerator = numerator;
        mb.timeSigDenominator = denominator;
      });
    },

    findNextInvalidBarIndex: () => {
      const state = get();
      if (!state.document) return null;
      const track = state.document.tracks[state.cursor.trackIndex];
      if (!track) return null;
      const total = track.bars.length;
      for (let offset = 1; offset <= total; offset++) {
        const idx = (state.cursor.barIndex + offset) % total;
        const fill = getBarFillInfo(track.bars[idx], state.document.masterBars[idx]);
        if (fill.status === 'incomplete' || fill.status === 'overflow') {
          return idx;
        }
      }
      return null;
    },

    addTrack: (presetId, customName, customTuningId) => {
      let createdIndex: number | null = null;
      commitMutation((draft, safeCursor) => {
        const barCount = Math.max(1, draft.masterBars.length);
        const newTrack = createTrackFromPreset(
          presetId,
          barCount,
          customName,
          customTuningId
        );
        draft.tracks.push(newTrack);
        createdIndex = draft.tracks.length - 1;
        return {
          trackIndex: createdIndex,
          barIndex: safeCursor.barIndex,
          beatIndex: 0,
          stringNumber: 1,
        };
      });
      return createdIndex;
    },

    updateTrackTuning: (trackIndex, tunings) => {
      commitMutation((draft, safeCursor) => {
        const track = draft.tracks[trackIndex];
        if (!track || track.isPercussion) return;
        track.tuning = [...tunings];
        track.stringCount = tunings.length;
        // Clamp any notes on removed strings
        for (const bar of track.bars) {
          for (const beat of bar.beats) {
            beat.notes = beat.notes.filter((n) => n.string <= track.stringCount);
            if (beat.notes.length === 0) beat.isRest = true;
          }
        }
        return safeCursor;
      });
    },

    updateTrackProperties: (trackIndex, fields) => {
      commitMutation((draft, safeCursor) => {
        const track = draft.tracks[trackIndex];
        if (!track) return;
        if (fields.name !== undefined) track.name = fields.name;
        if (fields.shortName !== undefined) track.shortName = fields.shortName;
        if (fields.gmProgram !== undefined) track.gmProgram = fields.gmProgram;
        if (fields.capo !== undefined) {
          track.capo = Math.max(0, Math.min(12, Math.round(fields.capo)));
        }
        if (fields.showStandardNotation !== undefined) {
          track.showStandardNotation = fields.showStandardNotation;
        }
        if (fields.showTablature !== undefined) {
          track.showTablature = fields.showTablature;
        }
        if (fields.autoLetRing !== undefined) {
          track.autoLetRing = fields.autoLetRing;
        }
        return safeCursor;
      });
    },

    updateScoreMetadata: (fields) => {
      commitMutation((draft) => {
        if (fields.title !== undefined) draft.title = fields.title;
        if (fields.subtitle !== undefined) draft.subtitle = fields.subtitle;
        if (fields.artist !== undefined) draft.artist = fields.artist;
        if (fields.tempo !== undefined) {
          draft.tempo = Math.max(30, Math.min(300, Math.round(fields.tempo)));
        }
      });
    },

    undo: () => {
      const state = get();
      if (state.past.length === 0 || !state.document) return;
      const previous = state.past[state.past.length - 1];
      const nextPast = state.past.slice(0, -1);
      const nextFuture = [cloneEditableScore(state.document), ...state.future].slice(
        0,
        MAX_HISTORY
      );
      const nextCursor = clampCursor(previous, state.cursor);
      set({
        document: previous,
        cursor: nextCursor,
        past: nextPast,
        future: nextFuture,
        fretBuffer: null,
      });
      state.onDocumentMutated?.(previous);
    },

    redo: () => {
      const state = get();
      if (state.future.length === 0 || !state.document) return;
      const next = state.future[0];
      const nextFuture = state.future.slice(1);
      const nextPast = [...state.past, cloneEditableScore(state.document)].slice(
        -MAX_HISTORY
      );
      const nextCursor = clampCursor(next, state.cursor);
      set({
        document: next,
        cursor: nextCursor,
        past: nextPast,
        future: nextFuture,
        fretBuffer: null,
      });
      state.onDocumentMutated?.(next);
    },
  };
});

