import { useState } from 'react';
import { Drum, Guitar, Piano, Plus, X } from 'lucide-react';
import {
  INSTRUMENT_PRESETS,
  TUNING_PRESETS,
  type InstrumentCategory,
} from '../../core/notation/presets';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import { useEditorStore } from '../../store/useEditorStore';

interface AddTrackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES: {
  id: InstrumentCategory;
  label: string;
  icon: typeof Guitar;
}[] = [
  { id: 'guitar', label: 'Guitarra (6/7/8c)', icon: Guitar },
  { id: 'bass', label: 'Bajo (4/5c)', icon: Guitar },
  { id: 'drums', label: 'Batería', icon: Drum },
  { id: 'keyboard', label: 'Teclados', icon: Piano },
];

export function AddTrackModal({ isOpen, onClose }: AddTrackModalProps) {
  const [category, setCategory] = useState<InstrumentCategory>('guitar');
  const [presetId, setPresetId] = useState<string>('electric-overdrive');
  const [tuningId, setTuningId] = useState<string>('guitar-6-standard');
  const [customName, setCustomName] = useState<string>('');

  const addTrack = useEditorStore((s) => s.addTrack);
  const setEditMode = useEditorStore((s) => s.setEditMode);

  if (!isOpen) return null;

  const presetsInCategory = INSTRUMENT_PRESETS.filter(
    (p) => p.category === category
  );
  const selectedPreset =
    presetsInCategory.find((p) => p.id === presetId) ?? presetsInCategory[0];

  const availableTunings = TUNING_PRESETS.filter((t) => {
    if (category === 'guitar') return t.id.startsWith('guitar-');
    if (category === 'bass') return t.id.startsWith('bass-');
    if (category === 'drums') return t.id === 'drums-gm';
    return t.id === 'keyboard-standard';
  });

  const handleCategoryChange = (nextCat: InstrumentCategory) => {
    setCategory(nextCat);
    const first = INSTRUMENT_PRESETS.find((p) => p.category === nextCat);
    if (first) {
      setPresetId(first.id);
      setTuningId(first.defaultTuningId);
    }
  };

  const handlePresetChange = (nextPresetId: string) => {
    setPresetId(nextPresetId);
    const found = INSTRUMENT_PRESETS.find((p) => p.id === nextPresetId);
    if (found) {
      setTuningId(found.defaultTuningId);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newIndex = addTrack(
      selectedPreset.id,
      customName.trim() || selectedPreset.name,
      tuningId
    );
    setEditMode(true);
    if (newIndex !== null) {
      setTimeout(() => {
        alphaTabBridge.renderSelectedTracks([newIndex]);
      }, 60);
    }
    setCustomName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[2000] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className="w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--ag-panel)',
          borderColor: 'var(--ag-border)',
          color: 'var(--ag-text)',
        }}
      >
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: 'var(--ag-border-subtle)' }}
        >
          <h2 className="text-sm font-semibold">
            Añadir Nueva Pista Multipista
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Instrument Category Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-lg border text-xs font-medium transition cursor-pointer ${
                    active ? 'ag-accent-bg ag-accent-border' : ''
                  }`}
                  style={
                    !active
                      ? {
                          backgroundColor: 'var(--ag-surface)',
                          borderColor: 'var(--ag-border)',
                        }
                      : undefined
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[11px] text-center">{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Preset selector */}
          <div className="space-y-1">
            <label className="block text-xs font-medium opacity-85">
              Instrumento (SoundFont GM)
            </label>
            <select
              value={selectedPreset.id}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-xs focus:outline-none"
              style={{
                backgroundColor: 'var(--ag-input)',
                borderColor: 'var(--ag-border)',
              }}
            >
              {presetsInCategory.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          {/* Tuning selector (Guitar / Bass) */}
          {(category === 'guitar' || category === 'bass') && (
            <div className="space-y-1">
              <label className="block text-xs font-medium opacity-85">
                Cuerdas y Afinación
              </label>
              <select
                value={tuningId}
                onChange={(e) => setTuningId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--ag-input)',
                  borderColor: 'var(--ag-border)',
                }}
              >
                {availableTunings.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Custom Track Name */}
          <div className="space-y-1">
            <label className="block text-xs font-medium opacity-85">
              Nombre de la pista (opcional)
            </label>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={selectedPreset.name}
              className="w-full px-3 py-2 rounded-lg border text-xs focus:outline-none"
              style={{
                backgroundColor: 'var(--ag-input)',
                borderColor: 'var(--ag-border)',
              }}
            />
          </div>

          <div
            className="flex items-center justify-end gap-2 pt-2 border-t"
            style={{ borderColor: 'var(--ag-border-subtle)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border text-xs cursor-pointer"
              style={{
                backgroundColor: 'var(--ag-surface)',
                borderColor: 'var(--ag-border)',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg ag-accent-bg font-semibold text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Añadir pista</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

