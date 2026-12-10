import { create } from 'zustand';
import type { ChordNotationSystem } from '../core/notation/chordNotation';
import type {
  ScoreLayoutMode,
  ScoreMetadata,
  SheetTheme,
  SoundFontInfo,
  TrackMetadata,
} from '../types/music';

const STORAGE_SHEET_THEME_KEY = 'alphaguitar.sheetTheme';
const STORAGE_CHORD_NOTATION_KEY = 'alphaguitar.chordNotation';

function readInitialSheetTheme(): SheetTheme {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem(STORAGE_SHEET_THEME_KEY);
  return stored === 'paper' ? 'paper' : 'dark';
}

function readInitialChordNotation(): ChordNotationSystem {
  if (typeof window === 'undefined') return 'american';
  const stored = window.localStorage.getItem(STORAGE_CHORD_NOTATION_KEY);
  return stored === 'latin' ? 'latin' : 'american';
}

interface ScoreState {
  metadata: ScoreMetadata | null;
  tracks: TrackMetadata[];
  selectedTrackIndices: number[];
  lastSingleTrackIndex: number;
  layoutMode: ScoreLayoutMode;
  sheetTheme: SheetTheme;
  chordNotation: ChordNotationSystem;
  zoom: number;
  isLoadingScore: boolean;
  isRendering: boolean;
  errorMessage: string | null;
  soundFont: SoundFontInfo | null;
  soundFontLoadPercent: number;

  setScoreLoaded: (metadata: ScoreMetadata, tracks: TrackMetadata[]) => void;
  setSelectedTrackIndices: (indices: number[]) => void;
  toggleTrackInView: (trackIndex: number) => void;
  selectSingleTrack: (trackIndex: number) => void;
  selectAllTracks: () => void;
  toggleAllTracks: (preferredSingleIndex?: number) => void;
  setLayoutMode: (mode: ScoreLayoutMode) => void;
  setSheetTheme: (theme: SheetTheme) => void;
  setChordNotation: (notation: ChordNotationSystem) => void;
  setZoom: (zoom: number) => void;
  setLoadingScore: (loading: boolean) => void;
  setRendering: (rendering: boolean) => void;
  setErrorMessage: (message: string | null) => void;
  setSoundFont: (sf: SoundFontInfo) => void;
  setSoundFontLoadPercent: (percent: number) => void;
}

export const useScoreStore = create<ScoreState>((set) => ({
  metadata: null,
  tracks: [],
  selectedTrackIndices: [0],
  lastSingleTrackIndex: 0,
  layoutMode: 'page',
  sheetTheme: readInitialSheetTheme(),
  chordNotation: readInitialChordNotation(),
  zoom: 1.0,
  isLoadingScore: false,
  isRendering: false,
  errorMessage: null,
  soundFont: null,
  soundFontLoadPercent: 0,

  setScoreLoaded: (metadata, tracks) =>
    set({
      metadata,
      tracks,
      selectedTrackIndices: tracks.length > 0 ? [0] : [],
      isLoadingScore: false,
      errorMessage: null,
    }),

  setSelectedTrackIndices: (indices) =>
    set((state) => {
      const next =
        indices.length > 0
          ? indices
          : state.tracks.length > 0
            ? [0]
            : [];
      return {
        selectedTrackIndices: next,
        lastSingleTrackIndex:
          next.length === 1 ? next[0] : state.lastSingleTrackIndex,
      };
    }),

  toggleTrackInView: (trackIndex) =>
    set((state) => {
      const exists = state.selectedTrackIndices.includes(trackIndex);
      if (exists) {
        if (state.selectedTrackIndices.length <= 1) return state;
        const next = state.selectedTrackIndices.filter((i) => i !== trackIndex);
        return {
          selectedTrackIndices: next,
          lastSingleTrackIndex:
            next.length === 1 ? next[0] : state.lastSingleTrackIndex,
        };
      }
      return {
        selectedTrackIndices: [...state.selectedTrackIndices, trackIndex].sort(
          (a, b) => a - b
        ),
      };
    }),

  selectSingleTrack: (trackIndex) =>
    set({ selectedTrackIndices: [trackIndex], lastSingleTrackIndex: trackIndex }),

  selectAllTracks: () =>
    set((state) => ({
      selectedTrackIndices: state.tracks.map((t) => t.index),
    })),

  toggleAllTracks: (preferredSingleIndex) =>
    set((state) => {
      if (state.tracks.length <= 1) {
        return { selectedTrackIndices: state.tracks.length === 1 ? [0] : [] };
      }
      const allShown = state.selectedTrackIndices.length >= state.tracks.length;
      if (allShown) {
        const candidate = preferredSingleIndex ?? state.lastSingleTrackIndex ?? 0;
        const valid =
          candidate >= 0 && candidate < state.tracks.length ? candidate : 0;
        return { selectedTrackIndices: [valid], lastSingleTrackIndex: valid };
      }
      return {
        selectedTrackIndices: state.tracks.map((t) => t.index),
      };
    }),

  setLayoutMode: (layoutMode) => set({ layoutMode }),
  setSheetTheme: (sheetTheme) => {
    try {
      window.localStorage.setItem(STORAGE_SHEET_THEME_KEY, sheetTheme);
    } catch {
      // ignore
    }
    set({ sheetTheme });
  },
  setChordNotation: (chordNotation) => {
    try {
      window.localStorage.setItem(STORAGE_CHORD_NOTATION_KEY, chordNotation);
    } catch {
      // ignore
    }
    set({ chordNotation });
  },
  setZoom: (zoom) => set({ zoom: Math.min(2.0, Math.max(0.5, Number(zoom.toFixed(2)))) }),
  setLoadingScore: (isLoadingScore) => set({ isLoadingScore }),
  setRendering: (isRendering) => set({ isRendering }),
  setErrorMessage: (errorMessage) => set({ errorMessage, isLoadingScore: false }),
  setSoundFont: (soundFont) => set({ soundFont }),
  setSoundFontLoadPercent: (soundFontLoadPercent) => set({ soundFontLoadPercent }),
}));

