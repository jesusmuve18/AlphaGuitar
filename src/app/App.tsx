import { useCallback, useEffect, useRef } from 'react';
import { alphaTabBridge } from '../core/notation/alphaTabBridge';
import {
  isTauriRuntime,
  openScoreFileNative,
} from '../core/storage/fileAdapter';
import { PedalboardPanel } from '../features/audio-effects/PedalboardPanel';
import { CommandPalette } from '../features/command-palette/CommandPalette';
import { AddTrackModal } from '../features/editor-palette/AddTrackModal';
import { ChordDiagramModal } from '../features/editor-palette/ChordDiagramModal';
import { EditorPalette } from '../features/editor-palette/EditorPalette';
import { GoToBarModal } from '../features/editor-palette/GoToBarModal';
import { HelpModal } from '../features/help/HelpModal';
import { HomeScreen } from '../features/home/HomeScreen';
import { RightInspectorPanel } from '../features/inspector/RightInspectorPanel';
import { ActivityBar } from '../features/layout/ActivityBar';
import { BottomPanel } from '../features/layout/BottomPanel';
import { StatusBar } from '../features/layout/StatusBar';
import { MenuBar } from '../features/menubar/MenuBar';
import { TabViewport } from '../features/tab-viewer/TabViewport';
import { TransportBar } from '../features/transport/TransportBar';
import { useThemeStore } from '../store/useThemeStore';
import { useUIStore } from '../store/useUIStore';
import { SUPPORTED_SCORE_ACCEPT } from '../types/music';
import { KeyboardManager } from './KeyboardManager';

export function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sfInputRef = useRef<HTMLInputElement>(null);

  const activeView = useUIStore((s) => s.activeView);
  const setActiveView = useUIStore((s) => s.setActiveView);
  const addTrackModalOpen = useUIStore((s) => s.addTrackModalOpen);
  const setAddTrackModalOpen = useUIStore((s) => s.setAddTrackModalOpen);
  const initTheme = useThemeStore((s) => s.initTheme);

  useEffect(() => {
    initTheme();
  }, [initTheme]);

  const handleOpenFile = useCallback(async () => {
    if (isTauriRuntime()) {
      const opened = await openScoreFileNative();
      if (opened) {
        setActiveView('studio');
        alphaTabBridge.scheduleOnReady(() => {
          void alphaTabBridge.loadFromBuffer(opened.name, opened.buffer);
        });
      }
      return;
    }
    fileInputRef.current?.click();
  }, [setActiveView]);

  const handleOpenSoundFont = useCallback(() => {
    sfInputRef.current?.click();
  }, []);

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setActiveView('studio');
      alphaTabBridge.scheduleOnReady(() => {
        void alphaTabBridge.loadLocalFile(file);
      });
    }
    e.target.value = '';
  };

  const onSoundFontInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      alphaTabBridge.scheduleOnReady(() => {
        void alphaTabBridge.loadCustomSoundFont(file);
      });
    }
    e.target.value = '';
  };

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--ag-bg)', color: 'var(--ag-text)' }}
    >
      {/* Hidden Global File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept={SUPPORTED_SCORE_ACCEPT}
        onChange={onFileInputChange}
        className="hidden"
      />
      <input
        ref={sfInputRef}
        type="file"
        accept=".sf2,.sf3"
        onChange={onSoundFontInputChange}
        className="hidden"
      />

      <KeyboardManager onOpenFile={() => void handleOpenFile()} />

      {/* Desktop Top Menu Bar */}
      <MenuBar
        onOpenFile={() => void handleOpenFile()}
        onOpenSoundFont={handleOpenSoundFont}
      />

      {/* VSCode-style Workbench Shell: Activity Bar always visible; panels & transport only in Studio */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <ActivityBar />
        <div className="relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {/* Studio layer stays mounted so alphaTab & SoundFont never reload when toggling Inicio */}
          <div
            className={`flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden ${
              activeView === 'home' ? 'invisible pointer-events-none' : ''
            }`}
            aria-hidden={activeView === 'home'}
          >
            <TransportBar />
            <div className="flex-1 min-h-0 flex overflow-hidden">
              <EditorPalette />
              <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <TabViewport />
                <BottomPanel
                  onOpenAddTrack={() => setAddTrackModalOpen(true)}
                />
              </div>
              <RightInspectorPanel onOpenSoundFont={handleOpenSoundFont} />
            </div>
          </div>

          {activeView === 'home' && (
            <div className="absolute inset-0 z-30 flex flex-col overflow-hidden">
              <HomeScreen onOpenFile={() => void handleOpenFile()} />
            </div>
          )}
        </div>
      </div>
      <StatusBar onOpenSoundFont={handleOpenSoundFont} />

      <CommandPalette onOpenFile={() => void handleOpenFile()} />
      <AddTrackModal
        isOpen={addTrackModalOpen}
        onClose={() => setAddTrackModalOpen(false)}
      />
      <ChordDiagramModal />
      <GoToBarModal />
      <PedalboardPanel />
      <HelpModal />
    </div>
  );
}
