import { create } from 'zustand';

export type AppView = 'home' | 'studio';
export type RightInspectorTab = 'song' | 'track';
export type BottomPanelTab = 'mixer' | 'audio' | 'fretboard' | 'piano';

export interface OpenDocumentTab {
  id: string;
  title: string;
  subtitle?: string;
}

interface UIState {
  activeView: AppView;
  showLeftPalette: boolean;
  showBottomPanel: boolean;
  bottomPanelTab: BottomPanelTab;
  showRightInspector: boolean;
  rightInspectorTab: RightInspectorTab;

  commandPaletteOpen: boolean;
  addTrackModalOpen: boolean;
  chordModalOpen: boolean;
  helpModalOpen: boolean;
  goToBarModalOpen: boolean;
  accentPopoverOpen: boolean;
  isDesignMode: boolean;

  openTabs: OpenDocumentTab[];
  activeTabId: string | null;
  welcomeTabOpen: boolean;

  setActiveView: (view: AppView) => void;
  openWelcomeTab: () => void;
  closeWelcomeTab: () => void;
  toggleLeftPalette: () => void;
  toggleBottomPanel: () => void;
  setBottomPanelTab: (tab: BottomPanelTab) => void;
  openOrToggleBottomTab: (tab: BottomPanelTab) => void;
  toggleRightInspector: () => void;
  setRightInspectorTab: (tab: RightInspectorTab) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setAddTrackModalOpen: (open: boolean) => void;
  setChordModalOpen: (open: boolean) => void;
  setHelpModalOpen: (open: boolean) => void;
  setGoToBarModalOpen: (open: boolean) => void;
  setAccentPopoverOpen: (open: boolean) => void;
  setDesignMode: (enabled: boolean) => void;
  toggleDesignMode: () => void;
  upsertActiveTab: (title: string, subtitle?: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeView: 'home',
  showLeftPalette: true,
  showBottomPanel: true,
  bottomPanelTab: 'mixer',
  showRightInspector: true,
  rightInspectorTab: 'song',

  commandPaletteOpen: false,
  addTrackModalOpen: false,
  chordModalOpen: false,
  helpModalOpen: false,
  goToBarModalOpen: false,
  accentPopoverOpen: false,
  isDesignMode: false,

  openTabs: [{ id: 'tab-main', title: 'Midnight Riff (Demo)' }],
  activeTabId: 'tab-main',
  welcomeTabOpen: true,

  setActiveView: (activeView) =>
    set((s) => ({
      activeView,
      welcomeTabOpen: activeView === 'home' ? true : s.welcomeTabOpen,
    })),
  openWelcomeTab: () => set({ welcomeTabOpen: true, activeView: 'home' }),
  closeWelcomeTab: () => set({ welcomeTabOpen: false, activeView: 'studio' }),
  toggleLeftPalette: () => set((s) => ({ showLeftPalette: !s.showLeftPalette })),
  toggleBottomPanel: () => set((s) => ({ showBottomPanel: !s.showBottomPanel })),
  setBottomPanelTab: (bottomPanelTab) =>
    set({ bottomPanelTab, showBottomPanel: true }),
  openOrToggleBottomTab: (tab) =>
    set((s) =>
      s.showBottomPanel && s.bottomPanelTab === tab
        ? { showBottomPanel: false }
        : { showBottomPanel: true, bottomPanelTab: tab }
    ),
  toggleRightInspector: () =>
    set((s) => ({ showRightInspector: !s.showRightInspector })),
  setRightInspectorTab: (rightInspectorTab) =>
    set({ rightInspectorTab, showRightInspector: true }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setAddTrackModalOpen: (addTrackModalOpen) => set({ addTrackModalOpen }),
  setChordModalOpen: (chordModalOpen) => set({ chordModalOpen }),
  setHelpModalOpen: (helpModalOpen) => set({ helpModalOpen }),
  setGoToBarModalOpen: (goToBarModalOpen) => set({ goToBarModalOpen }),
  setAccentPopoverOpen: (accentPopoverOpen) => set({ accentPopoverOpen }),
  setDesignMode: (isDesignMode) => set({ isDesignMode }),
  toggleDesignMode: () => set((s) => ({ isDesignMode: !s.isDesignMode })),
  upsertActiveTab: (title, subtitle) =>
    set((s) => {
      const id = s.activeTabId ?? 'tab-main';
      const exists = s.openTabs.some((t) => t.id === id);
      return {
        activeTabId: id,
        openTabs: exists
          ? s.openTabs.map((t) => (t.id === id ? { ...t, title, subtitle } : t))
          : [...s.openTabs, { id, title, subtitle }],
      };
    }),
}));
