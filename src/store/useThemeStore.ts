import { create } from 'zustand';

export type AppThemeMode = 'dark' | 'light';

export interface AccentPreset {
  id: string;
  name: string;
  hex: string;
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { id: 'pastel-purple', name: 'Morado Pastel', hex: '#c084fc' },
  { id: 'soft-lavender', name: 'Lavanda', hex: '#a78bfa' },
  { id: 'pastel-orchid', name: 'Orquídea', hex: '#d8b4fe' },
  { id: 'pastel-pink', name: 'Rosa Pastel', hex: '#f472b6' },
  { id: 'gp-blue', name: 'Azul GP8', hex: '#60a5fa' },
  { id: 'mint', name: 'Menta', hex: '#34d399' },
  { id: 'amber', name: 'Ámbar', hex: '#fbbf24' },
];

const STORAGE_THEME_KEY = 'alphaguitar.themeMode';
const STORAGE_ACCENT_KEY = 'alphaguitar.accentHex';
const DEFAULT_ACCENT = '#c084fc';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [192, 132, 252];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function getContrastColor(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#15121e' : '#ffffff';
}

export function applyThemeToDocument(mode: AppThemeMode, accentHex: string): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('dark', 'light');
  root.classList.add(mode);

  const [r, g, b] = hexToRgb(accentHex);
  root.style.setProperty('--ag-accent', accentHex);
  root.style.setProperty('--ag-accent-rgb', `${r}, ${g}, ${b}`);
  root.style.setProperty('--ag-accent-contrast', getContrastColor(accentHex));
}

function readInitialTheme(): AppThemeMode {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem(STORAGE_THEME_KEY);
  return stored === 'light' ? 'light' : 'dark';
}

function readInitialAccent(): string {
  if (typeof window === 'undefined') return DEFAULT_ACCENT;
  const stored = window.localStorage.getItem(STORAGE_ACCENT_KEY);
  return stored && /^#[0-9a-fA-F]{6}$/.test(stored) ? stored : DEFAULT_ACCENT;
}

interface ThemeState {
  themeMode: AppThemeMode;
  accentHex: string;

  setThemeMode: (mode: AppThemeMode) => void;
  toggleThemeMode: () => void;
  setAccentHex: (hex: string) => void;
  initTheme: () => void;
}

const initialTheme = readInitialTheme();
const initialAccent = readInitialAccent();

export const useThemeStore = create<ThemeState>((set, get) => ({
  themeMode: initialTheme,
  accentHex: initialAccent,

  initTheme: () => {
    const { themeMode, accentHex } = get();
    applyThemeToDocument(themeMode, accentHex);
  },

  setThemeMode: (themeMode) => {
    const { accentHex } = get();
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, themeMode);
    } catch {
      // ignore storage quota errors
    }
    applyThemeToDocument(themeMode, accentHex);
    set({ themeMode });
  },

  toggleThemeMode: () => {
    const next: AppThemeMode = get().themeMode === 'dark' ? 'light' : 'dark';
    get().setThemeMode(next);
  },

  setAccentHex: (accentHex) => {
    if (!/^#[0-9a-fA-F]{6}$/.test(accentHex)) return;
    const { themeMode } = get();
    try {
      window.localStorage.setItem(STORAGE_ACCENT_KEY, accentHex);
    } catch {
      // ignore
    }
    applyThemeToDocument(themeMode, accentHex);
    set({ accentHex });
  },
}));

