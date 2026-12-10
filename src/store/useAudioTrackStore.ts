import { create } from 'zustand';

export interface AudioSyncPoint {
  barIndex: number; // 0-based bar index
  timeSec: number;  // audio timestamp in seconds
}

interface AudioTrackState {
  fileName: string | null;
  objectUrl: string | null;
  durationSec: number;
  currentTimeSec: number;
  volume: number; // 0..1
  isMuted: boolean;
  syncEnabled: boolean;
  /** Offset in seconds (positive delays audio relative to tab; negative advances audio) */
  offsetSec: number;
  syncPoints: AudioSyncPoint[];

  loadAudioFile: (file: File) => void;
  clearAudioFile: () => void;
  setDurationSec: (sec: number) => void;
  setCurrentTimeSec: (sec: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleSyncEnabled: () => void;
  setOffsetSec: (offset: number) => void;
  addSyncPoint: (barIndex: number, timeSec: number) => void;
  removeSyncPoint: (barIndex: number) => void;
  clearSyncPoints: () => void;
}

export const useAudioTrackStore = create<AudioTrackState>((set, get) => ({
  fileName: null,
  objectUrl: null,
  durationSec: 0,
  currentTimeSec: 0,
  volume: 0.85,
  isMuted: false,
  syncEnabled: true,
  offsetSec: 0,
  syncPoints: [],

  loadAudioFile: (file) => {
    const prev = get().objectUrl;
    if (prev) URL.revokeObjectURL(prev);
    const objectUrl = URL.createObjectURL(file);
    set({
      fileName: file.name,
      objectUrl,
      durationSec: 0,
      currentTimeSec: 0,
      offsetSec: 0,
      syncPoints: [],
      syncEnabled: true,
    });
  },

  clearAudioFile: () => {
    const prev = get().objectUrl;
    if (prev) URL.revokeObjectURL(prev);
    set({
      fileName: null,
      objectUrl: null,
      durationSec: 0,
      currentTimeSec: 0,
      offsetSec: 0,
      syncPoints: [],
    });
  },

  setDurationSec: (durationSec) => set({ durationSec }),
  setCurrentTimeSec: (currentTimeSec) => set({ currentTimeSec }),
  setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)) }),
  toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),
  toggleSyncEnabled: () => set((s) => ({ syncEnabled: !s.syncEnabled })),
  setOffsetSec: (offsetSec) =>
    set({ offsetSec: Math.round(offsetSec * 100) / 100 }),

  addSyncPoint: (barIndex, timeSec) =>
    set((s) => {
      const filtered = s.syncPoints.filter((p) => p.barIndex !== barIndex);
      return {
        syncPoints: [
          ...filtered,
          { barIndex, timeSec: Math.max(0, Math.round(timeSec * 100) / 100) },
        ].sort((a, b) => a.barIndex - b.barIndex),
      };
    }),

  removeSyncPoint: (barIndex) =>
    set((s) => ({
      syncPoints: s.syncPoints.filter((p) => p.barIndex !== barIndex),
    })),

  clearSyncPoints: () => set({ syncPoints: [] }),
}));

