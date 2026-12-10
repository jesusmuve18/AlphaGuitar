export type ScoreLayoutMode = 'page' | 'horizontal';
export type SheetTheme = 'dark' | 'paper';

export interface TrackMetadata {
  index: number;
  name: string;
  shortName: string;
  instrumentName: string;
  channel: number;
  program: number;
  isPercussion: boolean;
  tuningLabel: string;
  color: string;
  defaultVolume: number; // 0..1
  defaultBalance: number; // -1..1
}

export interface TrackMixerState {
  index: number;
  volume: number; // 0..1 (normalized gain multiplier for alphaTab)
  balance: number; // -1..1 (UI pan display; applied where supported)
  isMuted: boolean;
  isSolo: boolean;
}

export interface ScoreMetadata {
  title: string;
  subtitle: string;
  artist: string;
  album: string;
  tempo: number;
  barCount: number;
  fileName: string;
  sourceType: 'file' | 'demo';
}

export interface PlaybackRange {
  startTick: number;
  endTick: number;
  startBar: number;
  endBar: number;
}

export interface SoundFontOverlay {
  url: string;
  remapBank?: number;
  remapPreset?: number;
}

export interface SoundFontInfo {
  name: string;
  url: string;
  source: 'system' | 'bundled' | 'custom';
  overlays?: SoundFontOverlay[];
}

export const SUPPORTED_SCORE_EXTENSIONS = [
  '.gp',
  '.gp3',
  '.gp4',
  '.gp5',
  '.gpx',
  '.xml',
  '.mxl',
  '.musicxml',
  '.tex',
  '.alphatex',
] as const;

export const SUPPORTED_SCORE_ACCEPT = SUPPORTED_SCORE_EXTENSIONS.join(',');

