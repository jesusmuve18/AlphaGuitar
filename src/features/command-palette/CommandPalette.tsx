import { Command } from 'cmdk';
import {
  AudioLines,
  Clock,
  Download,
  FilePlus2,
  FolderOpen,
  Guitar,
  Home,
  Hourglass,
  Moon,
  Music,
  Palette,
  Pencil,
  Piano,
  Play,
  Plus,
  Printer,
  Repeat,
  Search,
  Square,
  Sun,
  Undo2,
  Usb,
} from 'lucide-react';
import { midiBridge } from '../../core/audio/midiBridge';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import { useAudioEffectsStore } from '../../store/useAudioEffectsStore';
import { useEditorStore } from '../../store/useEditorStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useScoreStore } from '../../store/useScoreStore';
import { ACCENT_PRESETS, useThemeStore } from '../../store/useThemeStore';
import { useUIStore } from '../../store/useUIStore';

interface CommandPaletteProps {
  onOpenFile: () => void;
}

export function CommandPalette({ onOpenFile }: CommandPaletteProps) {
  const open = useUIStore((s) => s.commandPaletteOpen);
  const setOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const setActiveView = useUIStore((s) => s.setActiveView);
  const setAddTrackModalOpen = useUIStore((s) => s.setAddTrackModalOpen);
  const openOrToggleBottomTab = useUIStore((s) => s.openOrToggleBottomTab);
  const setGoToBarModalOpen = useUIStore((s) => s.setGoToBarModalOpen);

  const toggleThemeMode = useThemeStore((s) => s.toggleThemeMode);
  const themeMode = useThemeStore((s) => s.themeMode);
  const setAccentHex = useThemeStore((s) => s.setAccentHex);

  const createNewScore = useEditorStore((s) => s.createNewScore);
  const toggleEditMode = useEditorStore((s) => s.toggleEditMode);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const addBarAfterCursor = useEditorStore((s) => s.addBarAfterCursor);
  const clearCurrentBar = useEditorStore((s) => s.clearCurrentBar);
  const isPlaying = usePlayerStore((s) => s.isPlaying);

  if (!open) return null;

  const run = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div
      className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <Command
        className="w-full max-w-xl rounded-xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--ag-panel)',
          borderColor: 'var(--ag-border)',
          color: 'var(--ag-text)',
        }}
      >
        <div
          className="flex items-center gap-2.5 px-3.5 py-3 border-b"
          style={{ borderColor: 'var(--ag-border-subtle)' }}
        >
          <Search className="w-4 h-4 opacity-70 shrink-0" />
          <Command.Input
            autoFocus
            placeholder="Escribe un comando o busca una acción..."
            className="w-full bg-transparent text-sm focus:outline-none"
          />
          <kbd
            className="text-[10px] font-mono px-1.5 py-0.5 rounded border"
            style={{
              backgroundColor: 'var(--ag-input)',
              borderColor: 'var(--ag-border)',
              color: 'var(--ag-text-muted)',
            }}
          >
            ESC
          </kbd>
        </div>

        <Command.List className="max-h-96 overflow-y-auto p-2 space-y-2 text-xs">
          <Command.Empty
            className="py-8 text-center text-xs"
            style={{ color: 'var(--ag-text-muted)' }}
          >
            No se encontraron comandos coincidentes.
          </Command.Empty>

          <Command.Group heading="Archivo y Proyecto" className="space-y-0.5">
            <CommandItem
              icon={Home}
              label="Ir a la ventana de inicio"
              onSelect={() => run(() => setActiveView('home'))}
            />
            <CommandItem
              icon={FilePlus2}
              label="Nuevo archivo en blanco"
              shortcut="Ctrl+N"
              onSelect={() =>
                run(() => {
                  setActiveView('studio');
                  alphaTabBridge.scheduleOnReady(() => createNewScore());
                })
              }
            />
            <CommandItem
              icon={FolderOpen}
              label="Abrir archivo local (.gp, .gp5, .gpx, MusicXML, .tex)"
              shortcut="Ctrl+O"
              onSelect={() => run(onOpenFile)}
            />
            <CommandItem
              icon={Download}
              label="Exportar como AlphaTex (.alphaTex)"
              onSelect={() => run(() => alphaTabBridge.exportAlphaTex())}
            />
            <CommandItem
              icon={Download}
              label="Exportar como MIDI Estándar (.mid)"
              onSelect={() => run(() => alphaTabBridge.exportMidi())}
            />
            <CommandItem
              icon={Download}
              label="Exportar como Guitar Pro 7/8 (.gp)"
              onSelect={() => run(() => alphaTabBridge.exportGp7())}
            />
            <CommandItem
              icon={Printer}
              label="Imprimir / Exportar a PDF"
              onSelect={() => run(() => alphaTabBridge.printScore())}
            />
          </Command.Group>

          <Command.Group heading="Reproducción" className="space-y-0.5">
            <CommandItem
              icon={Play}
              label={isPlaying ? 'Pausar reproducción' : 'Reproducir desde cursor'}
              shortcut="Espacio"
              onSelect={() => run(() => alphaTabBridge.playPause())}
            />
            <CommandItem
              icon={Square}
              label="Detener y volver al inicio"
              shortcut="Esc"
              onSelect={() => run(() => alphaTabBridge.stop())}
            />
            <CommandItem
              icon={Repeat}
              label="Activar / Desactivar Bucle (Loop)"
              shortcut="L"
              onSelect={() => run(() => alphaTabBridge.toggleLoop())}
            />
            <CommandItem
              icon={Clock}
              label="Activar / Desactivar Metrónomo"
              shortcut="M"
              onSelect={() => run(() => alphaTabBridge.toggleMetronome())}
            />
            <CommandItem
              icon={Hourglass}
              label="Activar / Desactivar Cuenta atrás"
              shortcut="C"
              onSelect={() => run(() => alphaTabBridge.toggleCountIn())}
            />
          </Command.Group>

          <Command.Group heading="Edición y Pistas" className="space-y-0.5">
            <CommandItem
              icon={Pencil}
              label="Alternar Modo Edición"
              shortcut="E"
              onSelect={() => run(toggleEditMode)}
            />
            <CommandItem
              icon={Plus}
              label="Añadir nueva pista (Guitarra 6/7/8c, Bajo, Batería, Piano)"
              onSelect={() => run(() => setAddTrackModalOpen(true))}
            />
            <CommandItem
              icon={Plus}
              label="Añadir compás en blanco"
              shortcut="Shift+Enter"
              onSelect={() => run(addBarAfterCursor)}
            />
            <CommandItem
              icon={Undo2}
              label="Vaciar compás actual"
              onSelect={() => run(clearCurrentBar)}
            />
            <CommandItem
              icon={Undo2}
              label="Deshacer último cambio"
              shortcut="Ctrl+Z"
              onSelect={() => run(undo)}
            />
            <CommandItem
              icon={Undo2}
              label="Rehacer cambio"
              shortcut="Ctrl+Y"
              onSelect={() => run(redo)}
            />
          </Command.Group>

          <Command.Group heading="Vistas, Audio Pro y MIDI" className="space-y-0.5">
            <CommandItem
              icon={Search}
              label="Ir al compás..."
              shortcut="Ctrl+G"
              onSelect={() => run(() => setGoToBarModalOpen(true))}
            />
            <CommandItem
              icon={Music}
              label="Diagrama de acorde (Librería y editor)..."
              onSelect={() =>
                run(() => {
                  useEditorStore.getState().setEditMode(true);
                  useUIStore.getState().setChordModalOpen(true);
                })
              }
            />
            <CommandItem
              icon={Music}
              label="Alternar notación de acordes: C D E ↔ Do Re Mi"
              onSelect={() =>
                run(() =>
                  alphaTabBridge.setChordNotation(
                    useScoreStore.getState().chordNotation === 'american'
                      ? 'latin'
                      : 'american'
                  )
                )
              }
            />
            <CommandItem
              icon={AudioLines}
              label="Modo Diseño: Redimensionar compases y sistemas (Guitar Pro 8)"
              onSelect={() =>
                run(() => {
                  const ui = useUIStore.getState();
                  if (
                    !ui.isDesignMode &&
                    useScoreStore.getState().layoutMode !== 'page'
                  ) {
                    alphaTabBridge.setLayoutMode('page');
                  }
                  ui.toggleDesignMode();
                })
              }
            />
            <CommandItem
              icon={AudioLines}
              label="Mostrar Pedales, Caja Acústica y Mastering (Web Audio API)"
              onSelect={() =>
                run(() => useAudioEffectsStore.getState().setPedalboardOpen(true))
              }
            />
            <CommandItem
              icon={AudioLines}
              label="Mostrar / Ocultar Pista de Audio Externa (MP3/WAV/OGG)"
              onSelect={() => run(() => openOrToggleBottomTab('audio'))}
            />
            <CommandItem
              icon={Guitar}
              label="Mostrar / Ocultar Diapasón Interactivo"
              onSelect={() => run(() => openOrToggleBottomTab('fretboard'))}
            />
            <CommandItem
              icon={Piano}
              label="Mostrar / Ocultar Teclado Virtual"
              onSelect={() => run(() => openOrToggleBottomTab('piano'))}
            />
            <CommandItem
              icon={Usb}
              label="Conectar dispositivos Web MIDI"
              onSelect={() => run(() => void midiBridge.connect())}
            />
          </Command.Group>

          <Command.Group heading="Apariencia y Color de Resalte" className="space-y-0.5">
            <CommandItem
              icon={themeMode === 'dark' ? Sun : Moon}
              label={
                themeMode === 'dark'
                  ? 'Cambiar interfaz a Tema Claro'
                  : 'Cambiar interfaz a Tema Oscuro'
              }
              onSelect={() => run(toggleThemeMode)}
            />
            {ACCENT_PRESETS.map((preset) => (
              <CommandItem
                key={preset.id}
                icon={Palette}
                label={`Color de resalte: ${preset.name}`}
                swatch={preset.hex}
                onSelect={() => run(() => setAccentHex(preset.hex))}
              />
            ))}
          </Command.Group>
        </Command.List>
      </Command>
    </div>
  );
}

interface CommandItemProps {
  icon: typeof Search;
  label: string;
  shortcut?: string;
  swatch?: string;
  onSelect: () => void;
}

function CommandItem({
  icon: Icon,
  label,
  shortcut,
  swatch,
  onSelect,
}: CommandItemProps) {
  return (
    <Command.Item
      value={label}
      onSelect={onSelect}
      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg cursor-pointer data-[selected=true]:bg-[rgba(var(--ag-accent-rgb),0.18)]"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {swatch ? (
          <span
            className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/25"
            style={{ backgroundColor: swatch }}
          />
        ) : (
          <Icon className="w-3.5 h-3.5 opacity-75 shrink-0" />
        )}
        <span className="truncate">{label}</span>
      </div>
      {shortcut && (
        <kbd
          className="text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0"
          style={{
            backgroundColor: 'var(--ag-input)',
            borderColor: 'var(--ag-border)',
            color: 'var(--ag-text-muted)',
          }}
        >
          {shortcut}
        </kbd>
      )}
    </Command.Item>
  );
}

