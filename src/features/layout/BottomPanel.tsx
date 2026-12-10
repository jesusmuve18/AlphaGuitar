import {
  AudioLines,
  Guitar,
  Piano,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useAudioTrackStore } from '../../store/useAudioTrackStore';
import { useUIStore, type BottomPanelTab } from '../../store/useUIStore';
import { AudioTrackPanel } from '../audio-track/AudioTrackPanel';
import { FretboardPanel } from '../instruments-view/FretboardPanel';
import { VirtualPianoPanel } from '../instruments-view/VirtualPianoPanel';
import { TrackMixerPanel } from '../mixer/TrackMixerPanel';

interface BottomPanelProps {
  onOpenAddTrack: () => void;
}

/**
 * VSCode-style tabbed bottom panel unifying Mixer & Global View,
 * External Audio Track (WaveSurfer), Interactive Fretboard, and Virtual Piano.
 */
export function BottomPanel({ onOpenAddTrack }: BottomPanelProps) {
  const showBottomPanel = useUIStore((s) => s.showBottomPanel);
  const activeTab = useUIStore((s) => s.bottomPanelTab);
  const setActiveTab = useUIStore((s) => s.setBottomPanelTab);
  const toggleBottomPanel = useUIStore((s) => s.toggleBottomPanel);

  const audioFileName = useAudioTrackStore((s) => s.fileName);

  if (!showBottomPanel) return null;

  const tabs: {
    id: BottomPanelTab;
    label: string;
    icon: typeof SlidersHorizontal;
    badge?: string;
  }[] = [
    { id: 'mixer', label: 'MEZCLADOR Y GLOBAL VIEW', icon: SlidersHorizontal },
    {
      id: 'audio',
      label: 'AUDIO EXTERNO',
      icon: AudioLines,
      badge: audioFileName ? '●' : undefined,
    },
    { id: 'fretboard', label: 'DIAPASÓN', icon: Guitar },
    { id: 'piano', label: 'TECLADO', icon: Piano },
  ];

  return (
    <section
      className="shrink-0 border-t flex flex-col select-none"
      style={{
        backgroundColor: 'var(--ag-panel)',
        borderColor: 'var(--ag-border)',
      }}
    >
      {/* VSCode-style Bottom Panel Tab Strip */}
      <div
        className="h-8 px-2.5 flex items-center justify-between border-b"
        style={{
          backgroundColor: 'var(--ag-panel-alt)',
          borderColor: 'var(--ag-border-subtle)',
        }}
      >
        <div className="flex items-center gap-4 h-full overflow-x-auto">
          {tabs.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`h-full flex items-center gap-1.5 text-[10px] font-semibold tracking-wider border-b-2 transition cursor-pointer shrink-0 ${
                  active ? 'opacity-100' : 'opacity-55 hover:opacity-90'
                }`}
                style={{
                  borderColor: active ? 'var(--ag-accent)' : 'transparent',
                  color: active ? 'var(--ag-text)' : 'var(--ag-text-secondary)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
                {badge && <span className="ag-accent-text">{badge}</span>}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleBottomPanel}
          className="p-1 rounded opacity-60 hover:opacity-100 cursor-pointer"
          title="Ocultar panel inferior (Ctrl+J / F8)"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Active Tab Content */}
      <div>
        {activeTab === 'mixer' && (
          <TrackMixerPanel onOpenAddTrack={onOpenAddTrack} embedded />
        )}
        {activeTab === 'audio' && <AudioTrackPanel embedded />}
        {activeTab === 'fretboard' && <FretboardPanel embedded />}
        {activeTab === 'piano' && <VirtualPianoPanel embedded />}
      </div>
    </section>
  );
}

