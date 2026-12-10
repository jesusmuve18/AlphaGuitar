import * as alphaTab from '@coderline/alphatab';
import {
  normalizeSelection,
  useEditorStore,
  type EditCursor,
  type EditSelection,
} from '../../store/useEditorStore';
import { useMixerStore } from '../../store/useMixerStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useScoreStore } from '../../store/useScoreStore';
import type {
  ScoreLayoutMode,
  SheetTheme,
  TrackMetadata,
} from '../../types/music';
import { audioEffectsEngine } from '../audio/audioEffectsEngine';
import { sanitizeDeadNotesInMidiFile } from '../audio/deadNoteMidiSanitizer';
import { formatMidiTuning, getGmInstrumentName } from '../audio/gmInstruments';
import {
  fetchNormalizedSoundFont,
  normalizeSoundFontForAlphaSynth,
  resolveDefaultSoundFont,
} from '../audio/soundFontLoader';
import { saveRecentScore } from '../storage/db';
import { getBarFillInfo, type BarFillStatus } from './barDuration';
import {
  formatChordName,
  type ChordNotationSystem,
} from './chordNotation';
import { DEMO_SCORE_ALPHATEX } from './demoScore';
import {
  exportAsAlphaTex,
  exportAsGp7,
  exportAsMidi,
  exportAsPdf,
} from './exporters';
import {
  BASE_NOTATION_SCALE,
  BASE_PAGE_SHEET_WIDTH,
  CHORD_FRET_NUMBER_FONT_MARKER,
  computeFolioPagination,
  enhanceChordDiagramDotsInElement,
  getScaledAlphaTabPadding,
  type PageFolioSlice,
  type SystemVerticalSpan,
} from './pageLayout';
import { scoreFromAlphaTab, scoreToAlphaTex } from './scoreConverter';
import type { EditableScore } from './scoreModel';

export { BASE_NOTATION_SCALE, BASE_PAGE_SHEET_WIDTH, type PageFolioSlice };

export interface EditCursorRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EditCursorOverlay {
  primary: EditCursorRect;
  shadow: EditCursorRect | null;
}

export interface InvalidBarRect {
  barIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  status: Extract<BarFillStatus, 'incomplete' | 'overflow'>;
  displayText: string;
}

export interface EditSelectionRect {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DesignSystemHandle {
  systemIndex: number;
  barCount: number;
  firstBarIndex: number;
  lastBarIndex: number;
  rightX: number;
  topY: number;
  bottomY: number;
  centerY: number;
  canAddBar: boolean;
  canRemoveBar: boolean;
}

export interface DesignBarDividerHandle {
  key: string;
  systemIndex: number;
  leftBarIndex: number;
  /** null for the tail handle on the very last bar of the song */
  rightBarIndex: number | null;
  isTailHandle?: boolean;
  handleX: number;
  topY: number;
  bottomY: number;
  leftStartX: number;
  rightEndX: number;
}

export interface DesignDragSnapshot {
  divider: DesignBarDividerHandle;
  counts: number[];
  baseScales: Map<number, number>;
  initialBarWidth: number;
}

export interface DesignModeLayout {
  systems: DesignSystemHandle[];
  dividers: DesignBarDividerHandle[];
  hasCustomLayout: boolean;
}

const TRACK_ACCENT_PALETTE = [
  '#c084fc', // pastel purple
  '#f472b6', // pastel pink
  '#60a5fa', // sky blue
  '#34d399', // mint emerald
  '#fbbf24', // soft amber
  '#a78bfa', // lavender
  '#2dd4bf', // teal
  '#fb7185', // rose
];

const UNFOCUSED_VOLUME_FACTOR = 0.28;

const UI_FONT_FAMILIES = [
  'Inter',
  '-apple-system',
  'BlinkMacSystemFont',
  'Segoe UI',
  'sans-serif',
];

export function applyThemeResources(
  settings: alphaTab.Settings,
  theme: SheetTheme
): void {
  const res = settings.display.resources;

  // Use modern Inter typography calibrated for standard A4 folio readability (at BASE_NOTATION_SCALE = 0.75)
  const Font = alphaTab.model.Font;
  const NE = alphaTab.NotationElement;
  const Regular = alphaTab.model.FontStyle.Plain;
  const Italic = alphaTab.model.FontStyle.Italic;
  const NormalWeight = alphaTab.model.FontWeight.Regular;
  const BoldWeight = alphaTab.model.FontWeight.Bold;

  // Song header: Guitar Pro 8 proportions with bold title & regular artist
  res.elementFonts.set(
    NE.ScoreTitle,
    Font.withFamilyList(UI_FONT_FAMILIES, 48, Regular, BoldWeight)
  );
  res.elementFonts.set(
    NE.ScoreSubTitle,
    Font.withFamilyList(UI_FONT_FAMILIES, 22, Regular, NormalWeight)
  );
  res.elementFonts.set(
    NE.ScoreArtist,
    Font.withFamilyList(UI_FONT_FAMILIES, 23, Regular, NormalWeight)
  );
  res.elementFonts.set(
    NE.ScoreAlbum,
    Font.withFamilyList(UI_FONT_FAMILIES, 20, Regular, NormalWeight)
  );
  res.elementFonts.set(
    NE.ScoreWords,
    Font.withFamilyList(UI_FONT_FAMILIES, 18, Regular, NormalWeight)
  );
  res.elementFonts.set(
    NE.ScoreMusic,
    Font.withFamilyList(UI_FONT_FAMILIES, 18, Regular, NormalWeight)
  );
  res.elementFonts.set(
    NE.ScoreWordsAndMusic,
    Font.withFamilyList(UI_FONT_FAMILIES, 18, Regular, NormalWeight)
  );
  res.elementFonts.set(
    NE.ScoreCopyright,
    Font.withFamilyList(UI_FONT_FAMILIES, 16, Regular, NormalWeight)
  );

  // Staff labels, bar numbers, tuning & markers / tempo
  res.elementFonts.set(
    NE.GuitarTuning,
    Font.withFamilyList(UI_FONT_FAMILIES, 16.5, Regular, NormalWeight)
  );
  res.elementFonts.set(
    NE.TrackNames,
    Font.withFamilyList(UI_FONT_FAMILIES, 15.5, Regular, NormalWeight)
  );
  res.elementFonts.set(
    NE.EffectMarker,
    Font.withFamilyList(UI_FONT_FAMILIES, 18, Regular, BoldWeight)
  );
  res.elementFonts.set(
    NE.BarNumber,
    Font.withFamilyList(UI_FONT_FAMILIES, 14.5, Regular, NormalWeight)
  );

  // Chords & chord diagrams (upright, bold & legible on A4 folio)
  res.elementFonts.set(
    NE.EffectChordNames,
    Font.withFamilyList(UI_FONT_FAMILIES, 19, Regular, BoldWeight)
  );
  res.elementFonts.set(
    NE.ChordDiagrams,
    Font.withFamilyList(UI_FONT_FAMILIES, 17, Regular, BoldWeight)
  );
  res.elementFonts.set(
    NE.ChordDiagramFretboardNumbers,
    Font.withFamilyList(
      [CHORD_FRET_NUMBER_FONT_MARKER, ...UI_FONT_FAMILIES],
      15,
      Regular,
      NormalWeight
    )
  );

  // Musical annotations, capo, lyrics, techniques & repeats
  const annotationFont = Font.withFamilyList(
    UI_FONT_FAMILIES,
    17,
    Regular,
    NormalWeight
  );
  const effectItalicFont = Font.withFamilyList(
    UI_FONT_FAMILIES,
    15.5,
    Italic,
    NormalWeight
  );
  const compactLabelFont = Font.withFamilyList(
    UI_FONT_FAMILIES,
    15,
    Regular,
    NormalWeight
  );

  res.elementFonts.set(NE.EffectCapo, annotationFont);
  res.elementFonts.set(NE.EffectText, annotationFont);
  res.elementFonts.set(NE.EffectLyrics, annotationFont);
  res.elementFonts.set(NE.EffectDirections, annotationFont);
  res.elementFonts.set(NE.EffectAlternateEndings, annotationFont);
  res.elementFonts.set(NE.EffectFreeTime, annotationFont);
  res.elementFonts.set(NE.EffectBeatTimer, compactLabelFont);
  res.elementFonts.set(NE.EffectFingering, compactLabelFont);
  res.elementFonts.set(NE.RepeatCount, compactLabelFont);
  res.elementFonts.set(NE.ScoreBendSlur, compactLabelFont);
  res.elementFonts.set(NE.EffectHammerOnPullOffText, compactLabelFont);
  res.elementFonts.set(NE.EffectSlideText, compactLabelFont);
  res.elementFonts.set(NE.EffectPalmMute, effectItalicFont);
  res.elementFonts.set(NE.EffectLetRing, effectItalicFont);
  res.elementFonts.set(NE.EffectTap, effectItalicFont);
  res.elementFonts.set(NE.EffectHarmonics, effectItalicFont);
  res.elementFonts.set(NE.EffectPickSlide, effectItalicFont);
  res.elementFonts.set(NE.EffectRasgueado, effectItalicFont);
  res.elementFonts.set(NE.EffectWhammyBar, effectItalicFont);
  res.elementFonts.set(NE.EffectBeatBarre, effectItalicFont);
  res.elementFonts.set(NE.EffectTripletFeel, compactLabelFont);

  // Tablature fret numbers & spacing (standard A4 folio legibility without vertical collisions)
  res.engravingSettings.tabLineSpacing = 15;
  res.tablatureFont = Font.withFamilyList(
    UI_FONT_FAMILIES,
    15.5,
    Regular,
    BoldWeight
  );
  res.graceFont = Font.withFamilyList(
    UI_FONT_FAMILIES,
    12,
    Regular,
    BoldWeight
  );

  // Larger, cleaner chord diagram grid geometry matching enlarged vector dots
  res.engravingSettings.chordDiagramStringSpacing = 12;
  res.engravingSettings.chordDiagramFretSpacing = 14;
  res.engravingSettings.chordDiagramPaddingX = 10;
  res.engravingSettings.chordDiagramPaddingY = 4;
  res.engravingSettings.chordDiagramNutHeight = 3.5;
  res.engravingSettings.chordDiagramFretHeight = 1.2;
  res.engravingSettings.chordDiagramLineWidth = 1.2;

  if (theme === 'dark') {
    res.staffLineColor = new alphaTab.model.Color(82, 96, 118, 255);
    res.barSeparatorColor = new alphaTab.model.Color(196, 206, 222, 255);
    res.barNumberColor = new alphaTab.model.Color(168, 180, 198, 235);
    res.mainGlyphColor = new alphaTab.model.Color(241, 245, 249, 255);
    res.secondaryGlyphColor = new alphaTab.model.Color(148, 163, 184, 255);
    res.scoreInfoColor = new alphaTab.model.Color(226, 232, 240, 255);
  } else {
    res.staffLineColor = new alphaTab.model.Color(135, 145, 160, 255);
    res.barSeparatorColor = new alphaTab.model.Color(17, 24, 39, 255);
    res.barNumberColor = new alphaTab.model.Color(75, 85, 99, 255);
    res.mainGlyphColor = new alphaTab.model.Color(15, 23, 42, 255);
    res.secondaryGlyphColor = new alphaTab.model.Color(55, 65, 81, 255);
    res.scoreInfoColor = new alphaTab.model.Color(15, 23, 42, 255);
  }
}

/**
 * Applies the unified clean Guitar Pro 8 folio stylesheet to every loaded,
 * created, edited, and PDF-exported score:
 * - Separate barlines for standard notation vs TAB (`extendBarLines = false`)
 * - No bulky left curly accolade bracket (`BracketExtendMode.NoBrackets`)
 * - Hide noisy default dynamics between staves (`hideDynamics = true`)
 * - Number every bar cleanly (`BarNumberDisplay.AllBars`)
 * - Chord diagrams neatly above the score (`globalDisplayChordDiagramsOnTop = true`)
 */
export function applyDefaultScoreStylesheet(
  score: alphaTab.model.Score,
  hasExplicitDynamics = false
): void {
  score.stylesheet.extendBarLines = false;
  score.stylesheet.bracketExtendMode =
    alphaTab.model.BracketExtendMode.NoBrackets;
  score.stylesheet.hideDynamics = !hasExplicitDynamics;
  score.stylesheet.barNumberDisplay = alphaTab.model.BarNumberDisplay.AllBars;
  score.stylesheet.globalDisplayChordDiagramsOnTop = true;
  score.stylesheet.globalDisplayChordDiagramsInScore = false;
}

/**
 * Formats every chord name on every staff of an alphaTab Score into the active
 * notation system (`C D E` American vs `Do Re Mi` Latin). Updates both the header
 * chord diagrams and every beat chord label across the entire tablature & PDF.
 */
export function applyChordNotationToScore(
  score: alphaTab.model.Score,
  notation: ChordNotationSystem
): void {
  for (const track of score.tracks) {
    for (const staff of track.staves) {
      if (!staff.chords) continue;
      for (const [, chord] of staff.chords) {
        if (chord?.name) {
          chord.name = formatChordName(chord.name, notation);
        }
      }
    }
  }
}

class AlphaTabBridge {
  private api: alphaTab.AlphaTabApi | null = null;
  private renderElement: HTMLElement | null = null;
  private scrollElement: HTMLElement | null = null;
  private lastCenteredLineY: number | null = null;
  private mountGeneration = 0;
  private soundFontLoadGeneration = 0;
  private pendingFileName = 'Midnight Riff (Demo)';
  private pendingSourceType: 'file' | 'demo' = 'demo';
  private lastPositionEmitMs = 0;
  private lastActiveBeatIds = new Set<number>();

