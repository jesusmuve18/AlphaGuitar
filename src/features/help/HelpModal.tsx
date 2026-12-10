import { Keyboard, X } from 'lucide-react';
import { useUIStore } from '../../store/useUIStore';

const SHORTCUT_GROUPS = [
  {
    title: 'General y Paneles (GP8 + VSCode)',
    items: [
      ['Ctrl + K / Ctrl + E', 'Paleta de Comandos'],
      ['Ctrl + N / Ctrl + O', 'Nuevo archivo / Abrir archivo'],
      ['Ctrl + G', 'Ir al compás...'],
      ['F1', 'Mostrar esta guía de atajos'],
      ['F2 / Ctrl + B', 'Panel Izquierdo (Paleta de Edición)'],
      ['F4', 'Comprobar duración (ir al siguiente compás incompleto)'],
      ['F5 / F6', 'Inspector Canción / Inspector Pista'],
      ['F8 / Ctrl + J', 'Panel Inferior (Mezclador / Audio / Diapasón / Teclado)'],
      ['Espacio / Esc', 'Reproducir-Pausar / Detener o limpiar selección'],
      ['+ / - (en Play)', 'Ajustar velocidad ±5% durante la reproducción'],
    ],
  },
  {
    title: 'Edición, Selección y Portapapeles',
    items: [
      ['E', 'Activar / Desactivar Modo Edición'],
      ['↑ ↓ ← →', 'Navegar (→ añade pulso hasta llenar el compás)'],
      ['Shift + ← / → ó Shift + Click', 'Seleccionar múltiples notas / pulsos'],
      ['Ctrl + A', 'Seleccionar compás (2.ª vez: pista entera)'],
      ['Ctrl + C / X / V', 'Copiar / Cortar / Pegar notas y pulsos'],
      ['C', 'Repetir / copiar pulso anterior (GP8)'],
      ['Alt + ↑ / ↓', 'Mover nota a cuerda adyacente manteniendo el tono'],
      ['0 – 9', 'Escribir traste (2 dígitos rápidos hasta 24)'],
      ['- / +', 'Alargar / Acortar duración (1/1 a 1/32)'],
      ['. / Shift + .', 'Puntillo / Doble puntillo'],
      ['R / L', 'Silencio / Ligar nota (Tie)'],
      ['Supr / Backspace', 'Borrar nota, selección o vaciar compás'],
      ['Ctrl + Ins / Ctrl + Supr', 'Insertar compás / Borrar compás actual'],
      ['Ctrl + Z / Ctrl + Y', 'Deshacer / Rehacer'],
    ],
  },
  {
    title: 'Técnicas de Guitarra (GP8)',
    items: [
      ['H', 'Hammer-On / Pull-Off'],
      ['B', 'Ciclar Bend (½ → Full → Bend/Release)'],
      ['S', 'Slide Legato'],
      ['P ó [', 'Palm Mute'],
      ['I', 'Let Ring'],
      ['V / Shift + V', 'Vibrato / Vibrato amplio'],
      ['Y ó N / A', 'Armónico Natural / Artificial'],
      ['X / O ó G', 'Dead Note (X) / Ghost Note ( )'],
      ['Shift + W / Shift + T', 'Whammy Bar / Trémolo Picking'],
    ],
  },
];

export function HelpModal() {
  const open = useUIStore((s) => s.helpModalOpen);
  const setOpen = useUIStore((s) => s.setHelpModalOpen);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[2000] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        className="w-full max-w-3xl rounded-xl border shadow-2xl overflow-hidden"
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
          <span className="font-semibold text-sm flex items-center gap-2">
            <Keyboard className="w-4 h-4 opacity-80" />
            Guía Oficial de Atajos — AlphaGuitar (GP8 + VSCode)
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[75vh] overflow-y-auto text-xs">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <h3
                className="font-semibold text-[11px] uppercase tracking-wider"
                style={{ color: 'var(--ag-text-muted)' }}
              >
                {group.title}
              </h3>
              <div className="space-y-1">
                {group.items.map(([key, desc]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 py-1 border-b"
                    style={{ borderColor: 'var(--ag-border-subtle)' }}
                  >
                    <span style={{ color: 'var(--ag-text-secondary)' }}>
                      {desc}
                    </span>
                    <kbd
                      className="px-1.5 py-0.5 rounded font-mono text-[10px] border shrink-0"
                      style={{
                        backgroundColor: 'var(--ag-input)',
                        borderColor: 'var(--ag-border)',
                      }}
                    >
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
