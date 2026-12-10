import { useEffect, useRef, useState } from 'react';
import { midiBridge } from '../../core/audio/midiBridge';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import { useAudioEffectsStore } from '../../store/useAudioEffectsStore';
import { useEditorStore } from '../../store/useEditorStore';
import { useScoreStore } from '../../store/useScoreStore';
import { useThemeStore } from '../../store/useThemeStore';
import { useUIStore } from '../../store/useUIStore';

interface MenuItem {
  label: string;
  shortcut?: string;
  action?: () => void;
  divider?: boolean;
}

interface MenuGroup {
  id: string;
  label: string;
  items: MenuItem[];
}

interface MenuBarProps {
  onOpenFile: () => void;
  onOpenSoundFont: () => void;
}

export function MenuBar({ onOpenFile, onOpenSoundFont }: MenuBarProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const setActiveView = useUIStore((s) => s.setActiveView);
  const toggleLeftPalette = useUIStore((s) => s.toggleLeftPalette);
  const toggleBottomPanel = useUIStore((s) => s.toggleBottomPanel);
  const openOrToggleBottomTab = useUIStore((s) => s.openOrToggleBottomTab);
  const toggleRightInspector = useUIStore((s) => s.toggleRightInspector);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const setAddTrackModalOpen = useUIStore((s) => s.setAddTrackModalOpen);
  const setHelpModalOpen = useUIStore((s) => s.setHelpModalOpen);
  const setGoToBarModalOpen = useUIStore((s) => s.setGoToBarModalOpen);

  const toggleThemeMode = useThemeStore((s) => s.toggleThemeMode);
  const createNewScore = useEditorStore((s) => s.createNewScore);
  const toggleEditMode = useEditorStore((s) => s.toggleEditMode);
  const copySelection = useEditorStore((s) => s.copySelection);
  const cutSelection = useEditorStore((s) => s.cutSelection);
  const pasteAtCursor = useEditorStore((s) => s.pasteAtCursor);
  const repeatPreviousBeat = useEditorStore((s) => s.repeatPreviousBeat);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const addBarAfterCursor = useEditorStore((s) => s.addBarAfterCursor);
  const clearCurrentBar = useEditorStore((s) => s.clearCurrentBar);
  const deleteCurrentBar = useEditorStore((s) => s.deleteCurrentBar);
  const toggleBarRepeat = useEditorStore((s) => s.toggleBarRepeat);
  const stepDuration = useEditorStore((s) => s.stepDuration);
  const toggleDottedAtCursor = useEditorStore((s) => s.toggleDottedAtCursor);
  const toggleRestAtCursor = useEditorStore((s) => s.toggleRestAtCursor);
  const toggleTechniqueAtCursor = useEditorStore((s) => s.toggleTechniqueAtCursor);
  const setBarSectionTitle = useEditorStore((s) => s.setBarSectionTitle);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, []);

  const menus: MenuGroup[] = [
    {
      id: 'file',
      label: 'Archivo',
      items: [
        {
          label: 'Ventana de inicio',
          action: () => setActiveView('home'),
        },
        {
          label: 'Nuevo archivo',
          shortcut: 'Ctrl+N',
          action: () => {
            setActiveView('studio');
            alphaTabBridge.scheduleOnReady(() => createNewScore());
          },
        },
        {
          label: 'Abrir archivo...',
          shortcut: 'Ctrl+O',
          action: onOpenFile,
        },
        { label: '', divider: true },
        {
          label: 'Exportar AlphaTex (.alphaTex)',
          action: () => alphaTabBridge.exportAlphaTex(),
        },
        {
          label: 'Exportar MIDI (.mid)',
          action: () => alphaTabBridge.exportMidi(),
        },
        {
          label: 'Exportar Guitar Pro (.gp)',
          action: () => alphaTabBridge.exportGp7(),
        },
        {
          label: 'Imprimir / PDF...',
          action: () => alphaTabBridge.printScore(),
        },
      ],
    },
    {
      id: 'edit',
      label: 'Editar',
      items: [
        { label: 'Deshacer', shortcut: 'Ctrl+Z', action: undo },
        { label: 'Rehacer', shortcut: 'Ctrl+Y', action: redo },
        { label: '', divider: true },
        { label: 'Cortar', shortcut: 'Ctrl+X', action: cutSelection },
        { label: 'Copiar', shortcut: 'Ctrl+C', action: copySelection },
        { label: 'Pegar', shortcut: 'Ctrl+V', action: pasteAtCursor },
        { label: 'Repetir pulso anterior', shortcut: 'C', action: repeatPreviousBeat },
        { label: '', divider: true },
        { label: 'Ir al compás...', shortcut: 'Ctrl+G', action: () => setGoToBarModalOpen(true) },
        { label: 'Alternar Modo Edición', shortcut: 'E', action: toggleEditMode },
        {
          label: 'Paleta de Comandos...',
          shortcut: 'Ctrl+K / Ctrl+E',
          action: () => setCommandPaletteOpen(true),
        },
      ],
    },
    {
      id: 'track',
      label: 'Pista',
      items: [
        {
          label: 'Añadir nueva pista...',
          action: () => setAddTrackModalOpen(true),
        },
        {
          label: 'Alternar ver todas las pistas',
          action: () => {
            useScoreStore
              .getState()
              .toggleAllTracks(useEditorStore.getState().cursor.trackIndex);
            const updated = useScoreStore.getState().selectedTrackIndices;
            alphaTabBridge.renderSelectedTracks(updated);
          },
        },
      ],
    },
    {
      id: 'bar',
      label: 'Compás',
      items: [
        {
          label: 'Añadir compás en blanco',
          shortcut: 'Shift+Enter',
          action: addBarAfterCursor,
        },
        { label: 'Vaciar compás actual', action: clearCurrentBar },
        { label: 'Eliminar compás actual', action: deleteCurrentBar },
        { label: '', divider: true },
        {
          label: 'Inicio de repetición |:',
          action: () => toggleBarRepeat('start'),
        },
        {
          label: 'Fin de repetición :|',
          action: () => toggleBarRepeat('end'),
        },
      ],
    },
    {
      id: 'note',
      label: 'Nota',
      items: [
        {
          label: 'Alargar duración',
          shortcut: '-',
          action: () => stepDuration('longer'),
        },
        {
          label: 'Acortar duración',
          shortcut: '+',
          action: () => stepDuration('shorter'),
        },
        { label: 'Puntillo', shortcut: '.', action: toggleDottedAtCursor },
        { label: 'Silencio', shortcut: 'R', action: toggleRestAtCursor },
        { label: '', divider: true },
        {
          label: 'Diagrama de acorde…',
          shortcut: 'A',
          action: () => {
            useEditorStore.getState().setEditMode(true);
            useUIStore.getState().setChordModalOpen(true);
          },
        },
      ],
    },
    {
      id: 'effects',
      label: 'Efectos',
      items: [
        {
          label: 'Hammer-On / Pull-Off',
          shortcut: 'H',
          action: () => toggleTechniqueAtCursor('hammerPull'),
        },
        {
          label: 'Bend (½ / Full / Release)',
          shortcut: 'B',
          action: () => toggleTechniqueAtCursor('bend'),
        },
        {
          label: 'Slide',
          shortcut: 'S',
          action: () => toggleTechniqueAtCursor('slide'),
        },
        {
          label: 'Palm Mute',
          shortcut: 'P',
          action: () => toggleTechniqueAtCursor('palmMute'),
        },
        {
          label: 'Vibrato',
          shortcut: 'V',
          action: () => toggleTechniqueAtCursor('vibrato'),
        },
        {
          label: 'Let Ring',
          action: () => toggleTechniqueAtCursor('letRing'),
        },
        {
          label: 'Armónico Natural',
          shortcut: 'N',
          action: () => toggleTechniqueAtCursor('naturalHarmonic'),
        },
        {
          label: 'Dead Note (X)',
          shortcut: 'X',
          action: () => toggleTechniqueAtCursor('deadNote'),
        },
      ],
    },
    {
      id: 'section',
      label: 'Sección',
      items: [
        {
          label: 'Marcar como Intro',
          action: () => setBarSectionTitle('Intro'),
        },
        {
          label: 'Marcar como Verso',
          action: () => setBarSectionTitle('Verso'),
        },
        {
          label: 'Marcar como Estribillo',
          action: () => setBarSectionTitle('Estribillo'),
        },
        {
          label: 'Marcar como Solo',
          action: () => setBarSectionTitle('Solo'),
        },
        {
          label: 'Quitar marca de sección',
          action: () => setBarSectionTitle(undefined),
        },
      ],
    },
    {
      id: 'tools',
      label: 'Herramientas',
      items: [
        {
          label: 'Paleta de Comandos',
          shortcut: 'Ctrl+K / Ctrl+E',
          action: () => setCommandPaletteOpen(true),
        },
        {
          label: 'Comprobar duración de compases',
          shortcut: 'F4',
          action: () => {
            const idx = useEditorStore.getState().findNextInvalidBarIndex();
            if (idx !== null) alphaTabBridge.jumpToBar(idx);
          },
        },
        {
          label: 'Pista de Audio Externa (MP3/WAV/OGG)',
          action: () => openOrToggleBottomTab('audio'),
        },
        {
          label: 'Diapasón Interactivo',
          action: () => openOrToggleBottomTab('fretboard'),
        },
        {
          label: 'Teclado Virtual',
          action: () => openOrToggleBottomTab('piano'),
        },
      ],
    },
    {
      id: 'sound',
      label: 'Sonido',
      items: [
        {
          label: 'Reproducir / Pausar',
          shortcut: 'Espacio',
          action: () => alphaTabBridge.playPause(),
        },
        {
          label: 'Detener',
          shortcut: 'Esc',
          action: () => alphaTabBridge.stop(),
        },
        {
          label: 'Metrónomo',
          shortcut: 'M',
          action: () => alphaTabBridge.toggleMetronome(),
        },
        {
          label: 'Cuenta atrás',
          shortcut: 'C',
          action: () => alphaTabBridge.toggleCountIn(),
        },
        { label: '', divider: true },
        {
          label: 'Mostrar pedales y mastering (Web Audio)...',
          action: () => useAudioEffectsStore.getState().setPedalboardOpen(true),
        },
        { label: 'Cargar SoundFont (.sf2/.sf3)...', action: onOpenSoundFont },
        {
          label: 'Conectar Web MIDI',
          action: () => void midiBridge.connect(),
        },
      ],
    },
    {
      id: 'view',
      label: 'Ver',
      items: [
        { label: 'Panel Izquierdo (Paleta)', shortcut: 'F2 / Ctrl+B', action: toggleLeftPalette },
        { label: 'Panel Inferior (Mixer / Audio / Diapasón)', shortcut: 'F8 / Ctrl+J', action: toggleBottomPanel },
        { label: 'Panel Derecho (Inspector)', shortcut: 'F5 / F6', action: toggleRightInspector },
        { label: '', divider: true },
        {
          label: 'Modo Diseño (Redimensionar compases y sistemas)',
          action: () => {
            const ui = useUIStore.getState();
            if (!ui.isDesignMode && useScoreStore.getState().layoutMode !== 'page') {
              alphaTabBridge.setLayoutMode('page');
            }
            ui.toggleDesignMode();
          },
        },
        {
          label: 'Restablecer diseño automático de compases',
          action: () => alphaTabBridge.resetDesignLayout(),
        },
        { label: '', divider: true },
        {
          label: 'Cifrado de acordes: C D E / Do Re Mi',
          action: () =>
            alphaTabBridge.setChordNotation(
              useScoreStore.getState().chordNotation === 'american'
                ? 'latin'
                : 'american'
            ),
        },
        {
          label: 'Hoja Modo Oscuro / Papel',
          action: () =>
            alphaTabBridge.setSheetTheme(
              useScoreStore.getState().sheetTheme === 'dark' ? 'paper' : 'dark'
            ),
        },
        {
          label: 'Alternar Tema Oscuro / Claro de la App',
          action: toggleThemeMode,
        },
      ],
    },
    {
      id: 'window',
      label: 'Ventana',
      items: [
        { label: 'Ir a Inicio', action: () => setActiveView('home') },
        { label: 'Ir al Estudio', action: () => setActiveView('studio') },
      ],
    },
    {
      id: 'help',
      label: 'Ayuda',
      items: [
        {
          label: 'Guía de atajos de teclado',
          action: () => setHelpModalOpen(true),
        },
        {
          label: 'Paleta de Comandos (Ctrl+K)',
          shortcut: 'Ctrl+K',
          action: () => setCommandPaletteOpen(true),
        },
      ],
    },
  ];

  return (
    <nav
      ref={barRef}
      className="shrink-0 h-7 px-2 flex items-center gap-0.5 text-[11px] border-b select-none z-40"
      style={{
        backgroundColor: 'var(--ag-panel-alt)',
        borderColor: 'var(--ag-border-subtle)',
        color: 'var(--ag-text-secondary)',
      }}
    >
      {menus.map((menu) => {
        const isOpen = openMenuId === menu.id;
        return (
          <div key={menu.id} className="relative">
            <button
              type="button"
              onClick={() => setOpenMenuId(isOpen ? null : menu.id)}
              onMouseEnter={() => {
                if (openMenuId !== null) setOpenMenuId(menu.id);
              }}
              className="px-2 py-0.5 rounded transition cursor-pointer"
              style={{
                backgroundColor: isOpen
                  ? 'rgba(var(--ag-accent-rgb), 0.2)'
                  : 'transparent',
                color: isOpen ? 'var(--ag-accent)' : 'var(--ag-text-secondary)',
              }}
            >
              {menu.label}
            </button>

            {isOpen && (
              <div
                className="absolute left-0 top-full mt-0.5 w-60 rounded-lg border shadow-2xl py-1 z-50"
                style={{
                  backgroundColor: 'var(--ag-panel)',
                  borderColor: 'var(--ag-border)',
                  color: 'var(--ag-text)',
                }}
              >
                {menu.items.map((item, idx) =>
                  item.divider ? (
                    <div
                      key={idx}
                      className="my-1 border-t"
                      style={{ borderColor: 'var(--ag-border-subtle)' }}
                    />
                  ) : (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        item.action?.();
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between transition cursor-pointer hover:bg-[rgba(var(--ag-accent-rgb),0.16)]"
                    >
                      <span>{item.label}</span>
                      {item.shortcut && (
                        <span
                          className="text-[10px] font-mono"
                          style={{ color: 'var(--ag-text-muted)' }}
                        >
                          {item.shortcut}
                        </span>
                      )}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