  // Interactive edit render preservation
  private isInternalEditRender = false;
  private isAwaitingBounds = false;
  private preservedTrackIndices: number[] | null = null;
  private preservedScrollTop: number | null = null;
  private renderListeners = new Set<() => void>();
  private pendingInitialLoad: (() => void) | null = null;
  private isShiftHeld = false;
  private isDraggingEditSelection = false;
  private hasDraggedEditSelection = false;
  private dragAnchorTrack = 0;
  private dragAnchorBar = 0;
  private dragAnchorBeat = 0;
  private lastMouseDownRelY: number | null = null;
  private lastExactEditClickMs = 0;
  private shiftListenersCleanup: (() => void) | null = null;
  private editModeUnsubscribe: (() => void) | null = null;
  private paginatedBoundsLookups = new WeakSet<object>();
  private cachedPageFolios: PageFolioSlice[] = [];
  private chordDiagramObserver: MutationObserver | null = null;

  scheduleOnReady(action: () => void): void {
    if (this.api) {
      action();
    } else {
      this.pendingInitialLoad = action;
    }
  }

  onRenderFinished(listener: () => void): () => void {
    this.renderListeners.add(listener);
    return () => {
      this.renderListeners.delete(listener);
    };
  }

  async mount(renderElement: HTMLElement, scrollElement: HTMLElement): Promise<void> {
    this.destroy();
    const currentGen = ++this.mountGeneration;

    const scoreState = useScoreStore.getState();
    const playerState = usePlayerStore.getState();
    const defaultSf = await resolveDefaultSoundFont();

    // Abort if unmounted or re-mounted (e.g. React StrictMode) while awaiting
    if (currentGen !== this.mountGeneration) {
      return;
    }

    this.renderElement = renderElement;
    this.scrollElement = scrollElement;
    this.lastCenteredLineY = null;
    this.cachedPageFolios = [];

    scoreState.setSoundFont(defaultSf);

    const settings = new alphaTab.Settings();
    settings.core.fontDirectory = '/font/';
    settings.core.useWorkers = true;
    settings.core.includeNoteBounds = true;
    settings.core.enableLazyLoading = false;
    settings.display.layoutMode =
      scoreState.layoutMode === 'horizontal'
        ? alphaTab.LayoutMode.Horizontal
        : alphaTab.LayoutMode.Page;
    settings.display.scale = BASE_NOTATION_SCALE * scoreState.zoom;
    settings.display.stretchForce = 1.2;
    settings.display.padding = getScaledAlphaTabPadding(scoreState.zoom);
    applyThemeResources(settings, scoreState.sheetTheme);

    settings.player.enablePlayer = true;
    settings.player.playerMode = alphaTab.PlayerMode.EnabledSynthesizer;
    // Loaded programmatically via fetchNormalizedSoundFont so SF2/SF3 stereo samples work in AlphaSynth
    settings.player.soundFont = null;
    settings.player.enableCursor = true;
    settings.player.enableAnimatedBeatCursor = true;
    settings.player.enableUserInteraction = true;
    settings.player.enablePlaybackRangeSelection =
      !useEditorStore.getState().isEditMode;
    settings.player.scrollElement = scrollElement;
    // In Page mode we disable continuous scroll and center each system line-by-line
    settings.player.scrollMode =
      scoreState.layoutMode === 'horizontal'
        ? alphaTab.ScrollMode.Continuous
        : alphaTab.ScrollMode.Off;
    settings.player.scrollOffsetY = -96;
    settings.player.scrollSpeed = 250;

    const api = new alphaTab.AlphaTabApi(renderElement, settings);
    this.api = api;

    api.playbackSpeed = playerState.playbackSpeed;
    api.isLooping = playerState.isLooping;
    api.metronomeVolume = playerState.metronomeEnabled ? 1 : 0;
    api.countInVolume = playerState.countInEnabled ? 1 : 0;
    api.masterVolume = playerState.masterVolume;

    this.bindEvents(api);
    this.attachAudioEffectsHook(api);

    // Fetch, normalize stereo shdr headers for AlphaSynth, and load the default SoundFont
    void this.loadSoundFontByInfo(defaultSf);

    // Track Shift key & mouseup so both Shift+Click and pointer-drag select notes smoothly in Edit Mode
    const onShiftDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') this.isShiftHeld = true;
    };
    const onShiftUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') this.isShiftHeld = false;
    };
    const onWindowMouseUp = () => {
      this.isDraggingEditSelection = false;
      this.hasDraggedEditSelection = false;
    };
    const onWindowBlur = () => {
      this.isShiftHeld = false;
      this.isDraggingEditSelection = false;
      this.hasDraggedEditSelection = false;
    };
    const onRenderMouseDown = (e: MouseEvent) => {
      const rect = renderElement.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      this.lastMouseDownRelY = relY;

      const editor = useEditorStore.getState();
      if (!editor.isEditMode || e.button !== 0) return;

      const hit = this.hitTestEditPosition(relX, relY);
      if (!hit) return;

      this.lastExactEditClickMs = performance.now();
      this.isDraggingEditSelection = true;
      this.hasDraggedEditSelection = false;
      this.dragAnchorTrack = hit.trackIndex;
      this.dragAnchorBar = hit.barIndex;
      this.dragAnchorBeat = hit.beatIndex;
      editor.setCursor(
        {
          trackIndex: hit.trackIndex,
          barIndex: hit.barIndex,
          beatIndex: hit.beatIndex,
          stringNumber: hit.stringNumber,
          activeStaff: hit.activeStaff,
        },
        this.isShiftHeld
      );
    };

    const onRenderMouseMove = (e: MouseEvent) => {
      if (!this.isDraggingEditSelection) return;
      const editor = useEditorStore.getState();
      if (!editor.isEditMode) return;
      const rect = renderElement.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      const hit = this.hitTestEditPosition(relX, relY);
      if (!hit || hit.trackIndex !== this.dragAnchorTrack) return;

      if (
        !this.hasDraggedEditSelection &&
        hit.barIndex === this.dragAnchorBar &&
        hit.beatIndex === this.dragAnchorBeat
      ) {
        return;
      }
      this.hasDraggedEditSelection = true;
      editor.setCursor(
        {
          trackIndex: hit.trackIndex,
          barIndex: hit.barIndex,
          beatIndex: hit.beatIndex,
        },
        true
      );
    };

    renderElement.addEventListener('mousedown', onRenderMouseDown, { capture: true });
    window.addEventListener('mousemove', onRenderMouseMove);
    window.addEventListener('keydown', onShiftDown);
    window.addEventListener('keyup', onShiftUp);
    window.addEventListener('mouseup', onWindowMouseUp);
    window.addEventListener('blur', onWindowBlur);
    this.shiftListenersCleanup = () => {
      renderElement.removeEventListener('mousedown', onRenderMouseDown, { capture: true });
      window.removeEventListener('mousemove', onRenderMouseMove);
      window.removeEventListener('keydown', onShiftDown);
      window.removeEventListener('keyup', onShiftUp);
      window.removeEventListener('mouseup', onWindowMouseUp);
      window.removeEventListener('blur', onWindowBlur);
      this.isShiftHeld = false;
      this.isDraggingEditSelection = false;
      this.hasDraggedEditSelection = false;
      this.lastMouseDownRelY = null;
    };

    // Disable alphaTab's blue loop-range drag in Edit Mode so pointer drag selects beats for editing instead
    let prevEditMode = useEditorStore.getState().isEditMode;
    this.editModeUnsubscribe = useEditorStore.subscribe((state) => {
      if (state.isEditMode !== prevEditMode) {
        prevEditMode = state.isEditMode;
        if (this.api) {
          this.api.settings.player.enablePlaybackRangeSelection = !state.isEditMode;
        }
        if (!state.isEditMode) {
          this.isDraggingEditSelection = false;
          this.hasDraggedEditSelection = false;
        }
      }
    });

    useEditorStore.getState().registerMutatedHandler((doc) => {
      this.renderEditableDocument(doc);
    });

