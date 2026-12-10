import { useState } from 'react';
import { Hash, X } from 'lucide-react';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useUIStore } from '../../store/useUIStore';

/**
 * VSCode / Guitar Pro 8 quick Go-To-Bar modal (Ctrl+G).
 */
export function GoToBarModal() {
  const open = useUIStore((s) => s.goToBarModalOpen);
  const setOpen = useUIStore((s) => s.setGoToBarModalOpen);
  const totalBars = usePlayerStore((s) => s.totalBars);
  const [barInput, setBarInput] = useState('1');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseInt(barInput, 10);
    if (!Number.isNaN(num) && num >= 1 && num <= Math.max(1, totalBars)) {
      alphaTabBridge.jumpToBar(num - 1);
      setOpen(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2000] bg-black/55 backdrop-blur-xs flex items-start justify-center pt-24 px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-xl border shadow-2xl p-3 flex items-center gap-2"
        style={{
          backgroundColor: 'var(--ag-panel)',
          borderColor: 'var(--ag-border)',
          color: 'var(--ag-text)',
        }}
      >
        <Hash className="w-4 h-4 opacity-60 shrink-0" />
        <input
          type="number"
          min={1}
          max={Math.max(1, totalBars)}
          autoFocus
          value={barInput}
          onChange={(e) => setBarInput(e.target.value)}
          placeholder={`Ir al compás (1–${totalBars})…`}
          className="flex-1 bg-transparent text-sm font-mono focus:outline-none"
        />
        <button
          type="submit"
          className="px-2.5 py-1 rounded-md text-xs font-semibold ag-accent-bg cursor-pointer"
        >
          Ir
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}

