import { create } from 'zustand';
import type { TrackMetadata, TrackMixerState } from '../types/music';

interface MixerState {
  channels: Record<number, TrackMixerState>;
  focusedTrackIndex: number | null;
  isMixerOpen: boolean;

  initFromTracks: (tracks: TrackMetadata[]) => void;
  setTrackVolume: (trackIndex: number, volume: number) => void;
  setTrackBalance: (trackIndex: number, balance: number) => void;
  toggleMute: (trackIndex: number) => void;
  toggleSolo: (trackIndex: number) => void;
  toggleFocus: (trackIndex: number) => void;
  setMixerOpen: (open: boolean) => void;
  resetMixer: () => void;
}

export const useMixerStore = create<MixerState>((set) => ({
  channels: {},
  focusedTrackIndex: null,
  isMixerOpen: true,

  initFromTracks: (tracks) => {
    const channels: Record<number, TrackMixerState> = {};
    for (const track of tracks) {
      channels[track.index] = {
        index: track.index,
        volume: 1.0,
        balance: track.defaultBalance,
        isMuted: false,
        isSolo: false,
      };
    }
    set({ channels, focusedTrackIndex: null });
  },

  setTrackVolume: (trackIndex, volume) =>
    set((state) => {
      const current = state.channels[trackIndex];
      if (!current) return state;
      return {
        channels: {
          ...state.channels,
          [trackIndex]: {
            ...current,
            volume: Math.min(1.5, Math.max(0, volume)),
          },
        },
      };
    }),

  setTrackBalance: (trackIndex, balance) =>
    set((state) => {
      const current = state.channels[trackIndex];
      if (!current) return state;
      return {
        channels: {
          ...state.channels,
          [trackIndex]: {
            ...current,
            balance: Math.min(1, Math.max(-1, balance)),
          },
        },
      };
    }),

  toggleMute: (trackIndex) =>
    set((state) => {
      const current = state.channels[trackIndex];
      if (!current) return state;
      return {
        channels: {
          ...state.channels,
          [trackIndex]: { ...current, isMuted: !current.isMuted },
        },
      };
    }),

  toggleSolo: (trackIndex) =>
    set((state) => {
      const current = state.channels[trackIndex];
      if (!current) return state;
      return {
        channels: {
          ...state.channels,
          [trackIndex]: { ...current, isSolo: !current.isSolo },
        },
      };
    }),

  toggleFocus: (trackIndex) =>
    set((state) => ({
      focusedTrackIndex:
        state.focusedTrackIndex === trackIndex ? null : trackIndex,
    })),

  setMixerOpen: (isMixerOpen) => set({ isMixerOpen }),

  resetMixer: () =>
    set((state) => {
      const next: Record<number, TrackMixerState> = {};
      for (const [key, ch] of Object.entries(state.channels)) {
        next[Number(key)] = {
          ...ch,
          volume: 1.0,
          balance: 0,
          isMuted: false,
          isSolo: false,
        };
      }
      return { channels: next, focusedTrackIndex: null };
    }),
}));