    // Execute pending action from Home Screen (file/template/example), or load built-in demo
    if (this.pendingInitialLoad) {
      const action = this.pendingInitialLoad;
      this.pendingInitialLoad = null;
      action();
    } else {
      this.loadDemoScore();
    }
  }

  private bindEvents(api: alphaTab.AlphaTabApi): void {
    api.renderStarted.on(() => {
      useScoreStore.getState().setRendering(true);
    });

    api.renderFinished.on(() => {
      useScoreStore.getState().setRendering(false);
      this.lastCenteredLineY = null;

      if (this.preservedScrollTop !== null && this.scrollElement) {
        this.scrollElement.scrollTop = this.preservedScrollTop;
        this.preservedScrollTop = null;
      }

      if (!this.isAwaitingBounds && api.boundsLookup) {
        for (const listener of this.renderListeners) {
          listener();
        }
      }
    });

    // In Web Worker mode, api.boundsLookup is only updated right before postRenderFinished
    api.postRenderFinished.on(() => {
      this.isAwaitingBounds = false;
      this.applyRealA4PaginationToRender();
      this.enhanceVisibleChordDiagrams();
      for (const listener of this.renderListeners) {
        listener();
      }
    });

    api.error.on((err) => {
      console.error('[alphaTab error]', err);
      this.isInternalEditRender = false;
      this.isAwaitingBounds = false;
      this.preservedTrackIndices = null;
      this.preservedScrollTop = null;
      useScoreStore
        .getState()
        .setErrorMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar o renderizar el archivo de tablatura.'
        );
    });

    api.soundFontLoad.on((e) => {
      if (e.total > 0) {
        const pct = Math.min(100, Math.round((e.loaded / e.total) * 100));
        useScoreStore.getState().setSoundFontLoadPercent(pct);
      }
    });

    api.soundFontLoaded.on(() => {
      useScoreStore.getState().setSoundFontLoadPercent(100);
    });

    api.playerReady.on(() => {
      usePlayerStore.getState().setReady(true);
      this.syncMixer();
    });

    api.midiLoad.on((midiFile) => {
      if (api.score) {
        sanitizeDeadNotesInMidiFile(api.score, api.tickCache, midiFile);
      }
    });

    api.scoreLoaded.on((score) => {
      const tracks: TrackMetadata[] = score.tracks.map((track, idx) => {
        const firstStaff = track.staves[0];
        const isPercussion =
          Boolean(firstStaff?.isPercussion) ||
          track.playbackInfo.primaryChannel === 9;
        const tuningNotes = firstStaff?.stringTuning?.tunings;

        return {
          index: idx,
          name: track.name || `Track ${idx + 1}`,
          shortName: track.shortName || `T${idx + 1}`,
          instrumentName: getGmInstrumentName(
            track.playbackInfo.program,
            isPercussion
          ),
          channel: track.playbackInfo.primaryChannel,
          program: track.playbackInfo.program,
          isPercussion,
          tuningLabel: formatMidiTuning(tuningNotes, isPercussion),
          color: TRACK_ACCENT_PALETTE[idx % TRACK_ACCENT_PALETTE.length],
          defaultVolume: Math.min(1, Math.max(0, track.playbackInfo.volume / 16)),
          defaultBalance: (track.playbackInfo.balance - 8) / 8,
        };
      });

      const barCount = score.masterBars.length;
      const baseTempo = score.tempo || 120;
      const wasInternalEdit = this.isInternalEditRender;
      this.isInternalEditRender = false;

      const prevSelected = this.preservedTrackIndices;
      this.preservedTrackIndices = null;

      useScoreStore.getState().setScoreLoaded(
        {
          title: score.title || this.pendingFileName,
          subtitle: score.subTitle || '',
          artist: score.artist || '',
          album: score.album || '',
          tempo: baseTempo,
          barCount,
          fileName: this.pendingFileName,
          sourceType: this.pendingSourceType,
        },
        tracks
      );

      if (wasInternalEdit) {
        // Keep user's active track view & mixer volumes when editing reactively
        const validSelected = (prevSelected ?? [0]).filter(
          (idx) => idx >= 0 && idx < tracks.length
        );
        const nextSelected = validSelected.length > 0 ? validSelected : [0];
        useScoreStore.getState().setSelectedTrackIndices(nextSelected);

        // Initialize any newly added track channel without wiping existing mixer channels
        const mixerState = useMixerStore.getState();
        const existingCount = Object.keys(mixerState.channels).length;
        if (existingCount !== tracks.length) {
          mixerState.initFromTracks(tracks);
        }
      } else {
        useMixerStore.getState().initFromTracks(tracks);
        usePlayerStore.getState().resetPlayback();
        // Hydrate editable score model so ANY loaded .gp / .gp5 / .gpx / .tex can be edited!
        useEditorStore.getState().hydrateFromScore(scoreFromAlphaTab(score), false);
      }

      usePlayerStore.getState().setBaseTempo(baseTempo);
      usePlayerStore.getState().setBarInfo(
        wasInternalEdit
          ? Math.min(useEditorStore.getState().cursor.barIndex + 1, barCount)
          : 1,
        barCount
      );

      const playerState = usePlayerStore.getState();
      api.playbackSpeed = playerState.playbackSpeed;
      api.isLooping = playerState.isLooping;
      api.metronomeVolume = playerState.metronomeEnabled ? 1 : 0;
      api.countInVolume = playerState.countInEnabled ? 1 : 0;
      api.masterVolume = playerState.masterVolume;
      if (!wasInternalEdit) {
        api.playbackRange = null;
      }

      this.syncMixer();
    });

    api.beatMouseDown.on((beat) => {
      // Skip if our pixel-exact Edit Mode hit test already handled this click (prevents neighbor-string snapping!)
      if (performance.now() - this.lastExactEditClickMs < 40) return;
      const editor = useEditorStore.getState();
      if (!editor.isEditMode || !beat) return;
      const trackIndex = beat.voice.bar.staff.track.index;
      const barIndex = beat.voice.bar.index;
      const beatIndex = beat.index;
      const activeStaff = this.detectClickedStaff(beat);
      this.isDraggingEditSelection = true;
      this.hasDraggedEditSelection = false;
      this.dragAnchorTrack = trackIndex;
      this.dragAnchorBar = barIndex;
      this.dragAnchorBeat = beatIndex;
      editor.setCursor(
        { trackIndex, barIndex, beatIndex, ...(activeStaff ? { activeStaff } : {}) },
        this.isShiftHeld
      );
    });

    api.beatMouseMove.on((beat) => {
      if (!this.isDraggingEditSelection || !beat) return;
      const editor = useEditorStore.getState();
      if (!editor.isEditMode) return;
      const trackIndex = beat.voice.bar.staff.track.index;
      if (trackIndex !== this.dragAnchorTrack) return;
      const barIndex = beat.voice.bar.index;
      const beatIndex = beat.index;
      if (
        !this.hasDraggedEditSelection &&
        barIndex === this.dragAnchorBar &&
        beatIndex === this.dragAnchorBeat
      ) {
        return;
      }
      this.hasDraggedEditSelection = true;
      editor.setCursor({ trackIndex, barIndex, beatIndex }, true);
    });

    api.beatMouseUp.on(() => {
      this.isDraggingEditSelection = false;
      this.hasDraggedEditSelection = false;
    });

    api.noteMouseDown.on((note) => {
      // Skip if our pixel-exact Edit Mode hit test already handled this exact string/beat click
      if (performance.now() - this.lastExactEditClickMs < 40) return;
      const editor = useEditorStore.getState();
      if (!editor.isEditMode || !note) return;
      const track = note.beat.voice.bar.staff.track;
      const trackIndex = track.index;
      const barIndex = note.beat.voice.bar.index;
      const beatIndex = note.beat.index;
      const editableTrack = editor.document?.tracks[trackIndex];
      const stringCount = editableTrack?.stringCount ?? 6;
      const tabString = editableTrack?.isPercussion
        ? editor.cursor.stringNumber
        : Math.max(1, Math.min(stringCount, stringCount - note.string + 1));
      const activeStaff = this.detectClickedStaff(note.beat);

      editor.setCursor(
        {
          trackIndex,
          barIndex,
          beatIndex,
          stringNumber: tabString,
          ...(activeStaff ? { activeStaff } : {}),
        },
        this.isShiftHeld || this.hasDraggedEditSelection
      );
    });

    api.playerStateChanged.on((e) => {
      // PlayerState.Playing === 1
      const playing = e.state === 1;
      usePlayerStore.getState().setPlaying(playing);
      if (!playing) {
        this.lastActiveBeatIds.clear();
        audioEffectsEngine.resetSynthChoke();
      }
    });

    api.activeBeatsChanged.on((args) => {
      if (!args?.activeBeats || !usePlayerStore.getState().isPlaying) return;
      const mixer = useMixerStore.getState();
      const anySolo = Object.values(mixer.channels).some((c) => c.isSolo);
      const masterVol = usePlayerStore.getState().masterVolume;
      const audibleTrackCount =
        api.score?.tracks.reduce((count, t) => {
          const trackCh = mixer.channels[t.index];
          if (trackCh?.isMuted) return count;
          if (anySolo && !trackCh?.isSolo) return count;
          return count + 1;
        }, 0) ?? 1;
      const canUseMasterSynthChoke = audibleTrackCount <= 1;

      const currentIds = new Set<number>();
      for (const beat of args.activeBeats) {
        currentIds.add(beat.id);
        if (this.lastActiveBeatIds.has(beat.id)) continue;

        const track = beat.voice?.bar?.staff?.track;
        if (!track) continue;
        const ch = mixer.channels[track.index];
        if (ch?.isMuted) continue;
        if (anySolo && !ch?.isSolo) continue;

        const trackGain = (ch ? ch.volume : 0.85) * masterVol;
        const dynVelocity = Math.min(1.2, Math.max(0.35, trackGain));
        const hasGolpe =
          beat.golpe === alphaTab.model.GolpeType.Thumb ||
          beat.golpe === alphaTab.model.GolpeType.Finger;

        // 1. Golpe de pulgar / dedo en la tapa (GP8 GolpeType: 1 = Thumb, 2 = Finger)
        if (beat.golpe === alphaTab.model.GolpeType.Thumb) {
          audioEffectsEngine.triggerPercussiveHit('golpe-thumb', dynVelocity);
        } else if (beat.golpe === alphaTab.model.GolpeType.Finger) {
          audioEffectsEngine.triggerPercussiveHit('golpe-finger', dynVelocity);
        }

        // 2. Dead Slapped (X grande percusivo) & Guitar Dead Notes (x)
        if (beat.deadSlapped) {
          if (canUseMasterSynthChoke) {
            audioEffectsEngine.triggerSynthChoke(32);
          }
          audioEffectsEngine.triggerPercussiveHit('dead-slap', dynVelocity, {
            stringCount: 6,
            hasGolpe,
          });
        } else if (beat.slap) {
          audioEffectsEngine.triggerPercussiveHit('slap', dynVelocity * 0.85);
        } else if (beat.pop) {
          audioEffectsEngine.triggerPercussiveHit('pop', dynVelocity * 0.85);
        } else if (!beat.voice.bar.staff.isPercussion && beat.notes.length > 0) {
          const deadCount = beat.notes.filter((n) => n.isDead).length;
          if (deadCount > 0 && deadCount === beat.notes.length) {
            if (deadCount >= 2 && canUseMasterSynthChoke) {
              audioEffectsEngine.triggerSynthChoke(28);
            }
            audioEffectsEngine.triggerPercussiveHit('dead-note', dynVelocity, {
              stringCount: deadCount,
              hasGolpe,
            });
          } else if (deadCount > 0) {
            // Mixed beat (real notes + dead x): preserve ringing pitched notes
            audioEffectsEngine.triggerPercussiveHit('dead-note', dynVelocity * 0.65, {
              stringCount: deadCount,
              hasGolpe,
            });
          }
        }
      }
      this.lastActiveBeatIds = currentIds;
    });

    api.playerPositionChanged.on((e) => {
      const now = performance.now();
      // Throttle store updates to ~20Hz so React UI stays ultra-light while alphaTab cursor animates at 60Hz
      if (now - this.lastPositionEmitMs < 50 && e.currentTime < e.endTime) {
        return;
      }
      this.lastPositionEmitMs = now;
      usePlayerStore.getState().setPosition({
        currentTimeMs: e.currentTime,
        endTimeMs: e.endTime,
        currentTick: e.currentTick,
        endTick: e.endTick,
      });
    });

    api.playedBeatChanged.on((beat) => {
      if (!beat) return;
      const barIndex = beat.voice.bar.index + 1;
      const current = usePlayerStore.getState().currentBar;
      if (barIndex !== current) {
        usePlayerStore.getState().setBarInfo(barIndex);
      }

      if (useScoreStore.getState().layoutMode === 'page') {
        this.centerLineForBar(beat.voice.bar.index);
      }
    });

    api.playbackRangeChanged.on((e) => {
      const range = e.playbackRange;
      if (!range || !api.score) {
        usePlayerStore.getState().setPlaybackRange(null);
        return;
      }
      const { startBar, endBar } = this.ticksToBarRange(
        api.score,
        range.startTick,
        range.endTick
      );
      usePlayerStore.getState().setPlaybackRange({
        startTick: range.startTick,
        endTick: range.endTick,
        startBar,
        endBar,
      });
      if (!api.isLooping) {
        api.isLooping = true;
        usePlayerStore.getState().setLooping(true);
      }
    });
  }

  /**
   * Reactively updates the alphaTab canvas from the EditableScore model
   * while preserving scroll position, selected tracks, blank bars, and edit cursor.
   */
  renderEditableDocument(doc: EditableScore): void {
    if (!this.api) return;
    if (usePlayerStore.getState().isPlaying) {
      this.api.pause();
    }

    const currentSelected = useScoreStore.getState().selectedTrackIndices;
    const cursorTrack = useEditorStore.getState().cursor.trackIndex;
    const ensureTrackVisible = currentSelected.includes(cursorTrack)
      ? currentSelected
      : [cursorTrack];

    this.isInternalEditRender = true;
    this.isAwaitingBounds = true;
    this.preservedTrackIndices = ensureTrackVisible;
    this.preservedScrollTop = this.scrollElement?.scrollTop ?? null;
    this.pendingFileName = `${doc.title || 'Untitled'}.alphaTex`;
    this.pendingSourceType = 'file';

    const chordNotation = useScoreStore.getState().chordNotation;
    const tex = scoreToAlphaTex(doc, chordNotation);
    try {
      const importer = new alphaTab.importer.AlphaTexImporter();
      importer.initFromString(tex, this.api.settings);
      const parsedScore = importer.readScore();

      // Convert untouched blank placeholder beats to alphaTab empty beats (no rest glyphs),
      // and apply Auto Let Ring ("Dejar sonar automático") for tracks that enable it
      for (let tIdx = 0; tIdx < doc.tracks.length; tIdx++) {
        const editableTrack = doc.tracks[tIdx];
        const staff = parsedScore.tracks[tIdx]?.staves[0];
        if (!staff) continue;
        const applyAutoRing = Boolean(
          editableTrack.autoLetRing && !editableTrack.isPercussion
        );

        for (let bIdx = 0; bIdx < editableTrack.bars.length; bIdx++) {
          const editableBar = editableTrack.bars[bIdx];
          const voice = staff.bars[bIdx]?.voices[0];
          if (!voice) continue;

          for (let beatIdx = 0; beatIdx < editableBar.beats.length; beatIdx++) {
            const editableBeat = editableBar.beats[beatIdx];
            const atBeat = voice.beats[beatIdx];
            if (!atBeat) continue;
            if (editableBeat.isBlank) {
              atBeat.isEmpty = true;
              atBeat.notes = [];
            } else if (applyAutoRing && atBeat.notes && atBeat.notes.length > 0) {
              for (const n of atBeat.notes) {
                if (!n.isDead && !n.isPalmMute && !n.isStaccato) {
                  n.isLetRing = true;
                }
              }
            }
          }
        }
      }

      const anyAutoLetRing = doc.tracks.some((t) =>
        Boolean(t.autoLetRing && !t.isPercussion)
      );
      const anyManualLetRing = doc.tracks.some((t) =>
        t.bars.some((b) =>
          b.beats.some((bt) =>
            bt.notes.some((n) => Boolean(n.techniques.letRing))
          )
        )
      );
      const showLetRingGlyph = !anyAutoLetRing || anyManualLetRing;
      if (
        this.api.settings.notation.elements.get(
          alphaTab.NotationElement.EffectLetRing
        ) !== showLetRingGlyph
      ) {
        this.api.settings.notation.elements.set(
          alphaTab.NotationElement.EffectLetRing,
          showLetRingGlyph
        );
        this.api.updateSettings();
      }

      const hasExplicitDynamics = doc.tracks.some((t) =>
        t.bars.some((b) => b.beats.some((bt) => Boolean(bt.dynamic)))
      );
      applyDefaultScoreStylesheet(parsedScore, hasExplicitDynamics);
      applyChordNotationToScore(
        parsedScore,
        useScoreStore.getState().chordNotation
      );
      // Preserve GP8 Design Mode systemsLayout & per-bar displayScale on both score and single-track level
      const hasCustomLayout =
        (doc.systemsLayout && doc.systemsLayout.length > 0) ||
        doc.masterBars.some(
          (mb) => mb.displayScale !== undefined && Math.abs(mb.displayScale - 1) > 0.005
        );
      if (hasCustomLayout) {
        if (doc.systemsLayout && doc.systemsLayout.length > 0) {
          parsedScore.systemsLayout = [...doc.systemsLayout];
          const nonTrailingMax =
            doc.systemsLayout.length > 1
              ? Math.max(...doc.systemsLayout.slice(0, -1))
              : doc.systemsLayout[0];
          parsedScore.defaultSystemsLayout = Math.max(
            2,
            doc.defaultSystemsLayout ?? nonTrailingMax ?? 2
          );
          for (const t of parsedScore.tracks) {
            t.systemsLayout = [...doc.systemsLayout];
            t.defaultSystemsLayout = parsedScore.defaultSystemsLayout;
          }
        }
        for (let bIdx = 0; bIdx < doc.masterBars.length; bIdx++) {
          const scale = doc.masterBars[bIdx]?.displayScale;
          if (scale && parsedScore.masterBars[bIdx]) {
            parsedScore.masterBars[bIdx].displayScale = scale;
            for (const t of parsedScore.tracks) {
              for (const st of t.staves) {
                if (st.bars[bIdx]) st.bars[bIdx].displayScale = scale;
              }
            }
          }
        }
        if (
          this.api.settings.display.systemsLayoutMode !==
          alphaTab.SystemsLayoutMode.UseModelLayout
        ) {
          this.api.settings.display.systemsLayoutMode =
            alphaTab.SystemsLayoutMode.UseModelLayout;
          this.api.updateSettings();
        }
      }
      parsedScore.finish(this.api.settings);
      this.api.renderScore(parsedScore, ensureTrackVisible);
    } catch {
      // Fallback to direct alphaTex if importer encountered an edge case
      this.api.tex(tex);
    }
  }

  /**
   * Pixel-exact Edit Mode hit test on the rendered canvas:
   * - Works on ANY empty string line (never snaps to a fret number on an adjacent string!)
   * - Works on rests and completely blank bars (even when alphaTab's getBeatAtPos returns null)
   * - Detects whether the click landed on the Standard Notation staff ('score') or TAB ('tab')
   */
  private hitTestEditPosition(
    relX: number,
    relY: number
  ): {
    trackIndex: number;
    barIndex: number;
    beatIndex: number;
    stringNumber: number;
    activeStaff: 'tab' | 'score';
  } | null {
    if (!this.api?.score || !this.api.boundsLookup || this.isAwaitingBounds) {
      return null;
    }

    const staffSystems = this.api.boundsLookup.staffSystems ?? [];
    if (staffSystems.length === 0) return null;

    // 1. Find the staff system row containing relY (with generous 22px vertical tolerance)
    let matchedSys: (typeof staffSystems)[number] | null = null;
    let bestSysDist = Infinity;
    for (const sys of staffSystems) {
      const b = sys.realBounds ?? sys.visualBounds;
      if (!b) continue;
      if (relY >= b.y - 22 && relY <= b.y + b.h + 22) {
        const dist = Math.abs(relY - (b.y + b.h / 2));
        if (dist < bestSysDist) {
          bestSysDist = dist;
          matchedSys = sys;
        }
      }
    }
    if (!matchedSys || !matchedSys.bars || matchedSys.bars.length === 0) {
      return null;
    }

    // 2. Find the MasterBarBounds inside this system containing relX (or closest horizontally within tolerance)
    let matchedMb = matchedSys.bars[0];
    let bestMbDist = Infinity;
    for (const mb of matchedSys.bars) {
      const rb = mb.realBounds;
      if (relX >= rb.x && relX <= rb.x + rb.w) {
        matchedMb = mb;
        bestMbDist = 0;
        break;
      }
      const dx = relX < rb.x ? rb.x - relX : relX - (rb.x + rb.w);
      if (dx < bestMbDist) {
        bestMbDist = dx;
        matchedMb = mb;
      }
    }
    if (bestMbDist > 36) return null;

    const allBars = matchedMb.bars ?? [];
    if (allBars.length === 0) return null;

    // 3. Pick the track whose vertical staff group is closest to relY (supports multi-track view!)
    const barsByTrack = new Map<number, typeof allBars>();
    for (const bb of allBars) {
      const tIdx = bb.bar.staff.track.index;
      const list = barsByTrack.get(tIdx);
      if (list) list.push(bb);
      else barsByTrack.set(tIdx, [bb]);
    }

    let chosenTrackIndex = allBars[0].bar.staff.track.index;
    let chosenTrackBars = barsByTrack.get(chosenTrackIndex) ?? allBars;
    let bestTrackDist = Infinity;
    for (const [tIdx, list] of barsByTrack.entries()) {
      let minY = Infinity;
      let maxY = -Infinity;
      for (const bb of list) {
        minY = Math.min(minY, bb.realBounds.y);
        maxY = Math.max(maxY, bb.realBounds.y + bb.realBounds.h);
      }
      const dist =
        relY >= minY && relY <= maxY
          ? 0
          : relY < minY
            ? minY - relY
            : relY - maxY;
      if (dist < bestTrackDist) {
        bestTrackDist = dist;
        chosenTrackIndex = tIdx;
        chosenTrackBars = list;
      }
    }

    const barIndex = matchedMb.index;
    const editableTrack =
      useEditorStore.getState().document?.tracks[chosenTrackIndex];
    const stringCount = editableTrack?.stringCount ?? 6;
    const isPercussion = Boolean(editableTrack?.isPercussion);

    const hasBothStaves = chosenTrackBars.length >= 2;
    const scoreBarBounds = chosenTrackBars[0];
    const tabBarBounds = chosenTrackBars[chosenTrackBars.length - 1];

    let activeStaff: 'tab' | 'score' = 'tab';
    if (isPercussion || (editableTrack?.showStandardNotation && !editableTrack?.showTablature)) {
      activeStaff = 'score';
    } else if (hasBothStaves) {
      const splitY =
        (scoreBarBounds.realBounds.y +
          scoreBarBounds.realBounds.h +
          tabBarBounds.realBounds.y) /
        2;
      activeStaff = relY < splitY ? 'score' : 'tab';
    }

    // 4. Pick the closest beat horizontally inside this bar (works on notes, rests, AND blank bars!)
    const refBarBounds = activeStaff === 'score' ? scoreBarBounds : tabBarBounds;
    const beatsInBounds = refBarBounds.beats ?? [];
    let beatIndex = 0;
    let matchedBeatBounds: (typeof beatsInBounds)[number] | null = null;
    if (beatsInBounds.length > 0) {
      let bestBeatDist = Infinity;
      for (const beatBb of beatsInBounds) {
        const centerX = beatBb.onNotesX || beatBb.visualBounds.x + beatBb.visualBounds.w / 2;
        const dist = Math.abs(relX - centerX);
        if (dist < bestBeatDist) {
          bestBeatDist = dist;
          beatIndex = beatBb.beat.index;
          matchedBeatBounds = beatBb;
        }
      }
    }

    // 5. Compute exact string number:
    //    - On TAB staff: direct pixel mapping onto string lines (1..stringCount) — NEVER snaps to adjacent strings!
    //    - On Standard staff: snap to clicked notehead if directly on a note, else preserve current string
    let stringNumber = useEditorStore.getState().cursor.stringNumber;
    if (!isPercussion && activeStaff === 'tab') {
      const rb = tabBarBounds.realBounds;
      const stepY = stringCount > 1 ? rb.h / (stringCount - 1) : 1;
      const rawString = Math.round((relY - rb.y) / stepY) + 1;
      stringNumber = Math.max(1, Math.min(stringCount, rawString));
    } else if (!isPercussion && activeStaff === 'score' && matchedBeatBounds?.notes?.length) {
      let bestNoteDist = Infinity;
      for (const nb of matchedBeatBounds.notes) {
        const nh = nb.noteHeadBounds;
        const cy = nh.y + nh.h / 2;
        const dist = Math.abs(relY - cy);
        if (dist < bestNoteDist && dist <= 14) {
          bestNoteDist = dist;
          stringNumber = Math.max(
            1,
            Math.min(stringCount, stringCount - nb.note.string + 1)
          );
        }
      }
    }

    return {
      trackIndex: chosenTrackIndex,
      barIndex,
      beatIndex,
      stringNumber,
      activeStaff,
    };
  }

  /**
   * Determines whether the last mousedown occurred on the Standard Notation staff ('score')
   * or the Tablature staff ('tab') when both staves are rendered for the clicked beat.
   */
  private detectClickedStaff(beat: alphaTab.model.Beat): 'tab' | 'score' | null {
    if (this.lastMouseDownRelY === null || !this.api?.boundsLookup) return null;
    const bbs = this.api.boundsLookup.findBeats(beat);
    if (!bbs || bbs.length < 2) return null;
    const scoreRb = bbs[0].barBounds.realBounds;
    const tabRb = bbs[bbs.length - 1].barBounds.realBounds;
    const splitY = (scoreRb.y + scoreRb.h + tabRb.y) / 2;
    return this.lastMouseDownRelY < splitY ? 'score' : 'tab';
  }

  /**
   * Computes exact pixel coordinates (relative to renderElement) for BOTH:
   * - `primary`: the active Guitar Pro 8 edit cursor (on whichever staff holds focus: TAB or Standard Notation)
   * - `shadow`: the paired GP8 "shadow" cursor on the counterpart staff (standard staff when editing in TAB,
   *   or TAB staff when editing in standard notation).
   */
  getEditCursorOverlay(cursor: EditCursor): EditCursorOverlay | null {
    if (!this.api?.score || !this.api.boundsLookup || this.isAwaitingBounds) {
      return null;
    }

    const score = this.api.score;
    const track = score.tracks[cursor.trackIndex];
    const bar = track?.staves[0]?.bars[cursor.barIndex];
    const beat = bar?.voices[0]?.beats[cursor.beatIndex];
    if (!track || !bar || !beat) return null;

    const beatBoundsList = this.api.boundsLookup.findBeats(beat);
    if (!beatBoundsList || beatBoundsList.length === 0) return null;

    const editableTrack = useEditorStore.getState().document?.tracks[cursor.trackIndex];
    const stringCount = editableTrack?.stringCount ?? 6;
    const clampedString = Math.max(1, Math.min(stringCount, cursor.stringNumber));
    const zoom = BASE_NOTATION_SCALE * (useScoreStore.getState().zoom || 1);
    const targetAlphaTabString = editableTrack?.isPercussion
      ? clampedString
      : stringCount - clampedString + 1;

    const buildTabRect = (
      tabBeatBounds: (typeof beatBoundsList)[number]
    ): EditCursorRect => {
      const rb = tabBeatBounds.barBounds.realBounds;
      const stepY = stringCount > 1 ? rb.h / (stringCount - 1) : 0;
      const stringCenterY = rb.y + (clampedString - 1) * stepY;

      const matchedNote = tabBeatBounds.notes?.find(
        (nb) => nb.note.string === targetAlphaTabString
      );
      const centerX = matchedNote
        ? matchedNote.noteHeadBounds.x + matchedNote.noteHeadBounds.w / 2
        : tabBeatBounds.onNotesX > 0
          ? tabBeatBounds.onNotesX
          : tabBeatBounds.visualBounds.x + tabBeatBounds.visualBounds.w / 2;

      const boxW = matchedNote
        ? Math.max(20 * zoom, matchedNote.noteHeadBounds.w + 8)
        : Math.max(20 * zoom, 20);
      const boxH = matchedNote
        ? Math.max(19 * zoom, matchedNote.noteHeadBounds.h + 5)
        : Math.max(19 * zoom, 19);

      return {
        x: centerX - boxW / 2,
        y: stringCenterY - boxH / 2,
        width: boxW,
        height: boxH,
      };
    };

    const buildScoreRect = (
      scoreBeatBounds: (typeof beatBoundsList)[number]
    ): EditCursorRect => {
      const rb = scoreBeatBounds.barBounds.realBounds;
      const matchedNote = scoreBeatBounds.notes?.find(
        (nb) => nb.note.string === targetAlphaTabString
      );

      if (matchedNote) {
        const nh = matchedNote.noteHeadBounds;
        const boxW = Math.max(16 * zoom, nh.w + 6);
        const boxH = Math.max(16 * zoom, nh.h + 6);
        return {
          x: nh.x + nh.w / 2 - boxW / 2,
          y: nh.y + nh.h / 2 - boxH / 2,
          width: boxW,
          height: boxH,
        };
      }

      // No note on this string in the standard staff: align horizontally on the beat at middle staff height
      const boxW = Math.max(16 * zoom, 16);
      const boxH = Math.max(16 * zoom, 16);
      const scoreCenterX =
        scoreBeatBounds.onNotesX > 0
          ? scoreBeatBounds.onNotesX
          : scoreBeatBounds.visualBounds.x + scoreBeatBounds.visualBounds.w / 2;
      return {
        x: scoreCenterX - boxW / 2,
        y: rb.y + rb.h * 0.5 - boxH / 2,
        width: boxW,
        height: boxH,
      };
    };

    // Both Standard Notation [0] and Tablature [last] staves rendered
    if (beatBoundsList.length >= 2) {
      const scoreRect = buildScoreRect(beatBoundsList[0]);
      const tabRect = buildTabRect(beatBoundsList[beatBoundsList.length - 1]);
      const activeStaff = cursor.activeStaff ?? 'tab';
      return activeStaff === 'score'
        ? { primary: scoreRect, shadow: tabRect }
        : { primary: tabRect, shadow: scoreRect };
    }

    // Only one staff rendered (score-only / percussion or tab-only)
    const isScoreOnly =
      Boolean(editableTrack?.isPercussion) ||
      (Boolean(editableTrack?.showStandardNotation) && !editableTrack?.showTablature);
    const singleRect = isScoreOnly
      ? buildScoreRect(beatBoundsList[0])
      : buildTabRect(beatBoundsList[0]);
    return { primary: singleRect, shadow: null };
  }

  /**
   * Backwards-compatible accessor for the primary edit cursor box.
   */
  getEditCursorRect(cursor: EditCursor): EditCursorRect | null {
    return this.getEditCursorOverlay(cursor)?.primary ?? null;
  }

  /**
   * Computes bounding boxes for all non-empty bars whose total duration does not match
   * their time signature (incomplete or overflow), so they can be highlighted in red
   * without blocking playback.
   */
  getInvalidBarRects(trackIndex: number): InvalidBarRect[] {
    if (!this.api?.score || !this.api.boundsLookup || this.isAwaitingBounds) {
      return [];
    }

    const doc = useEditorStore.getState().document;
    const track = doc?.tracks[trackIndex];
    if (!doc || !track) return [];

    const rects: InvalidBarRect[] = [];

    for (let barIndex = 0; barIndex < track.bars.length; barIndex++) {
      const info = getBarFillInfo(track.bars[barIndex], doc.masterBars[barIndex]);
      if (info.status !== 'incomplete' && info.status !== 'overflow') {
        continue;
      }

      const mbBounds = this.api.boundsLookup.findMasterBarByIndex(barIndex);
      if (!mbBounds) continue;

      const trackBars = mbBounds.bars.filter(
        (b) => b.bar.staff.track.index === trackIndex
      );
      if (trackBars.length === 0) continue;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const bb of trackBars) {
        const b = bb.realBounds;
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.w);
        maxY = Math.max(maxY, b.y + b.h);
      }

      if (!Number.isFinite(minX) || !Number.isFinite(minY)) continue;

      rects.push({
        barIndex,
        x: minX,
        y: minY - 4,
        width: Math.max(10, maxX - minX),
        height: Math.max(10, maxY - minY + 8),
        status: info.status,
        displayText: info.displayText,
      });
    }

    return rects;
  }

  /**
   * Computes Guitar Pro 8-style seamless vertical selection bands spanning ALL staves
   * (standard notation + tablature), merged per system line with zero seams between bars.
   */
  getEditSelectionRects(selection: EditSelection | null): EditSelectionRect[] {
    if (
      !selection ||
      !this.api?.score ||
      !this.api.boundsLookup ||
      this.isAwaitingBounds
    ) {
      return [];
    }

    const norm = normalizeSelection(selection);
    const track = this.api.score.tracks[norm.trackIndex];
    const staff = track?.staves[0];
    if (!staff) return [];

    // Merge contiguous selected beats that share the same visual system line (staveGroup)
    const lineGroups = new Map<
      number,
      { minX: number; maxX: number; minY: number; maxY: number }
    >();

    for (let b = norm.startBar; b <= norm.endBar && b < staff.bars.length; b++) {
      const bar = staff.bars[b];
      const voice = bar?.voices[0];
      if (!voice) continue;

      const mbBounds = this.api.boundsLookup.findMasterBarByIndex(b);
      const lineKey = mbBounds?.staveGroupBounds?.index ?? b;
      const systemBounds = mbBounds?.staveGroupBounds?.realBounds ?? mbBounds?.visualBounds;

      const firstBeat = b === norm.startBar ? norm.startBeat : 0;
      const lastBeat =
        b === norm.endBar
          ? Math.min(norm.endBeat, voice.beats.length - 1)
          : voice.beats.length - 1;

      for (let bi = firstBeat; bi <= lastBeat; bi++) {
        const beat = voice.beats[bi];
        if (!beat) continue;
        const bbs = this.api.boundsLookup.findBeats(beat);
        if (!bbs || bbs.length === 0) continue;

        const firstStaffBb = bbs[0];
        const lastStaffBb = bbs[bbs.length - 1];
        const vb = lastStaffBb.visualBounds;

        const beatMinX = Math.min(firstStaffBb.visualBounds.x, vb.x);
        const beatMaxX = Math.max(
          firstStaffBb.visualBounds.x + Math.max(firstStaffBb.visualBounds.w, 16),
          vb.x + Math.max(vb.w, 16)
        );
        const topY = systemBounds
          ? Math.min(systemBounds.y, firstStaffBb.barBounds.visualBounds.y)
          : firstStaffBb.barBounds.visualBounds.y;
        const bottomY = systemBounds
          ? Math.max(
              systemBounds.y + systemBounds.h,
              lastStaffBb.barBounds.realBounds.y + lastStaffBb.barBounds.realBounds.h
            )
          : lastStaffBb.barBounds.realBounds.y + lastStaffBb.barBounds.realBounds.h;

        const existing = lineGroups.get(lineKey);
        if (existing) {
          existing.minX = Math.min(existing.minX, beatMinX);
          existing.maxX = Math.max(existing.maxX, beatMaxX);
          existing.minY = Math.min(existing.minY, topY);
          existing.maxY = Math.max(existing.maxY, bottomY);
        } else {
          lineGroups.set(lineKey, {
            minX: beatMinX,
            maxX: beatMaxX,
            minY: topY,
            maxY: bottomY,
          });
        }
      }
    }

    const rects: EditSelectionRect[] = [];
    for (const [lineKey, box] of lineGroups.entries()) {
      rects.push({
        key: `sel-line-${lineKey}-${norm.startBar}-${norm.startBeat}-${norm.endBar}-${norm.endBeat}`,
        x: box.minX - 4,
        y: box.minY - 4,
        width: Math.max(20, box.maxX - box.minX + 8),
        height: Math.max(30, box.maxY - box.minY + 10),
      });
    }

    return rects;
  }

  /**
   * Extracts exact pixel coordinates for Guitar Pro 8 Design Mode overlays:
   * - per-system `+` / `-` bar count buttons on the right edge of every staff system
   * - draggable vertical barline divider handles (`▼`) between adjacent bars in each system
   */
  getDesignModeLayout(): DesignModeLayout {
    if (!this.api?.score || !this.api.boundsLookup || this.isAwaitingBounds) {
      return { systems: [], dividers: [], hasCustomLayout: false };
    }

    const totalBars = this.api.score.masterBars.length;
    const staffSystems = this.api.boundsLookup.staffSystems ?? [];
    const systems: DesignSystemHandle[] = [];
    const dividers: DesignBarDividerHandle[] = [];

    // Find full page right edge across all systems so + / − pills align cleanly on the right margin
    // and never collide with the last bar's tail resize handle
    let maxSystemRightX = 0;
    for (const sys of staffSystems) {
      const bars = sys.bars ?? [];
      if (bars.length === 0) continue;
      const last = bars[bars.length - 1];
      maxSystemRightX = Math.max(
        maxSystemRightX,
        last.realBounds.x + last.realBounds.w
      );
    }
    const renderWidth = this.renderElement?.clientWidth ?? 0;
    const pageRightLimit = Math.max(maxSystemRightX, renderWidth - 28);

    for (let sIdx = 0; sIdx < staffSystems.length; sIdx++) {
      const sys = staffSystems[sIdx];
      const bars = sys.bars ?? [];
      if (bars.length === 0) continue;

      const firstBar = bars[0];
      const lastBar = bars[bars.length - 1];
      const firstBarIndex = firstBar.index;
      const lastBarIndex = lastBar.index;

      const firstAligned = firstBar.lineAlignedBounds ?? firstBar.realBounds;
      const lastAligned = lastBar.lineAlignedBounds ?? lastBar.realBounds;
      const topY = Math.min(firstAligned.y, lastAligned.y);
      const bottomY = Math.max(
        firstAligned.y + firstAligned.h,
        lastAligned.y + lastAligned.h
      );
      const rightX = Math.max(
        maxSystemRightX,
        lastBar.realBounds.x + lastBar.realBounds.w
      );

      systems.push({
        systemIndex: sIdx,
        barCount: bars.length,
        firstBarIndex,
        lastBarIndex,
        rightX,
        topY,
        bottomY,
        centerY: (topY + bottomY) / 2,
        canAddBar: lastBarIndex < totalBars - 1,
        canRemoveBar: bars.length > 1,
      });

      for (let i = 0; i < bars.length - 1; i++) {
        const left = bars[i];
        const right = bars[i + 1];
        const aligned = left.lineAlignedBounds ?? left.realBounds;
        const handleX = left.realBounds.x + left.realBounds.w;
        dividers.push({
          key: `div-${sIdx}-${left.index}-${right.index}`,
          systemIndex: sIdx,
          leftBarIndex: left.index,
          rightBarIndex: right.index,
          handleX,
          topY: aligned.y,
          bottomY: aligned.y + aligned.h,
          leftStartX: left.realBounds.x,
          rightEndX: right.realBounds.x + right.realBounds.w,
        });
      }

      // Tail resize handle on the very last bar of the song (so the final bar can also be stretched/shrunk!)
      if (sIdx === staffSystems.length - 1) {
        const lastEnd = lastBar.realBounds.x + lastBar.realBounds.w;
        dividers.push({
          key: `div-tail-${sIdx}-${lastBar.index}`,
          systemIndex: sIdx,
          leftBarIndex: lastBar.index,
          rightBarIndex: null,
          isTailHandle: true,
          handleX: lastEnd,
          topY: lastAligned.y,
          bottomY: lastAligned.y + lastAligned.h,
          leftStartX: lastBar.realBounds.x,
          rightEndX: Math.max(pageRightLimit, lastEnd + 40),
        });
      }
    }

    const hasCustomLayout =
      this.api.settings.display.systemsLayoutMode ===
      alphaTab.SystemsLayoutMode.UseModelLayout;

    return { systems, dividers, hasCustomLayout };
  }

  isDesignBusy(): boolean {
    return this.isAwaitingBounds;
  }

  /**
   * Shifts Page 2+ SVG partials in `.at-surface` AND their matching entries in `api.boundsLookup`
   * down to the exact top margin of each full-height A4 folio card, giving Page 1 and every page
   * genuine A4 bottom margins (matching the PDF 1:1) while keeping playback cursors, edit cursors,
   * click hit-testing, and Design Mode handles 100% pixel-aligned on every page.
   */
  private applyRealA4PaginationToRender(): void {
    const scoreState = useScoreStore.getState();
    if (scoreState.layoutMode !== 'page') {
      this.cachedPageFolios = [];
      return;
    }

    const boundsLookup = this.api?.boundsLookup;
    if (!boundsLookup || !this.renderElement) return;
    if (this.paginatedBoundsLookups.has(boundsLookup)) return;
    this.paginatedBoundsLookups.add(boundsLookup);

    const printableWidth = Math.round(BASE_PAGE_SHEET_WIDTH * (scoreState.zoom || 1));
    const staffSystems = boundsLookup.staffSystems ?? [];
    const surface = this.renderElement.querySelector<HTMLElement>('.at-surface');
    const rawContentHeight =
      (surface ? Number.parseFloat(surface.style.height || '0') : 0) ||
      this.renderElement.scrollHeight;

    const spans: SystemVerticalSpan[] = [];
    for (const sys of staffSystems) {
      const vb = sys.visualBounds ?? sys.realBounds;
      const rb = sys.realBounds ?? sys.visualBounds;
      if (!vb || !rb) continue;
      spans.push({
        top: Math.min(vb.y, rb.y),
        bottom: Math.max(vb.y + vb.h, rb.y + rb.h),
      });
    }

    const folios = computeFolioPagination(spans, rawContentHeight, printableWidth);
    this.cachedPageFolios = folios;

    if (folios.length <= 1) return;

    const pageIndexForOrigY = (y: number): number => {
      for (let i = 0; i < folios.length; i++) {
        const nextBreak =
          i + 1 < folios.length ? folios[i + 1].breakGapY : Infinity;
        if (y < (nextBreak ?? Infinity)) return i;
      }
      return folios.length - 1;
    };

    // 1. Shift DOM SVG partials inside `.at-surface` so Page 2+ sits cleanly inside its own A4 folio
    if (surface) {
      const children = Array.from(surface.children) as HTMLElement[];
      for (const el of children) {
        if (el.classList.contains('at-cursors')) continue;
        if (el.style.position !== 'absolute') continue;
        const origTop = Number.parseFloat(el.style.top || '0');
        const h = Number.parseFloat(el.style.height || '0');
        if (!Number.isFinite(origTop)) continue;
        const pIdx = pageIndexForOrigY(origTop + h * 0.5);
        const shiftY = folios[pIdx]?.shiftY ?? 0;
        if (shiftY !== 0) {
          el.style.top = `${origTop + shiftY}px`;
        }
      }
      const lastFolio = folios[folios.length - 1];
      const totalHeight = lastFolio.top + lastFolio.height;
      surface.style.height = `${totalHeight}px`;
    }

    // 2. Shift every matching BoundsLookup subtree by the exact same `shiftY` so alphaTab cursors,
    //    click hit-testing, Edit Mode overlays, and Design Mode handles stay 100% pixel-aligned
    for (const sys of staffSystems) {
      const rb = sys.realBounds ?? sys.visualBounds;
      if (!rb) continue;
      const pIdx = pageIndexForOrigY(rb.y + rb.h * 0.5);
      const dy = folios[pIdx]?.shiftY ?? 0;
      if (dy === 0) continue;

      if (sys.realBounds) sys.realBounds.y += dy;
      if (sys.visualBounds) sys.visualBounds.y += dy;
      for (const mb of sys.bars ?? []) {
        if (mb.realBounds) mb.realBounds.y += dy;
        if (mb.visualBounds) mb.visualBounds.y += dy;
        if (mb.lineAlignedBounds) mb.lineAlignedBounds.y += dy;
        for (const bar of mb.bars ?? []) {
          if (bar.realBounds) bar.realBounds.y += dy;
          if (bar.visualBounds) bar.visualBounds.y += dy;
          for (const beat of bar.beats ?? []) {
            if (beat.realBounds) beat.realBounds.y += dy;
            if (beat.visualBounds) beat.visualBounds.y += dy;
            if (beat.notes) {
              for (const note of beat.notes) {
                if (note.noteHeadBounds) note.noteHeadBounds.y += dy;
              }
            }
          }
        }
      }
    }
  }

  /**
   * Enlarges chord diagram dots (`\uE858`) into crisp vector circles and scales `x`/`o`
   * in the live DOM (including lazily rendered pages via MutationObserver), matching PDF export 1:1.
   */
  private enhanceVisibleChordDiagrams(): void {
    const surface = this.renderElement?.querySelector<HTMLElement>('.at-surface');
    if (!surface || !this.api) return;
    const scale = this.api.settings.display.scale || BASE_NOTATION_SCALE;
    enhanceChordDiagramDotsInElement(surface, scale);

    if (!this.chordDiagramObserver) {
      this.chordDiagramObserver = new MutationObserver(() => {
        const currentScale =
          this.api?.settings.display.scale || BASE_NOTATION_SCALE;
        enhanceChordDiagramDotsInElement(surface, currentScale);
      });
      this.chordDiagramObserver.observe(surface, {
        childList: true,
        subtree: true,
      });
    }
  }

  /**
   * Returns the exact full-height A4 folio geometry matching the shifted DOM & PDF export.
   */
  getPageFolios(printableWidthPx: number): PageFolioSlice[] {
    if (this.cachedPageFolios.length > 0) {
      return this.cachedPageFolios;
    }
    const contentHeight = this.renderElement?.scrollHeight ?? 0;
    return computeFolioPagination([], contentHeight, printableWidthPx);
  }

  /**
   * Captures an immutable snapshot of system counts and bar displayScales when a divider drag begins,
   * so live dragging updates smoothly with zero cumulative drift across re-renders.
   */
  beginDividerDrag(divider: DesignBarDividerHandle): DesignDragSnapshot | null {
    if (!this.api?.score || !this.api.boundsLookup) return null;
    const score = this.api.score;
    const counts = this.captureCurrentSystemCounts();
    const staffSystems = this.api.boundsLookup.staffSystems ?? [];
    const sys = staffSystems[divider.systemIndex];
    const baseScales = new Map<number, number>();
    const alreadyModelLayout =
      this.api.settings.display.systemsLayoutMode ===
      alphaTab.SystemsLayoutMode.UseModelLayout;

    let initialBarWidth = Math.max(40, divider.handleX - divider.leftStartX);
    if (sys?.bars && sys.bars.length > 0) {
      const avgWidth =
        sys.bars.reduce((acc, b) => acc + Math.max(1, b.realBounds.w), 0) /
        sys.bars.length;
      for (const b of sys.bars) {
        if (b.index === divider.leftBarIndex) {
          initialBarWidth = Math.max(40, b.realBounds.w);
        }
        const existing = score.masterBars[b.index]?.displayScale;
        const scale =
          alreadyModelLayout && existing && existing > 0
            ? existing
            : Math.max(0.25, b.realBounds.w / Math.max(1, avgWidth));
        baseScales.set(b.index, scale);
      }
    }

    return {
      divider,
      counts,
      baseScales,
      initialBarWidth,
    };
  }

  /**
   * Applies a live (or final) bar resize from a drag snapshot.
   * Works for both interior bar dividers (adjusting left/right pair) and the final tail bar handle!
   */
  applyDividerDrag(snapshot: DesignDragSnapshot, currentX: number): void {
    const { divider, counts, baseScales, initialBarWidth } = snapshot;
    const barScales = new Map(baseScales);

    if (divider.isTailHandle || divider.rightBarIndex === null) {
      const leftScale = barScales.get(divider.leftBarIndex) ?? 1;
      const desiredWidth = Math.max(48, currentX - divider.leftStartX);
      const nextScale = Math.max(
        0.3,
        Math.min(4.0, leftScale * (desiredWidth / Math.max(40, initialBarWidth)))
      );
      barScales.set(divider.leftBarIndex, nextScale);
    } else {
      const totalW = Math.max(1, divider.rightEndX - divider.leftStartX);
      const clampedRatio = Math.max(
        0.18,
        Math.min(0.82, (currentX - divider.leftStartX) / totalW)
      );
      const leftScale = barScales.get(divider.leftBarIndex) ?? 1;
      const rightScale = barScales.get(divider.rightBarIndex) ?? 1;
      const combined = leftScale + rightScale;
      barScales.set(divider.leftBarIndex, combined * clampedRatio);
      barScales.set(divider.rightBarIndex, combined * (1 - clampedRatio));
    }

    this.applyDesignLayoutToScore(counts, barScales);
  }

  /**
   * Resets a single bar's scale back to 1.0 (used on double-click of the last bar's tail handle).
   */
  resetSingleBarScale(barIndex: number): void {
    if (!this.api?.score) return;
    const counts = this.captureCurrentSystemCounts();
    const barScales = new Map<number, number>([[barIndex, 1]]);
    this.applyDesignLayoutToScore(counts, barScales);
  }

  private captureCurrentSystemCounts(): number[] {
    const systems = this.api?.boundsLookup?.staffSystems ?? [];
    if (systems.length > 0) {
      return systems.map((s) => Math.max(1, s.bars?.length ?? 1));
    }
    const existing = this.api?.score?.systemsLayout;
    if (existing && existing.length > 0) {
      return [...existing];
    }
    const total = this.api?.score?.masterBars.length ?? 1;
    const perRow = Math.min(4, total);
    const counts: number[] = [];
    let rem = total;
    while (rem > 0) {
      counts.push(Math.min(perRow, rem));
      rem -= perRow;
    }
    return counts;
  }

  private applyDesignLayoutToScore(
    counts: number[],
    barScales?: Map<number, number>
  ): void {
    if (!this.api?.score) return;
    const score = this.api.score;
    const selectedTracks = useScoreStore.getState().selectedTrackIndices;
    const defaultPerSystem = counts[counts.length - 1] ?? 3;

    score.systemsLayout = [...counts];
    score.defaultSystemsLayout = defaultPerSystem;
    for (const track of score.tracks) {
      track.systemsLayout = [...counts];
      track.defaultSystemsLayout = defaultPerSystem;
    }

    if (barScales) {
      for (const [barIdx, scale] of barScales.entries()) {
        const clamped = Math.max(0.2, Math.min(4.0, scale));
        if (score.masterBars[barIdx]) {
          score.masterBars[barIdx].displayScale = clamped;
        }
        for (const track of score.tracks) {
          for (const staff of track.staves) {
            if (staff.bars[barIdx]) {
              staff.bars[barIdx].displayScale = clamped;
            }
          }
        }
      }
    }

    // Keep EditableScore in sync so edits preserve custom Design Mode layout
    const editorState = useEditorStore.getState();
    if (editorState.document) {
      const nextDoc: EditableScore = {
        ...editorState.document,
        systemsLayout: [...counts],
        defaultSystemsLayout: defaultPerSystem,
        masterBars: editorState.document.masterBars.map((mb, idx) =>
          barScales?.has(idx)
            ? { ...mb, displayScale: barScales.get(idx) }
            : mb
        ),
      };
      useEditorStore.setState({ document: nextDoc });
    }

    this.isInternalEditRender = true;
    this.isAwaitingBounds = true;
    this.preservedTrackIndices = selectedTracks.length > 0 ? selectedTracks : [0];
    this.preservedScrollTop = this.scrollElement?.scrollTop ?? null;

    if (
      this.api.settings.display.systemsLayoutMode !==
      alphaTab.SystemsLayoutMode.UseModelLayout
    ) {
      this.api.settings.display.systemsLayoutMode =
        alphaTab.SystemsLayoutMode.UseModelLayout;
      this.api.updateSettings();
    }

    this.api.renderScore(score, this.preservedTrackIndices);
  }

  /**
   * Adds (+1) or removes (-1) a bar on a specific system line (GP8 Design Mode `+` / `-` buttons).
   */
  adjustSystemBarCount(systemIndex: number, delta: 1 | -1): void {
    if (!this.api?.score) return;
    const totalBars = this.api.score.masterBars.length;
    const counts = this.captureCurrentSystemCounts();
    if (systemIndex < 0 || systemIndex >= counts.length) return;

    if (delta === -1) {
      if (counts[systemIndex] <= 1) return;
      counts[systemIndex] -= 1;
      if (systemIndex + 1 < counts.length) {
        counts[systemIndex + 1] += 1;
      } else {
        counts.push(1);
      }
    } else {
      const barsUpToHere = counts
        .slice(0, systemIndex + 1)
        .reduce((a, b) => a + b, 0);
      if (barsUpToHere >= totalBars) return;
      counts[systemIndex] += 1;
      if (systemIndex + 1 < counts.length) {
        counts[systemIndex + 1] -= 1;
        if (counts[systemIndex + 1] <= 0) {
          counts.splice(systemIndex + 1, 1);
        }
      }
    }

    this.applyDesignLayoutToScore(counts);
  }

  /**
   * Resizes the relative width of two adjacent bars in a system by dragging their shared barline handle.
   */
  resizeBarBoundary(
    systemIndex: number,
    leftBarIndex: number,
    rightBarIndex: number,
    newLeftRatio: number
  ): void {
    if (!this.api?.score || !this.api.boundsLookup) return;
    const clampedRatio = Math.max(0.18, Math.min(0.82, newLeftRatio));
    const counts = this.captureCurrentSystemCounts();
    const score = this.api.score;
    const staffSystems = this.api.boundsLookup.staffSystems ?? [];
    const sys = staffSystems[systemIndex];
    const barScales = new Map<number, number>();

    const alreadyModelLayout =
      this.api.settings.display.systemsLayoutMode ===
      alphaTab.SystemsLayoutMode.UseModelLayout;

    // Preserve current visual proportions of all bars in this system on first resize
    if (sys?.bars && sys.bars.length > 0) {
      const avgWidth =
        sys.bars.reduce((acc, b) => acc + Math.max(1, b.realBounds.w), 0) /
        sys.bars.length;
      for (const b of sys.bars) {
        const existing = score.masterBars[b.index]?.displayScale;
        const baseScale =
          alreadyModelLayout && existing && existing > 0
            ? existing
            : Math.max(0.25, b.realBounds.w / Math.max(1, avgWidth));
        barScales.set(b.index, baseScale);
      }
    }

    const leftScale = barScales.get(leftBarIndex) ?? 1;
    const rightScale = barScales.get(rightBarIndex) ?? 1;
    const combined = leftScale + rightScale;
    barScales.set(leftBarIndex, combined * clampedRatio);
    barScales.set(rightBarIndex, combined * (1 - clampedRatio));

    this.applyDesignLayoutToScore(counts, barScales);
  }

  /**
   * Resets all custom bar widths and system line breaks back to automatic layout.
   */
  resetDesignLayout(): void {
    if (!this.api?.score) return;
    const score = this.api.score;
    const selectedTracks = useScoreStore.getState().selectedTrackIndices;

    score.systemsLayout = [];
    for (const mb of score.masterBars) {
      mb.displayScale = 1;
    }
    for (const track of score.tracks) {
      track.systemsLayout = [];
      for (const staff of track.staves) {
        for (const bar of staff.bars) {
          bar.displayScale = 1;
        }
      }
    }

    const editorState = useEditorStore.getState();
    if (editorState.document) {
      const nextDoc: EditableScore = {
        ...editorState.document,
        systemsLayout: undefined,
        defaultSystemsLayout: undefined,
        masterBars: editorState.document.masterBars.map((mb) => ({
          ...mb,
          displayScale: undefined,
        })),
      };
      useEditorStore.setState({ document: nextDoc });
    }

    this.isInternalEditRender = true;
    this.isAwaitingBounds = true;
    this.preservedTrackIndices = selectedTracks.length > 0 ? selectedTracks : [0];
    this.preservedScrollTop = this.scrollElement?.scrollTop ?? null;

    this.api.settings.display.systemsLayoutMode =
      alphaTab.SystemsLayoutMode.Automatic;
    this.api.updateSettings();
    this.api.renderScore(score, this.preservedTrackIndices);
  }

  private centerLineForBar(masterBarIndex: number): void {
    if (!this.api?.boundsLookup || !this.scrollElement || !this.renderElement) {
      return;
    }

    const masterBarBounds =
      this.api.boundsLookup.findMasterBarByIndex(masterBarIndex);
    if (!masterBarBounds) return;

    const lineBounds =
      masterBarBounds.staveGroupBounds?.realBounds ?? masterBarBounds.realBounds;
    const quantizedLineY = Math.round(lineBounds.y);

    // Stay completely still while playback remains on the same system line
    if (this.lastCenteredLineY === quantizedLineY) {
      return;
    }
    this.lastCenteredLineY = quantizedLineY;

    const scrollEl = this.scrollElement;
    const containerRect = scrollEl.getBoundingClientRect();
    const renderRect = this.renderElement.getBoundingClientRect();
    const renderOffsetTop =
      renderRect.top - containerRect.top + scrollEl.scrollTop;

    const lineCenterY = renderOffsetTop + lineBounds.y + lineBounds.h / 2;
    const maxScrollTop = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
    const targetScrollTop = Math.min(
      maxScrollTop,
      Math.max(0, lineCenterY - scrollEl.clientHeight / 2)
    );

    scrollEl.scrollTo({
      top: targetScrollTop,
      behavior: 'smooth',
    });
  }

  private ticksToBarRange(
    score: alphaTab.model.Score,
    startTick: number,
    endTick: number
  ): { startBar: number; endBar: number } {
    const masterBars = score.masterBars;
    if (masterBars.length === 0) return { startBar: 1, endBar: 1 };

    let startBar = 1;
    let endBar = masterBars.length;

    for (let i = 0; i < masterBars.length; i++) {
      const bar = masterBars[i];
      const barStart = bar.start;
      const barEnd = barStart + bar.calculateDuration();
      if (startTick >= barStart && startTick < barEnd) {
        startBar = i + 1;
      }
      if (endTick > barStart && endTick <= barEnd) {
        endBar = i + 1;
      }
    }

    return {
      startBar: Math.min(startBar, endBar),
      endBar: Math.max(startBar, endBar),
    };
  }

  loadDemoScore(): void {
    this.loadAlphaTexString('Midnight Riff (Demo)', DEMO_SCORE_ALPHATEX, 'demo');
  }

  loadAlphaTexString(
    fileName: string,
    tex: string,
    sourceType: 'file' | 'demo' = 'file'
  ): void {
    if (!this.api) return;
    this.api.stop();
    this.isInternalEditRender = false;
    this.pendingFileName = fileName;
    this.pendingSourceType = sourceType;
    useScoreStore.getState().setLoadingScore(true);
    useScoreStore.getState().setErrorMessage(null);
    this.renderAlphaTexWithBarLines(tex);
  }

  private renderAlphaTexWithBarLines(tex: string): void {
    if (!this.api) return;
    try {
      const importer = new alphaTab.importer.AlphaTexImporter();
      importer.initFromString(tex, this.api.settings);
      const parsed = importer.readScore();
      applyDefaultScoreStylesheet(parsed);
      applyChordNotationToScore(parsed, useScoreStore.getState().chordNotation);
      parsed.finish(this.api.settings);
      this.api.renderScore(parsed);
    } catch {
      this.api.tex(tex);
    }
  }

  private renderBinaryWithBarLines(bytes: Uint8Array): boolean {
    if (!this.api) return false;
    try {
      const parsed = alphaTab.importer.ScoreLoader.loadScoreFromBytes(
        bytes,
        this.api.settings
      );
      applyDefaultScoreStylesheet(parsed);
      applyChordNotationToScore(parsed, useScoreStore.getState().chordNotation);
      parsed.finish(this.api.settings);
      this.api.renderScore(parsed);
      return true;
    } catch {
      return this.api.load(bytes);
    }
  }

  jumpToBar(barIndex: number): void {
    if (!this.api?.score) return;
    const mb = this.api.score.masterBars[barIndex];
    if (!mb) return;
    this.api.tickPosition = Math.max(0, mb.start);
    usePlayerStore.getState().setBarInfo(barIndex + 1);
    useEditorStore.getState().setCursor({ barIndex, beatIndex: 0 });
    if (useScoreStore.getState().layoutMode === 'page') {
      this.centerLineForBar(barIndex);
    }
  }

  setTrackTransposition(trackIndex: number, semitones: number): void {
    if (!this.api?.score) return;
    const track = this.api.score.tracks[trackIndex];
    if (!track) return;
    this.api.changeTrackTranspositionPitch([track], semitones);
  }

  async loadLocalFile(file: File): Promise<void> {
    if (!this.api) return;
    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith('.sf2') || lowerName.endsWith('.sf3')) {
      await this.loadCustomSoundFont(file);
      return;
    }

    try {
      this.api.stop();
      this.isInternalEditRender = false;
      useScoreStore.getState().setLoadingScore(true);
      useScoreStore.getState().setErrorMessage(null);
      this.pendingFileName = file.name;
      this.pendingSourceType = 'file';

      const buffer = await file.arrayBuffer();

      if (lowerName.endsWith('.tex') || lowerName.endsWith('.alphatex')) {
        const text = new TextDecoder('utf-8').decode(buffer);
        this.renderAlphaTexWithBarLines(text);
      } else {
        const ok = this.renderBinaryWithBarLines(new Uint8Array(buffer));
        if (!ok) {
          throw new Error(`Formato no soportado o archivo dañado: ${file.name}`);
        }
      }

      const meta = useScoreStore.getState().metadata;
      void saveRecentScore({
        fileName: file.name,
        title: meta?.title || file.name,
        artist: meta?.artist || '',
        data: buffer,
      });
    } catch (err) {
      useScoreStore
        .getState()
        .setErrorMessage(
          err instanceof Error ? err.message : 'Error al abrir el archivo local.'
        );
    }
  }

  async loadFromBuffer(fileName: string, buffer: ArrayBuffer): Promise<void> {
    if (!this.api) return;
    this.api.stop();
    this.isInternalEditRender = false;
    useScoreStore.getState().setLoadingScore(true);
    useScoreStore.getState().setErrorMessage(null);
    this.pendingFileName = fileName;
    this.pendingSourceType = 'file';

    const lower = fileName.toLowerCase();
    if (lower.endsWith('.tex') || lower.endsWith('.alphatex')) {
      this.renderAlphaTexWithBarLines(new TextDecoder('utf-8').decode(buffer));
    } else {
      this.renderBinaryWithBarLines(new Uint8Array(buffer));
    }
  }

  async loadSoundFontByInfo(info: {
    name: string;
    url: string;
    source: 'system' | 'bundled' | 'custom';
    overlays?: Array<{ url: string; remapBank?: number; remapPreset?: number }>;
  }): Promise<void> {
    if (!this.api || !info.url) return;
    const api = this.api;
    const mountGen = this.mountGeneration;
    const loadGen = ++this.soundFontLoadGeneration;

    useScoreStore.getState().setSoundFont(info);
    useScoreStore.getState().setSoundFontLoadPercent(2);

    try {
      const waitForWorker = new Promise<void>((resolve) => {
        const player = api.player;
        if (!player || player.isReady) {
          resolve();
          return;
        }
        let settled = false;
        const off = player.ready.on(() => {
          if (settled) return;
          settled = true;
          off();
          resolve();
        });
      });

      const overlays = info.overlays ?? [];
      const totalParts = 1 + overlays.length;
      const partProgress = new Array<number>(totalParts).fill(0);
      const reportCombinedProgress = () => {
        if (
          mountGen === this.mountGeneration &&
          loadGen === this.soundFontLoadGeneration
        ) {
          const avg = Math.round(
            partProgress.reduce((a, b) => a + b, 0) / totalParts
          );
          useScoreStore.getState().setSoundFontLoadPercent(Math.min(98, avg));
        }
      };

      const fetchBase = fetchNormalizedSoundFont(info.url, (pct) => {
        partProgress[0] = pct;
        reportCombinedProgress();
      });

      const fetchOverlays = overlays.map((overlay, idx) =>
        fetchNormalizedSoundFont(
          overlay.url,
          (pct) => {
            partProgress[idx + 1] = pct;
            reportCombinedProgress();
          },
          overlay.remapPreset !== undefined
            ? { bank: overlay.remapBank ?? 0, preset: overlay.remapPreset }
            : undefined
        )
      );

      const [baseBytes, overlayBuffers] = await Promise.all([
        fetchBase,
        Promise.all(fetchOverlays),
        waitForWorker,
      ]);

      if (
        mountGen !== this.mountGeneration ||
        loadGen !== this.soundFontLoadGeneration ||
        this.api !== api
      ) {
        return;
      }

      const loaded = api.loadSoundFont(baseBytes, false);
      if (!loaded) {
        throw new Error(`No se pudo cargar el SoundFont: ${info.name}`);
      }

      for (const overlayBytes of overlayBuffers) {
        api.loadSoundFont(overlayBytes, true);
      }
    } catch (err) {
      if (
        mountGen === this.mountGeneration &&
        loadGen === this.soundFontLoadGeneration
      ) {
        useScoreStore
          .getState()
          .setErrorMessage(
            err instanceof Error ? err.message : `Error cargando SoundFont: ${info.name}`
          );
      }
    }
  }

  async loadCustomSoundFont(file: File): Promise<void> {
    if (!this.api) return;
    try {
      useScoreStore.getState().setSoundFontLoadPercent(10);
      const buffer = await file.arrayBuffer();
      const { bytes } = normalizeSoundFontForAlphaSynth(new Uint8Array(buffer));
      const loaded = this.api.loadSoundFont(bytes, false);
      if (!loaded) {
        throw new Error(`No se pudo cargar el SoundFont: ${file.name}`);
      }
      useScoreStore.getState().setSoundFont({
        name: file.name,
        url: '',
        source: 'custom',
      });
      useScoreStore.getState().setSoundFontLoadPercent(100);
    } catch (err) {
      useScoreStore
        .getState()
        .setErrorMessage(
          err instanceof Error ? err.message : 'Error cargando SoundFont (.sf2).'
        );
    }
  }

  playPause(): void {
    if (!this.api) return;

    const isPlaying = usePlayerStore.getState().isPlaying;
    const editor = useEditorStore.getState();

    // In Edit Mode, starting playback begins from the active selection start (or edit cursor)
    if (!isPlaying && editor.isEditMode && this.api.score) {
      const normSel = editor.selection ? normalizeSelection(editor.selection) : null;
      const trackIndex = normSel ? normSel.trackIndex : editor.cursor.trackIndex;
      const barIndex = normSel ? normSel.startBar : editor.cursor.barIndex;
      const beatIndex = normSel ? normSel.startBeat : editor.cursor.beatIndex;
      const beat =
        this.api.score.tracks[trackIndex]?.staves[0]?.bars[barIndex]?.voices[0]
          ?.beats[beatIndex];
      if (beat) {
        const startTick =
          this.api.tickCache?.getBeatStart(beat) ?? beat.absolutePlaybackStart;
        this.api.tickPosition = Math.max(0, startTick);
      }
    }

    this.api.playPause();
  }

  stop(): void {
    if (!this.api) return;
    this.api.stop();
    this.lastCenteredLineY = null;
    this.scrollElement?.scrollTo({ top: 0, behavior: 'smooth' });
    usePlayerStore.getState().setPlaying(false);
    usePlayerStore.getState().setPosition({
      currentTimeMs: 0,
      endTimeMs: usePlayerStore.getState().endTimeMs,
      currentTick: 0,
      endTick: usePlayerStore.getState().endTick,
    });
    usePlayerStore.getState().setBarInfo(1);
  }

  seekMs(timeMs: number): void {
    if (!this.api) return;
    this.api.timePosition = Math.max(0, timeMs);
  }

  setSpeed(speed: number): void {
    const clamped = Math.min(1.5, Math.max(0.25, Math.round(speed * 100) / 100));
    usePlayerStore.getState().setPlaybackSpeed(clamped);
    if (this.api) {
      this.api.playbackSpeed = clamped;
    }
  }

  toggleLoop(): void {
    const next = !usePlayerStore.getState().isLooping;
    usePlayerStore.getState().setLooping(next);
    if (this.api) {
      this.api.isLooping = next;
    }
  }

  setLoopBars(startBar: number, endBar: number): void {
    if (!this.api?.score) return;
    const masterBars = this.api.score.masterBars;
    if (masterBars.length === 0) return;

    const clampedStart = Math.max(1, Math.min(masterBars.length, startBar));
    const clampedEnd = Math.max(clampedStart, Math.min(masterBars.length, endBar));

    const startMb = masterBars[clampedStart - 1];
    const endMb = masterBars[clampedEnd - 1];
    const startTick = startMb.start;
    const endTick = endMb.start + endMb.calculateDuration();

    const range = new alphaTab.synth.PlaybackRange();
    range.startTick = startTick;
    range.endTick = endTick;
    this.api.playbackRange = range;
    this.api.isLooping = true;

    usePlayerStore.getState().setLooping(true);
    usePlayerStore.getState().setPlaybackRange({
      startTick,
      endTick,
      startBar: clampedStart,
      endBar: clampedEnd,
    });
  }

  clearLoopRange(): void {
    if (!this.api) return;
    this.api.playbackRange = null;
    usePlayerStore.getState().setPlaybackRange(null);
  }

  toggleMetronome(): void {
    const next = !usePlayerStore.getState().metronomeEnabled;
    usePlayerStore.getState().setMetronomeEnabled(next);
    if (this.api) {
      this.api.metronomeVolume = next ? 1 : 0;
    }
  }

  toggleCountIn(): void {
    const next = !usePlayerStore.getState().countInEnabled;
    usePlayerStore.getState().setCountInEnabled(next);
    if (this.api) {
      this.api.countInVolume = next ? 1 : 0;
    }
  }

  setMasterVolume(volume: number): void {
    const clamped = Math.min(1, Math.max(0, volume));
    usePlayerStore.getState().setMasterVolume(clamped);
    if (this.api) {
      this.api.masterVolume = clamped;
    }
  }

  renderSelectedTracks(indices: number[]): void {
    useScoreStore.getState().setSelectedTrackIndices(indices);
    if (indices.length > 0) {
      const editor = useEditorStore.getState();
      if (!indices.includes(editor.cursor.trackIndex)) {
        editor.setCursor({ trackIndex: indices[0] });
      }
    }
    if (!this.api?.score) return;
    const validTracks = indices
      .map((i) => this.api!.score!.tracks[i])
      .filter((t): t is alphaTab.model.Track => Boolean(t));
    if (validTracks.length > 0) {
      this.api.renderTracks(validTracks);
    }
  }

  setLayoutMode(mode: ScoreLayoutMode): void {
    useScoreStore.getState().setLayoutMode(mode);
    this.lastCenteredLineY = null;
    this.cachedPageFolios = [];
    if (!this.api) return;
    const api = this.api;
    api.settings.display.layoutMode =
      mode === 'horizontal'
        ? alphaTab.LayoutMode.Horizontal
        : alphaTab.LayoutMode.Page;
    api.settings.player.scrollMode =
      mode === 'horizontal'
        ? alphaTab.ScrollMode.Continuous
        : alphaTab.ScrollMode.Off;
    requestAnimationFrame(() => {
      if (this.api !== api) return;
      api.updateSettings();
      api.render();
    });
  }

  setSheetTheme(theme: SheetTheme): void {
    useScoreStore.getState().setSheetTheme(theme);
    if (!this.api) return;
    applyThemeResources(this.api.settings, theme);
    this.api.updateSettings();
    this.api.render();
  }

  setZoom(zoom: number): void {
    const clamped = Math.min(2.0, Math.max(0.5, Number(zoom.toFixed(2))));
    useScoreStore.getState().setZoom(clamped);
    if (!this.api) return;
    const api = this.api;
    // Scale display.scale, padding, AND renderer width proportionally so page/line breaks stay 100% invariant!
    api.settings.display.scale = BASE_NOTATION_SCALE * clamped;
    api.settings.display.padding = getScaledAlphaTabPadding(clamped);
    requestAnimationFrame(() => {
      if (this.api !== api) return;
      if (useScoreStore.getState().layoutMode === 'page') {
        api.renderer.width = Math.round(BASE_PAGE_SHEET_WIDTH * clamped);
      }
      api.updateSettings();
      api.render();
    });
  }

  syncMixer(): void {
    if (!this.api?.score) return;
    const { channels, focusedTrackIndex } = useMixerStore.getState();

    for (const track of this.api.score.tracks) {
      const ch = channels[track.index];
      if (!ch) continue;

      const focusFactor =
        focusedTrackIndex === null || focusedTrackIndex === track.index
          ? 1.0
          : UNFOCUSED_VOLUME_FACTOR;

      this.api.changeTrackVolume([track], ch.volume * focusFactor);
      this.api.changeTrackMute([track], ch.isMuted);
      this.api.changeTrackSolo([track], ch.isSolo);
    }
  }

  setChordNotation(notation: ChordNotationSystem): void {
    useScoreStore.getState().setChordNotation(notation);
    if (!this.api?.score) return;

    const selectedTracks = useScoreStore.getState().selectedTrackIndices;
    this.isInternalEditRender = true;
    this.isAwaitingBounds = true;
    this.preservedTrackIndices =
      selectedTracks.length > 0 ? selectedTracks : [0];
    this.preservedScrollTop = this.scrollElement?.scrollTop ?? null;

    applyChordNotationToScore(this.api.score, notation);
    this.api.renderScore(this.api.score, this.preservedTrackIndices);
  }

  exportAlphaTex(): void {
    void exportAsAlphaTex(
      useEditorStore.getState().document,
      this.api?.score ?? null,
      this.api?.settings,
      useScoreStore.getState().chordNotation
    );
  }

  exportMidi(): void {
    if (!this.api?.score) return;
    void exportAsMidi(this.api.score, this.api.settings);
  }

  exportGp7(): void {
    if (!this.api?.score) return;
    void exportAsGp7(this.api.score, this.api.settings);
  }

  printScore(): void {
    if (!this.api?.score) return;
    const selectedIndices = useScoreStore.getState().selectedTrackIndices;
    void exportAsPdf(
      this.api.score,
      selectedIndices.length > 0 ? selectedIndices : [0],
      this.api.settings.display.systemsLayoutMode,
      useScoreStore.getState().chordNotation
    );
  }

  private attachAudioEffectsHook(api: alphaTab.AlphaTabApi): void {
    const playerAny = api.player as unknown as {
      output?: unknown;
      _output?: unknown;
    } | null;
    const output = (playerAny?.output ?? playerAny?._output) as {
      _start?: (ctx: AudioContext, pendingEvents: unknown[]) => Promise<void>;
      _worklet?: AudioNode | null;
      _audioNode?: AudioNode | null;
      __agFxHooked?: boolean;
    } | null;

    if (!output || output.__agFxHooked) return;
    output.__agFxHooked = true;

    if (typeof output._start === 'function') {
      const origStart = output._start.bind(output);
      output._start = async (ctx: AudioContext, pendingEvents: unknown[]) => {
        await origStart(ctx, pendingEvents);
        const sourceNode = output._worklet ?? output._audioNode;
        if (sourceNode && ctx) {
          try {
            const fxInput = audioEffectsEngine.attachToContext(ctx);
            sourceNode.disconnect();
            sourceNode.connect(fxInput);
          } catch (err) {
            console.warn('[AudioEffectsEngine] Fallback to direct output:', err);
          }
        }
      };
    }
  }

  destroy(): void {
    this.mountGeneration++;
    this.soundFontLoadGeneration++;
    this.lastActiveBeatIds.clear();
    this.shiftListenersCleanup?.();
    this.shiftListenersCleanup = null;
    this.editModeUnsubscribe?.();
    this.editModeUnsubscribe = null;
    this.chordDiagramObserver?.disconnect();
    this.chordDiagramObserver = null;
    useEditorStore.getState().registerMutatedHandler(null);
    if (this.api) {
      this.api.destroy();
      this.api = null;
    }
    this.renderElement = null;
    this.scrollElement = null;
    this.lastCenteredLineY = null;
    this.cachedPageFolios = [];
    usePlayerStore.getState().setReady(false);
    usePlayerStore.getState().setPlaying(false);
  }
}

export const alphaTabBridge = new AlphaTabBridge();

// Ensure Vite HMR cleanly reloads the page whenever alphaTabBridge itself is edited
// so TabViewport never talks to an orphaned bridge singleton with api === null
if (import.meta.hot) {
  import.meta.hot.accept(() => {
    import.meta.hot?.invalidate();
  });
  import.meta.hot.dispose(() => {
    alphaTabBridge.destroy();
  });
}
