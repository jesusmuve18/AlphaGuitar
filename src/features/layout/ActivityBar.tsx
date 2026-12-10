import {
  AudioLines,
  Command,
  FileMusic,
  Guitar,
  Home,
  Keyboard,
  Moon,
  Music,
  Piano,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { useThemeStore } from '../../store/useThemeStore';
import { useUIStore, type BottomPanelTab } from '../../store/useUIStore';

/**
 * VSCode-inspired slim left Activity Bar (44px) for switching between
 * Inicio, Partitura, Editing Palette, Mixer/Global View, External Audio, Fretboard, and Piano.
 */
export function ActivityBar() {
  const activeView = useUIStore((s) => s.activeView);
  const setActiveView = useUIStore((s) => s.setActiveView);
  const showLeftPalette = useUIStore((s) => s.showLeftPalette);
  const toggleLeftPalette = useUIStore((s) => s.toggleLeftPalette);
  const showBottomPanel = useUIStore((s) => s.showBottomPanel);
  const bottomPanelTab = useUIStore((s) => s.bottomPanelTab);
  const setBottomPanelTab = useUIStore((s) => s.setBottomPanelTab);
  const openOrToggleBottomTab = useUIStore((s) => s.openOrToggleBottomTab);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const setHelpModalOpen = useUIStore((s) => s.setHelpModalOpen);

  const themeMode = useThemeStore((s) => s.themeMode);
  const toggleThemeMode = useThemeStore((s) => s.toggleThemeMode);

  const isStudio = activeView === 'studio';

  const handlePaletteClick = () => {
    if (!isStudio) {
      setActiveView('studio');
      if (!showLeftPalette) toggleLeftPalette();
      return;
    }
    toggleLeftPalette();
  };

  const handleBottomTabClick = (tab: BottomPanelTab) => {
    if (!isStudio) {
      setActiveView('studio');
      setBottomPanelTab(tab);
      return;
    }
    openOrToggleBottomTab(tab);
  };

  const viewItems = [
    {
      id: 'home',
      icon: Home,
      title: activeView === 'home' ? 'Volver a la canción' : 'Inicio',
      active: activeView === 'home',
      onClick: () => setActiveView(activeView === 'home' ? 'studio' : 'home'),
    },
    {
      id: 'score',
      icon: FileMusic,
      title: 'Partitura abierta',
      active: isStudio,
      onClick: () => setActiveView('studio'),
    },
  ];

  const panelItems = [
    {
      id: 'palette',
      icon: Music,
      title: 'Paleta de Edición Musical (F2 / Ctrl+B)',
      active: isStudio && showLeftPalette,
      onClick: handlePaletteClick,
    },
    {
      id: 'mixer',
      icon: SlidersHorizontal,
      title: 'Mezclador y Global View (F8 / Ctrl+J)',
      active: isStudio && showBottomPanel && bottomPanelTab === 'mixer',
      onClick: () => handleBottomTabClick('mixer'),
    },
    {
      id: 'audio',
      icon: AudioLines,
      title: 'Pista de Audio Externa sincronizada',
      active: isStudio && showBottomPanel && bottomPanelTab === 'audio',
      onClick: () => handleBottomTabClick('audio'),
    },
    {
      id: 'fretboard',
      icon: Guitar,
      title: 'Diapasón Interactivo',
      active: isStudio && showBottomPanel && bottomPanelTab === 'fretboard',
      onClick: () => handleBottomTabClick('fretboard'),
    },
    {
      id: 'piano',
      icon: Piano,
      title: 'Teclado Virtual',
      active: isStudio && showBottomPanel && bottomPanelTab === 'piano',
      onClick: () => handleBottomTabClick('piano'),
    },
  ];

  const renderItem = ({
    id,
    icon: Icon,
    title,
    active,
    onClick,
  }: {
    id: string;
    icon: typeof Home;
    title: string;
    active: boolean;
    onClick: () => void;
  }) => (
    <button
      key={id}
      type="button"
      onClick={onClick}
      title={title}
      className={`relative w-full h-10 flex items-center justify-center transition cursor-pointer ${
        active ? 'opacity-100' : 'opacity-55 hover:opacity-95'
      }`}
      style={{ color: active ? 'var(--ag-accent)' : 'var(--ag-text)' }}
    >
      {active && (
        <span
          className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r"
          style={{ backgroundColor: 'var(--ag-accent)' }}
        />
      )}
      <Icon className="w-[18px] h-[18px]" />
    </button>
  );

  return (
    <aside
      className="w-11 shrink-0 border-r flex flex-col items-center justify-between py-2 select-none"
      style={{
        backgroundColor: 'var(--ag-activity)',
        borderColor: 'var(--ag-border)',
      }}
    >
      <div className="flex flex-col items-center gap-1 w-full">
        {viewItems.map(renderItem)}
        <div
          className="w-5 h-px my-1"
          style={{ backgroundColor: 'var(--ag-border)' }}
        />
        {panelItems.map(renderItem)}
      </div>

      <div className="flex flex-col items-center gap-1 w-full">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          title="Paleta de Comandos (Ctrl+K / Ctrl+E)"
          className="w-full h-9 flex items-center justify-center opacity-55 hover:opacity-100 transition cursor-pointer"
        >
          <Command className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setHelpModalOpen(true)}
          title="Guía y atajos de teclado (F1)"
          className="w-full h-9 flex items-center justify-center opacity-55 hover:opacity-100 transition cursor-pointer"
        >
          <Keyboard className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={toggleThemeMode}
          title={
            themeMode === 'dark'
              ? 'Cambiar a tema claro'
              : 'Cambiar a tema oscuro'
          }
          className="w-full h-9 flex items-center justify-center opacity-55 hover:opacity-100 transition cursor-pointer"
        >
          {themeMode === 'dark' ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>
    </aside>
  );
}
