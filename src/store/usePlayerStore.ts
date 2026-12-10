import { create } from 'zustand';
import type { PlaybackRange } from '../types/music';

interface PlayerState {
  isReady: boolean;
  isPlaying: boolean;
  playbackSpeed: number; // 0.25 .. 1.50
  isLooping: boolean;
  playbackRange: PlaybackRange | null;
  metronomeEnabled: boolean;
  countInEnabled: boolean;
  masterVolume: number; // 0 .. 1
  currentTimeMs: number;
  endTimeMs: number;
  currentTick: number;
  endTick: number;
  currentBar: number;
  totalBars: number;
  baseTempo: number;

  setReady: (ready: boolean) => void;
  setPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  setLooping: (looping: boolean) => void;
  setPlaybackRange: (range: PlaybackRange | null) => void;
  setMetronomeEnabled: (enabled: boolean) => void;
  setCountInEnabled: (enabled: boolean) => void;
  setMasterVolume: (volume: number) => void;
  setPosition: (payload: {
    currentTimeMs: number;
    endTimeMs: number;
    currentTick: number;
    endTick: number;
  }) => void;
  setBarInfo: (currentBar: number, totalBars?: number) => void;
  setBaseTempo: (tempo: number) => void;
  resetPlayback: () => void;
}

export const usePlayerStore = create<PlayerState>((set) => ({
  isReady: false,
  isPlaying: false,
  playbackSpeed: 1.0,
  isLooping: false,
  playbackRange: null,
  metronomeEnabled: false,
  countInEnabled: false,
  masterVolume: 1.0,
  currentTimeMs: 0,
  endTimeMs: 0,
  currentTick: 0,
  endTick: 0,
  currentBar: 1,
  totalBars: 1,
  baseTempo: 120,

  setReady: (isReady) => set({ isReady }),
  setPlaying: (isPlaying) => set({ isPlaying }),
  setPlaybackSpeed: (speed) =>
    set({
      playbackSpeed: Math.min(1.5, Math.max(0.25, Math.round(speed * 100) / 100)),
    }),
  setLooping: (isLooping) => set({ isLooping }),
  setPlaybackRange: (playbackRange) => set({ playbackRange }),
  setMetronomeEnabled: (metronomeEnabled) => set({ metronomeEnabled }),
  setCountInEnabled: (countInEnabled) => set({ countInEnabled }),
  setMasterVolume: (masterVolume) =>
    set({ masterVolume: Math.min(1, Math.max(0, masterVolume)) }),
  setPosition: ({ currentTimeMs, endTimeMs, currentTick, endTick }) =>
    set({ currentTimeMs, endTimeMs, currentTick, endTick }),
  setBarInfo: (currentBar, totalBars) =>
    set((state) => ({
      currentBar,
      totalBars: totalBars ?? state.totalBars,
    })),
  setBaseTempo: (baseTempo) => set({ baseTempo }),
  resetPlayback: () =>
    set({
      isPlaying: false,
      currentTimeMs: 0,
      currentTick: 0,
      currentBar: 1,
      playbackRange: null,
    }),
}));

