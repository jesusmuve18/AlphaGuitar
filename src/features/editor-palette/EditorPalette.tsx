import { useState } from 'react';
import {
  Check,
  Delete,
  Eraser,
  Hand,
  Mic,
} from 'lucide-react';
import {
  ChordGridIcon,
  DeleteBarIcon,
  InsertBarIcon,
  InsertBeatIcon,
} from '../../components/ui/MusicIcons';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import {
  KEY_SIGNATURES,
  type DynamicLevel,
  type NoteDuration,
} from '../../core/notation/scoreModel';
import {
  useEditorStore,
  type TechniqueToggleKey,
} from '../../store/useEditorStore';
import { useScoreStore } from '../../store/useScoreStore';
import { useUIStore } from '../../store/useUIStore';

const DYNAMICS: readonly DynamicLevel[] = [
  'ppp',
  'pp',
  'p',
  'mp',
  'mf',
  'f',
  'ff',
  'fff',
];

const TIME_SIGNATURES: readonly { num: number; den: number; label: string }[] = [
  { num: 4, den: 4, label: '4/4' },
  { num: 3, den: 4, label: '3/4' },
  { num: 2, den: 4, label: '2/4' },
  { num: 6, den: 8, label: '6/8' },
  { num: 5, den: 4, label: '5/4' },
  { num: 7, den: 8, label: '7/8' },
];

const DURATION_GLYPHS: readonly {
  duration: NoteDuration;
  glyph: string;
  title: string;
}[] = [
  { duration: 1, glyph: '\uE1D2', title: 'Redonda (1/1)' },
  { duration: 2, glyph: '\uE1D3', title: 'Blanca (1/2)' },
  { duration: 4, glyph: '\uE1D5', title: 'Negra (1/4)' },
  { duration: 8, glyph: '\uE1D7', title: 'Corchea (1/8)' },
  { duration: 16, glyph: '\uE1D9', title: 'Semicorchea (1/16)' },
  { duration: 32, glyph: '\uE1DB', title: 'Fusa (1/32)' },
];

interface PaletteBtnProps {
  active?: boolean;
  disabled?: boolean;
  dimmed?: boolean;
  title: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}

function PaletteBtn({
  active = false,
  disabled = false,
  dimmed = false,
  title,
  onClick,
  children,
  className = '',
}: PaletteBtnProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`h-7 w-full rounded-[5px] flex items-center justify-center transition select-none ${
        disabled
          ? 'opacity-30 cursor-not-allowed'
          : 'cursor-pointer'
      } ${
        active
          ? 'ag-accent-bg shadow-xs'
          : dimmed
            ? 'opacity-40 hover:opacity-80 hover:bg-[var(--ag-hover)]'
            : 'opacity-90 hover:opacity-100 hover:bg-[var(--ag-hover)]'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function EditorPalette() {
  const showLeftPalette = useUIStore((s) => s.showLeftPalette);
  const isDesignMode = useUIStore((s) => s.isDesignMode);
  const toggleDesignMode = useUIStore((s) => s.toggleDesignMode);
  const chordModalOpen = useUIStore((s) => s.chordModalOpen);
  const setChordModalOpen = useUIStore((s) => s.setChordModalOpen);
  const [activeVoice, setActiveVoice] = useState<1 | 2 | 3 | 4>(1);
  const [promptMode, setPromptMode] = useState<'lyrics' | 'section' | null>(null);
  const [promptValue, setPromptValue] = useState('');
  const [tsMenuOpen, setTsMenuOpen] = useState(false);
  const [ksMenuOpen, setKsMenuOpen] = useState(false);

  const doc = useEditorStore((s) => s.document);
  const cursor = useEditorStore((s) => s.cursor);
  const activeDuration = useEditorStore((s) => s.activeDuration);
  const setEditMode = useEditorStore((s) => s.setEditMode);

  const setBeatDuration = useEditorStore((s) => s.setBeatDuration);
  const toggleDottedAtCursor = useEditorStore((s) => s.toggleDottedAtCursor);
  const toggleDoubleDottedAtCursor = useEditorStore((s) => s.toggleDoubleDottedAtCursor);
  const toggleTripletAtCursor = useEditorStore((s) => s.toggleTripletAtCursor);
  const toggleRestAtCursor = useEditorStore((s) => s.toggleRestAtCursor);
  const deleteAtCursor = useEditorStore((s) => s.deleteAtCursor);
  const setBeatDynamic = useEditorStore((s) => s.setBeatDynamic);
  const setBeatHairpin = useEditorStore((s) => s.setBeatHairpin);
  const setBeatLyrics = useEditorStore((s) => s.setBeatLyrics);
  const toggleBeatTap = useEditorStore((s) => s.toggleBeatTap);
  const toggleBeatSlap = useEditorStore((s) => s.toggleBeatSlap);
  const toggleBeatPop = useEditorStore((s) => s.toggleBeatPop);
  const toggleBeatGolpe = useEditorStore((s) => s.toggleBeatGolpe);
  const toggleBeatDeadSlap = useEditorStore((s) => s.toggleBeatDeadSlap);
  const setBeatFade = useEditorStore((s) => s.setBeatFade);
  const setBeatGrace = useEditorStore((s) => s.setBeatGrace);
  const toggleBeatSustainPedal = useEditorStore((s) => s.toggleBeatSustainPedal);
  const toggleBeatTremoloPicking = useEditorStore((s) => s.toggleBeatTremoloPicking);
  const cycleBeatWhammy = useEditorStore((s) => s.cycleBeatWhammy);
  const setBeatBrush = useEditorStore((s) => s.setBeatBrush);
  const setBeatPickStroke = useEditorStore((s) => s.setBeatPickStroke);
  const setSlideTypeAtCursor = useEditorStore((s) => s.setSlideTypeAtCursor);
  const toggleBarRepeat = useEditorStore((s) => s.toggleBarRepeat);
  const toggleCurrentBarDoubleBar = useEditorStore((s) => s.toggleCurrentBarDoubleBar);
  const cycleCurrentBarAlternateEnding = useEditorStore((s) => s.cycleCurrentBarAlternateEnding);
  const setCurrentBarKeySignature = useEditorStore((s) => s.setCurrentBarKeySignature);
  const toggleCurrentBarTripletFeel = useEditorStore((s) => s.toggleCurrentBarTripletFeel);
  const setBarSectionTitle = useEditorStore((s) => s.setBarSectionTitle);
  const toggleTechniqueAtCursor = useEditorStore((s) => s.toggleTechniqueAtCursor);
  const insertBeatAfterCursor = useEditorStore((s) => s.insertBeatAfterCursor);
  const addBarAfterCursor = useEditorStore((s) => s.addBarAfterCursor);
  const clearCurrentBar = useEditorStore((s) => s.clearCurrentBar);
  const deleteCurrentBar = useEditorStore((s) => s.deleteCurrentBar);
  const setCurrentBarTimeSignature = useEditorStore(
    (s) => s.setCurrentBarTimeSignature
  );

  if (!showLeftPalette) return null;

  const track = doc?.tracks[cursor.trackIndex];
  const bar = track?.bars[cursor.barIndex];
  const beat = bar?.beats[cursor.beatIndex];
  const masterBar = doc?.masterBars[cursor.barIndex];
  const noteOnCursor =
    beat?.notes.find((n) => n.string === cursor.stringNumber) ?? beat?.notes[0];
  const tech = noteOnCursor?.techniques;
  const hasNote = Boolean(noteOnCursor);

  const currentTs = masterBar
    ? `${masterBar.timeSigNumerator}/${masterBar.timeSigDenominator}`
    : '4/4';

  const ensureEditAndRun = (fn: () => void) => {
    setEditMode(true);
    fn();
  };

  const openPrompt = (mode: 'lyrics' | 'section') => {
    setEditMode(true);
    setPromptMode((prev) => (prev === mode ? null : mode));
    if (mode === 'lyrics') setPromptValue(beat?.lyrics ?? '');
    else setPromptValue(masterBar?.sectionTitle ?? '');
  };

  const openChordDiagramModal = () => {
    setEditMode(true);
    setPromptMode(null);
    setChordModalOpen(true);
  };

  const commitPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (promptMode === 'lyrics') setBeatLyrics(promptValue);
    else if (promptMode === 'section') setBarSectionTitle(promptValue);
    setPromptMode(null);
  };

  const runTech = (key: TechniqueToggleKey) =>
    ensureEditAndRun(() => toggleTechniqueAtCursor(key));

  return (
    <aside
      className="w-[232px] shrink-0 border-r flex flex-col overflow-y-auto select-none px-2 py-2"
      style={{
        backgroundColor: 'var(--ag-panel)',
        borderColor: 'var(--ag-border)',
        color: 'var(--ag-text)',
      }}
    >
      {/* ═══ HEADER: Voices (1 2 3 4) + Multi-voice + Letras / Acordes ═══ */}
      <div className="space-y-1.5 pb-2.5 border-b" style={{ borderColor: 'var(--ag-border)' }}>
        <div className="flex items-center justify-center gap-1.5">
          <div
            className="flex items-center rounded-md overflow-hidden border"
            style={{
              backgroundColor: 'var(--ag-surface)',
              borderColor: 'var(--ag-border)',
            }}
          >
            {([1, 2, 3, 4] as const).map((v) => {
              const active = activeVoice === v;
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => setActiveVoice(v)}
                  className={`w-6 h-6 text-[11px] font-semibold transition cursor-pointer border-r last:border-r-0 ${
                    active ? 'ag-accent-bg' : 'hover:bg-[var(--ag-hover)]'
                  }`}
                  style={{ borderColor: 'var(--ag-border-subtle)' }}
                  title={`Voz ${v}`}
                >
                  {v}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => ensureEditAndRun(insertBeatAfterCursor)}
            className="w-6 h-6 rounded-md border flex items-center justify-center cursor-pointer hover:bg-[var(--ag-hover)]"
            style={{
              backgroundColor: 'var(--ag-surface)',
              borderColor: 'var(--ag-border)',
            }}
            title="Insertar pulso (Enter)"
          >
            <InsertBeatIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => openPrompt('lyrics')}
            className={`h-7 rounded-md border flex items-center justify-center gap-1.5 text-[11px] font-medium transition cursor-pointer ${
              beat?.lyrics || promptMode === 'lyrics'
                ? 'ag-accent-bg ag-accent-border'
                : 'hover:bg-[var(--ag-hover)]'
            }`}
            style={
              !(beat?.lyrics || promptMode === 'lyrics')
                ? {
                    backgroundColor: 'var(--ag-surface)',
                    borderColor: 'var(--ag-border)',
                  }
                : undefined
            }
            title="Añadir / editar letra en este pulso"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Letras</span>
          </button>

          <button
            type="button"
            onClick={openChordDiagramModal}
            className={`h-7 rounded-md border flex items-center justify-center gap-1.5 text-[11px] font-medium transition cursor-pointer ${
              beat?.chord || chordModalOpen
                ? 'ag-accent-bg ag-accent-border'
                : 'hover:bg-[var(--ag-hover)]'
            }`}
            style={
              !(beat?.chord || chordModalOpen)
                ? {
                    backgroundColor: 'var(--ag-surface)',
                    borderColor: 'var(--ag-border)',
                  }
                : undefined
            }
            title="Abrir librería y editor de diagramas de acordes"
          >
            <ChordGridIcon className="w-3.5 h-3.5" />
            <span>Acordes</span>
          </button>
        </div>

        {promptMode && (
          <form onSubmit={commitPrompt} className="flex items-center gap-1 pt-0.5">
            <input
              id={`ag-palette-${promptMode}`}
              name={promptMode}
              type="text"
              autoFocus
              value={promptValue}
              onChange={(e) => setPromptValue(e.target.value)}
              placeholder={
                promptMode === 'section'
                  ? 'Ej: Estribillo'
                  : 'Texto / sílaba…'
              }
              className="w-full px-2 py-1 rounded border text-[11px] focus:outline-none"
              style={{
                backgroundColor: 'var(--ag-input)',
                borderColor: 'var(--ag-accent)',
              }}
            />
            <button
              type="submit"
              className="p-1 rounded ag-accent-bg cursor-pointer shrink-0"
              title="Guardar"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>

      {/* ═══ SECTION 1: Clef, Key, Time Sig, Swing, Barlines, Repeats, Octaves ═══ */}
      <div className="py-2 border-b space-y-1" style={{ borderColor: 'var(--ag-border)' }}>
        <div className="grid grid-cols-8 gap-0.5">
          <PaletteBtn title="Clave de Sol" dimmed>
            <span className="font-smufl text-[18px] translate-y-[2px]">{'\uE050'}</span>
          </PaletteBtn>
          <PaletteBtn
            active={ksMenuOpen || Boolean(masterBar?.keySignature && masterBar.keySignature !== 'C')}
            onClick={() => {
              setKsMenuOpen((v) => !v);
              setTsMenuOpen(false);
            }}
            title={`Armadura de tonalidad (${masterBar?.keySignature ?? 'C'})`}
          >
            <span className="font-smufl text-[13px] tracking-[-2px]">{'\uE262\uE262'}</span>
          </PaletteBtn>
          <PaletteBtn
            active={tsMenuOpen}
            onClick={() => {
              setTsMenuOpen((v) => !v);
              setKsMenuOpen(false);
            }}
            title={`Cambiar métrica del compás (${currentTs})`}
          >
            <span className="flex flex-col leading-[0.82] font-bold text-[10px] font-serif">
              <span>{masterBar?.timeSigNumerator ?? 4}</span>
              <span>{masterBar?.timeSigDenominator ?? 4}</span>
            </span>
          </PaletteBtn>
          <PaletteBtn
            active={masterBar?.tripletFeel === 'triplet8th'}
            onClick={() => ensureEditAndRun(toggleCurrentBarTripletFeel)}
            title="Swing / Triplet Feel (corcheas atresilladas)"
          >
            <span className="text-[10px] font-mono font-bold">-3-</span>
          </PaletteBtn>
          <PaletteBtn
            onClick={() => ensureEditAndRun(addBarAfterCursor)}
            title="Insertar compás nuevo (Ctrl+Ins)"
          >
            <InsertBarIcon className="w-4 h-4" />
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(masterBar?.doubleBar)}
            onClick={() => ensureEditAndRun(toggleCurrentBarDoubleBar)}
            title="Doble barra de compás"
          >
            <span className="font-smufl text-[17px] translate-y-[4px]">{'\uE031'}</span>
          </PaletteBtn>
          <PaletteBtn
            onClick={() => ensureEditAndRun(clearCurrentBar)}
            title="Vaciar compás actual (sin silencios)"
          >
            <Eraser className="w-3.5 h-3.5" />
          </PaletteBtn>
          <PaletteBtn
            disabled={!doc || doc.masterBars.length <= 1}
            onClick={() => ensureEditAndRun(deleteCurrentBar)}
            title="Eliminar compás actual (Ctrl+Supr)"
            className="hover:text-rose-400"
          >
            <DeleteBarIcon className="w-4 h-4" />
          </PaletteBtn>

          {/* Row 2: Repeat Start, Alt Ending, Repeat End, Coda, Delete Note, 8va, 8vb, 15ma */}
          <PaletteBtn
            active={Boolean(masterBar?.repeatStart)}
            onClick={() => ensureEditAndRun(() => toggleBarRepeat('start'))}
            title="Inicio de repetición"
          >
            <span className="font-smufl text-[17px] translate-y-[4px]">{'\uE040'}</span>
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(masterBar?.alternateEnding)}
            onClick={() => ensureEditAndRun(cycleCurrentBarAlternateEnding)}
            title={`Casilla de repetición (${masterBar?.alternateEnding ? `${masterBar.alternateEnding}.` : 'ninguna'})`}
          >
            <span className="text-[10px] font-serif border-t border-l px-1 leading-tight">
              {masterBar?.alternateEnding ?? 1}.
            </span>
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(masterBar?.repeatEnd)}
            onClick={() => ensureEditAndRun(() => toggleBarRepeat('end'))}
            title="Fin de repetición"
          >
            <span className="font-smufl text-[17px] translate-y-[4px]">{'\uE041'}</span>
          </PaletteBtn>
          <PaletteBtn
            onClick={() => ensureEditAndRun(deleteAtCursor)}
            title="Borrar nota o selección (Supr)"
            className="hover:text-rose-400"
          >
            <Delete className="w-3.5 h-3.5" />
          </PaletteBtn>
          <PaletteBtn title="8va (octava alta)" dimmed>
            <span className="italic font-serif text-[11px] font-semibold">8va</span>
          </PaletteBtn>
          <PaletteBtn title="8vb (octava baja)" dimmed>
            <span className="italic font-serif text-[11px] font-semibold">8vb</span>
          </PaletteBtn>
          <PaletteBtn title="15ma" dimmed>
            <span className="italic font-serif text-[9px] leading-none text-center font-semibold">
              15<br />ma
            </span>
          </PaletteBtn>
          <PaletteBtn title="15mb" dimmed>
            <span className="italic font-serif text-[9px] leading-none text-center font-semibold">
              15<br />mb
            </span>
          </PaletteBtn>
        </div>

        {/* Inline Key Signature Picker */}
        {ksMenuOpen && (
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded border"
            style={{
              backgroundColor: 'var(--ag-input)',
              borderColor: 'var(--ag-border)',
            }}
          >
            {KEY_SIGNATURES.map((ks) => (
              <button
                key={ks.value}
                type="button"
                onClick={() => {
                  ensureEditAndRun(() => setCurrentBarKeySignature(ks.value));
                  setKsMenuOpen(false);
                }}
                className={`py-0.5 px-1.5 rounded text-[10px] font-mono text-left cursor-pointer ${
                  (masterBar?.keySignature ?? 'C') === ks.value
                    ? 'ag-accent-bg font-bold'
                    : 'hover:bg-[var(--ag-hover)]'
                }`}
              >
                {ks.label}
              </button>
            ))}
          </div>
        )}

        {/* Inline Time Signature Picker when clicked */}
        {tsMenuOpen && (
          <div
            className="grid grid-cols-6 gap-1 p-1 rounded border"
            style={{
              backgroundColor: 'var(--ag-input)',
              borderColor: 'var(--ag-border)',
            }}
          >
            {TIME_SIGNATURES.map((ts) => (
              <button
                key={ts.label}
                type="button"
                onClick={() => {
                  ensureEditAndRun(() =>
                    setCurrentBarTimeSignature(ts.num, ts.den)
                  );
                  setTsMenuOpen(false);
                }}
                className={`py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                  currentTs === ts.label
                    ? 'ag-accent-bg font-bold'
                    : 'hover:bg-[var(--ag-hover)]'
                }`}
              >
                {ts.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ═══ SECTION 2: Durations, Rest, Modifiers, Accidentals, Dynamics, Hairpins ═══ */}
      <div className="py-2 border-b space-y-1" style={{ borderColor: 'var(--ag-border)' }}>
        {/* Row 1: Whole -> 32nd, 64th (dim), Quarter Rest (exact GP8 Bravura note glyphs!) */}
        <div className="grid grid-cols-8 gap-0.5">
          {DURATION_GLYPHS.map(({ duration, glyph, title }) => {
            const active = (beat?.duration ?? activeDuration) === duration;
            return (
              <PaletteBtn
                key={duration}
                active={active}
                onClick={() => ensureEditAndRun(() => setBeatDuration(duration))}
                title={title}
              >
                <span className="font-smufl text-[20px] translate-y-[4px]">
                  {glyph}
                </span>
              </PaletteBtn>
            );
          })}
          <PaletteBtn title="Semifusa (1/64)" dimmed>
            <span className="font-smufl text-[20px] translate-y-[4px]">{'\uE1DD'}</span>
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(beat?.isRest && !beat?.isBlank)}
            onClick={() => ensureEditAndRun(toggleRestAtCursor)}
            title="Silencio (R)"
          >
            <span className="font-smufl text-[19px] translate-y-[2px]">{'\uE4E5'}</span>
          </PaletteBtn>
        </div>

        {/* Row 2: Dot, Double dot, Triplet, Tie (L), Tremolo Picking, Acciaccatura, Appoggiatura */}
        <div className="grid grid-cols-8 gap-0.5">
          <PaletteBtn
            active={Boolean(beat?.dotted)}
            onClick={() => ensureEditAndRun(toggleDottedAtCursor)}
            title="Puntillo (.)"
          >
            <span className="font-smufl text-[16px]">{'\uE1E7'}</span>
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(beat?.doubleDotted)}
            onClick={() => ensureEditAndRun(toggleDoubleDottedAtCursor)}
            title="Doble puntillo (Shift+.)"
          >
            <span className="font-smufl text-[14px] tracking-[1px]">{'\uE1E7\uE1E7'}</span>
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(beat?.triplet)}
            onClick={() => ensureEditAndRun(toggleTripletAtCursor)}
            title="Tresillo"
          >
            <span className="text-[10px] font-bold font-mono">-3-</span>
          </PaletteBtn>
          <PaletteBtn title="Grupo irregular n:m" dimmed>
            <span className="text-[9px] italic font-serif">n:m</span>
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(tech?.tied)}
            dimmed={!hasNote && !tech?.tied}
            onClick={() => runTech('tied')}
            title="Ligar nota con la anterior (L)"
          >
            <span className="font-smufl text-[16px] translate-y-[3px]">{'\uE1F0'}</span>
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(beat?.tremoloPicking)}
            onClick={() => ensureEditAndRun(toggleBeatTremoloPicking)}
            title="Trémolo picking (Shift+T)"
          >
            <span className="font-smufl text-[15px]">{'\uE222'}</span>
          </PaletteBtn>
          <PaletteBtn
            active={
              beat?.graceType === 'beforeBeat' ||
              (Boolean(beat?.graceNote) && beat?.graceType !== 'onBeat')
            }
            onClick={() => ensureEditAndRun(() => setBeatGrace('beforeBeat'))}
            title="Acciaccatura (Nota de adorno breve)"
          >
            <span className="font-smufl text-[16px] translate-y-[4px]">{'\uE560'}</span>
          </PaletteBtn>
          <PaletteBtn
            active={beat?.graceType === 'onBeat'}
            onClick={() => ensureEditAndRun(() => setBeatGrace('onBeat'))}
            title="Appoggiatura (Nota de adorno en tiempo)"
          >
            <span className="font-smufl text-[16px] translate-y-[4px]">{'\uE562'}</span>
          </PaletteBtn>
        </div>

        {/* Row 3: Accidentals (bb, b, natural, #, x, b#, stem, tie-clear) */}
        <div className="grid grid-cols-8 gap-0.5">
          {(['\uE264', '\uE260', '\uE261', '\uE262', '\uE263'] as const).map(
            (acc, i) => (
              <PaletteBtn key={i} title="Alteración" dimmed>
                <span className="font-smufl text-[16px] translate-y-[2px]">{acc}</span>
              </PaletteBtn>
            )
          )}
          <PaletteBtn title="Cambio enarmónico" dimmed>
            <span className="font-smufl text-[13px]">{'\uE260\uE262'}</span>
          </PaletteBtn>
          <PaletteBtn title="Invertir plica" dimmed>
            <span className="font-smufl text-[17px] translate-y-[3px]">{'\uE1D6'}</span>
          </PaletteBtn>
          <div />
        </div>

        {/* Row 4: Dynamics ppp .. fff (exact GP8 serif italic row!) */}
        <div className="grid grid-cols-8 gap-0.5 pt-0.5">
          {DYNAMICS.map((dyn) => {
            const active = beat?.dynamic === dyn;
            return (
              <PaletteBtn
                key={dyn}
                active={active}
                onClick={() => ensureEditAndRun(() => setBeatDynamic(dyn))}
                title={`Dinámica ${dyn}`}
              >
                <span className="font-serif italic font-bold text-[10px] tracking-tighter">
                  {dyn}
                </span>
              </PaletteBtn>
            );
          })}
        </div>

        {/* Row 5: Crescendo & Decrescendo Hairpins */}
        <div className="grid grid-cols-4 gap-2 pt-0.5">
          <PaletteBtn
            active={beat?.hairpin === 'crescendo'}
            onClick={() => ensureEditAndRun(() => setBeatHairpin('crescendo'))}
            title="Crescendo"
          >
            <svg viewBox="0 0 44 12" className="w-10 h-3" fill="none" stroke="currentColor" strokeWidth="1.3">
              <polyline points="42 2 2 6 42 10" />
            </svg>
          </PaletteBtn>
          <PaletteBtn
            active={beat?.hairpin === 'decrescendo'}
            onClick={() => ensureEditAndRun(() => setBeatHairpin('decrescendo'))}
            title="Decrescendo"
          >
            <svg viewBox="0 0 44 12" className="w-10 h-3" fill="none" stroke="currentColor" strokeWidth="1.3">
              <polyline points="2 2 42 6 2 10" />
            </svg>
          </PaletteBtn>
          <div />
          <div />
        </div>
      </div>

      {/* ═══ SECTION 3: Guitar Techniques & Articulations (exact GP8 8-column matrix!) ═══ */}
      {!track?.isPercussion && (
        <div className="py-2 border-b space-y-0.5" style={{ borderColor: 'var(--ag-border)' }}>
          {/* Tech Row 1: Ghost, Accent, Marcato, Staccato, Legato(H/P), let ring, Ped., P.M. */}
          <div className="grid grid-cols-8 gap-0.5">
            <PaletteBtn
              active={Boolean(tech?.ghostNote)}
              dimmed={!hasNote && !tech?.ghostNote}
              onClick={() => runTech('ghostNote')}
              title="Ghost Note (G)"
            >
              <span className="text-[11px] font-serif">(</span>
              <span className="font-smufl text-[13px] translate-y-[2px]">{'\uE1D5'}</span>
              <span className="text-[11px] font-serif">)</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.accent)}
              dimmed={!hasNote && !tech?.accent}
              onClick={() => runTech('accent')}
              title="Acento"
            >
              <span className="font-smufl text-[17px] translate-y-[1px]">{'\uE4A0'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.heavyAccent)}
              dimmed={!hasNote && !tech?.heavyAccent}
              onClick={() => runTech('heavyAccent')}
              title="Marcato / Acento fuerte"
            >
              <span className="font-smufl text-[16px] translate-y-[2px]">{'\uE4AC'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.staccato)}
              dimmed={!hasNote && !tech?.staccato}
              onClick={() => runTech('staccato')}
              title="Staccato"
            >
              <span className="font-smufl text-[16px] translate-y-[2px]">{'\uE4A2'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.hammerPull)}
              dimmed={!hasNote && !tech?.hammerPull}
              onClick={() => runTech('hammerPull')}
              title="Hammer-On / Pull-Off (H)"
            >
              <span className="text-[10px] font-serif italic font-bold">H/P</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.letRing)}
              dimmed={!hasNote && !tech?.letRing}
              onClick={() => runTech('letRing')}
              title="Let Ring"
            >
              <span className="text-[8px] italic font-serif leading-[0.95] text-center">
                let<br />ring
              </span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(beat?.sustainPedal)}
              onClick={() => ensureEditAndRun(toggleBeatSustainPedal)}
              title="Pedal de sustain"
            >
              <span className="font-smufl text-[14px] translate-y-[3px]">{'\uE650'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.palmMute)}
              dimmed={!hasNote && !tech?.palmMute}
              onClick={() => runTech('palmMute')}
              title="Palm Mute (P)"
            >
              <span className="text-[9px] font-serif font-bold tracking-tight">P.M.</span>
            </PaletteBtn>
          </div>

          {/* Tech Row 2: Dead x, Dead X, Natural Harmonic, Artificial Harmonic, Bend, Whammy, Vibrato, Wide Vibrato */}
          <div className="grid grid-cols-8 gap-0.5">
            <PaletteBtn
              active={Boolean(tech?.deadNote)}
              onClick={() => runTech('deadNote')}
              title="Dead Note (X)"
            >
              <span className="font-smufl text-[15px]">{'\uE0A9'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(beat?.deadSlapped)}
              onClick={() => ensureEditAndRun(toggleBeatDeadSlap)}
              title="Slap muerto / golpe percusivo sobre cuerdas (Dead Slapped X)"
            >
              <span className="text-[14px] font-bold">X</span>
            </PaletteBtn>
            <PaletteBtn
              active={tech?.harmonic === 'natural'}
              dimmed={!hasNote && tech?.harmonic !== 'natural'}
              onClick={() => runTech('naturalHarmonic')}
              title="Armónico Natural (N)"
            >
              <span className="font-smufl text-[14px]">{'\uE0D9'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={tech?.harmonic === 'artificial'}
              dimmed={!hasNote && tech?.harmonic !== 'artificial'}
              onClick={() => runTech('artificialHarmonic')}
              title="Armónico Artificial (Shift+N)"
            >
              <span className="font-smufl text-[14px]">{'\uE0DB'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.bend && tech.bend !== 'none')}
              dimmed={!hasNote && !(tech?.bend && tech.bend !== 'none')}
              onClick={() => runTech('bend')}
              title={
                tech?.bend && tech.bend !== 'none'
                  ? `Bend activo: ${tech.bend} (B para cambiar)`
                  : 'Bend ½ / Full / Release (B)'
              }
            >
              <svg viewBox="0 0 18 18" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 14C9.5 14 11.5 10.5 11.5 4" />
                <polyline points="8.5 6.8 11.5 3.6 14.5 6.8" />
              </svg>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(beat?.whammy && beat.whammy !== 'none')}
              onClick={() => ensureEditAndRun(cycleBeatWhammy)}
              title={`Palanca de trémolo / Whammy (${beat?.whammy ?? 'ninguna'}) (Shift+W)`}
            >
              <svg viewBox="0 0 18 18" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.4">
                <polyline points="3 7 9 14 15 7" />
              </svg>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.vibrato)}
              dimmed={!hasNote && !tech?.vibrato}
              onClick={() => runTech('vibrato')}
              title="Vibrato (V)"
            >
              <span className="font-smufl text-[16px] translate-y-[2px]">{'\uEAA4'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.wideVibrato)}
              dimmed={!hasNote && !tech?.wideVibrato}
              onClick={() => runTech('wideVibrato')}
              title="Vibrato amplio (Shift+V)"
            >
              <span className="font-smufl text-[16px] translate-y-[2px]">{'\uEAA5'}</span>
            </PaletteBtn>
          </div>

          {/* Tech Row 3: Pinch/Tap Harmonics + 6 Real GP8 Slides! */}
          <div className="grid grid-cols-8 gap-0.5">
            <PaletteBtn
              active={tech?.harmonic === 'pinch'}
              dimmed={!hasNote && tech?.harmonic !== 'pinch'}
              onClick={() => runTech('pinchHarmonic')}
              title="Armónico de púa (Pinch Harmonic)"
            >
              <span className="text-[9px] font-bold font-mono">P.H</span>
            </PaletteBtn>
            <PaletteBtn
              active={tech?.harmonic === 'tap'}
              dimmed={!hasNote && tech?.harmonic !== 'tap'}
              onClick={() => runTech('tapHarmonic')}
              title="Armónico golpeado (Tap Harmonic)"
            >
              <span className="text-[9px] font-bold font-mono">T.H</span>
            </PaletteBtn>
            <PaletteBtn
              active={tech?.slideType === 'legato'}
              dimmed={!hasNote && tech?.slideType !== 'legato'}
              onClick={() => ensureEditAndRun(() => setSlideTypeAtCursor('legato'))}
              title="Slide Legato (S)"
            >
              <span className="text-[9px] font-mono">1/3</span>
            </PaletteBtn>
            <PaletteBtn
              active={tech?.slideType === 'shift'}
              dimmed={!hasNote && tech?.slideType !== 'shift'}
              onClick={() => ensureEditAndRun(() => setSlideTypeAtCursor('shift'))}
              title="Slide Shift"
            >
              <span className="text-[9px] font-mono">1—3</span>
            </PaletteBtn>
            <PaletteBtn
              active={tech?.slideType === 'intoBelow'}
              dimmed={!hasNote && tech?.slideType !== 'intoBelow'}
              onClick={() => ensureEditAndRun(() => setSlideTypeAtCursor('intoBelow'))}
              title="Slide entrada desde abajo"
            >
              <span className="text-[9px] font-mono">/3</span>
            </PaletteBtn>
            <PaletteBtn
              active={tech?.slideType === 'intoAbove'}
              dimmed={!hasNote && tech?.slideType !== 'intoAbove'}
              onClick={() => ensureEditAndRun(() => setSlideTypeAtCursor('intoAbove'))}
              title="Slide entrada desde arriba"
            >
              <span className="text-[9px] font-mono">\3</span>
            </PaletteBtn>
            <PaletteBtn
              active={tech?.slideType === 'outDown'}
              dimmed={!hasNote && tech?.slideType !== 'outDown'}
              onClick={() => ensureEditAndRun(() => setSlideTypeAtCursor('outDown'))}
              title="Slide salida descendente"
            >
              <span className="text-[9px] font-mono">3\</span>
            </PaletteBtn>
            <PaletteBtn
              active={tech?.slideType === 'outUp'}
              dimmed={!hasNote && tech?.slideType !== 'outUp'}
              onClick={() => ensureEditAndRun(() => setSlideTypeAtCursor('outUp'))}
              title="Slide salida ascendente"
            >
              <span className="text-[9px] font-mono">3/</span>
            </PaletteBtn>
          </div>

          {/* Tech Row 4: H/P, tap, slap, pop, Left/Right hand, String */}
          <div className="grid grid-cols-8 gap-0.5">
            <PaletteBtn
              active={Boolean(beat?.tap)}
              onClick={() => ensureEditAndRun(toggleBeatTap)}
              title="Tapping"
            >
              <span className="text-[10px] italic font-serif">tap</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(beat?.slap)}
              onClick={() => ensureEditAndRun(toggleBeatSlap)}
              title="Slap (Bajo)"
            >
              <span className="text-[10px] italic font-serif">slap</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(beat?.pop)}
              onClick={() => ensureEditAndRun(toggleBeatPop)}
              title="Pop (Bajo)"
            >
              <span className="text-[10px] italic font-serif">pop</span>
            </PaletteBtn>
            <PaletteBtn title="Digitación mano izquierda" dimmed>
              <Hand className="w-3.5 h-3.5" />
            </PaletteBtn>
            <PaletteBtn title="Digitación mano derecha" dimmed>
              <Hand className="w-3.5 h-3.5 -scale-x-100" />
            </PaletteBtn>
            <PaletteBtn title={`Cuerda actual: ${cursor.stringNumber}`} dimmed>
              <span className="w-4 h-4 rounded-full border text-[9px] font-mono flex items-center justify-center">
                {cursor.stringNumber}
              </span>
            </PaletteBtn>
            <div />
            <div />
          </div>

          {/* Tech Row 5: Brush Up/Down, Arpeggio Up/Down, Trill, Pick Down, Pick Up */}
          <div className="grid grid-cols-8 gap-0.5">
            <PaletteBtn
              active={beat?.brush === 'up'}
              onClick={() => ensureEditAndRun(() => setBeatBrush('up'))}
              title="Rasgueo ascendente (Brush Up)"
            >
              <span className="text-[12px]">↑</span>
            </PaletteBtn>
            <PaletteBtn
              active={beat?.brush === 'down'}
              onClick={() => ensureEditAndRun(() => setBeatBrush('down'))}
              title="Rasgueo descendente (Brush Down)"
            >
              <span className="text-[12px]">↓</span>
            </PaletteBtn>
            <PaletteBtn
              active={beat?.brush === 'arpeggioUp'}
              onClick={() => ensureEditAndRun(() => setBeatBrush('arpeggioUp'))}
              title="Arpegio ascendente"
            >
              <span className="font-smufl text-[16px] translate-y-[2px]">{'\uE634'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={beat?.brush === 'arpeggioDown'}
              onClick={() => ensureEditAndRun(() => setBeatBrush('arpeggioDown'))}
              title="Arpegio descendente"
            >
              <span className="font-smufl text-[16px] translate-y-[2px]">{'\uE635'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={Boolean(tech?.trill)}
              dimmed={!hasNote && !tech?.trill}
              onClick={() => runTech('trill')}
              title="Trino (tr.)"
            >
              <span className="font-smufl text-[16px] translate-y-[2px]">{'\uE566'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={beat?.pickStroke === 'down'}
              onClick={() => ensureEditAndRun(() => setBeatPickStroke('down'))}
              title="Púa hacia abajo"
            >
              <span className="font-smufl text-[15px] translate-y-[2px]">{'\uE610'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={beat?.pickStroke === 'up'}
              onClick={() => ensureEditAndRun(() => setBeatPickStroke('up'))}
              title="Púa hacia arriba"
            >
              <span className="font-smufl text-[15px] translate-y-[2px]">{'\uE612'}</span>
            </PaletteBtn>
            <div />
          </div>

          {/* Tech Row 6: Fade-In / Out / Swell, Mordents, Turns, Golpe (Pulgar) & Golpe (Dedo) */}
          <div className="grid grid-cols-8 gap-0.5">
            <PaletteBtn
              active={
                beat?.fade === 'fadeIn' ||
                (Boolean(beat?.fadeIn) && beat?.fade !== 'fadeOut' && beat?.fade !== 'volumeSwell')
              }
              onClick={() => ensureEditAndRun(() => setBeatFade('fadeIn'))}
              title="Fade-In progresivo"
            >
              <span className="text-[12px] font-mono">&lt;</span>
            </PaletteBtn>
            <PaletteBtn
              active={beat?.fade === 'fadeOut'}
              onClick={() => ensureEditAndRun(() => setBeatFade('fadeOut'))}
              title="Fade-Out progresivo"
            >
              <span className="text-[12px] font-mono">&gt;</span>
            </PaletteBtn>
            <PaletteBtn
              active={beat?.fade === 'volumeSwell'}
              onClick={() => ensureEditAndRun(() => setBeatFade('volumeSwell'))}
              title="Volume Swell (Crescendo + Fade-Out)"
            >
              <span className="text-[10px] font-mono">&lt;&gt;</span>
            </PaletteBtn>
            <PaletteBtn title="Mordente superior" dimmed>
              <span className="font-smufl text-[15px] translate-y-[1px]">{'\uE56C'}</span>
            </PaletteBtn>
            <PaletteBtn title="Grupeto" dimmed>
              <span className="font-smufl text-[15px] translate-y-[1px]">{'\uE567'}</span>
            </PaletteBtn>
            <PaletteBtn
              active={beat?.golpe === 'thumb'}
              onClick={() => ensureEditAndRun(() => toggleBeatGolpe('thumb'))}
              title="Golpe de pulgar en la tapa (Golpe Thumb)"
            >
              <span className="flex flex-col items-center leading-none">
                <span className="text-[8px] font-bold">✦</span>
                <span className="text-[9px] font-mono -mt-0.5">P</span>
              </span>
            </PaletteBtn>
            <PaletteBtn
              active={beat?.golpe === 'finger'}
              onClick={() => ensureEditAndRun(() => toggleBeatGolpe('finger'))}
              title="Golpe con dedo / uña en la tapa (Golpe Finger)"
            >
              <span className="flex flex-col items-center leading-none">
                <span className="text-[9px] font-mono">D</span>
                <span className="text-[8px] font-bold -mt-0.5">✦</span>
              </span>
            </PaletteBtn>
            <div />
          </div>
        </div>
      )}

      {/* ═══ SECTION 4: Chord, Scale, Text (TXT), Section [A] (exact GP8 bottom block!) ═══ */}
      <div className="py-2 border-b space-y-1" style={{ borderColor: 'var(--ag-border)' }}>
        <div className="grid grid-cols-8 gap-0.5">
          <PaletteBtn
            active={Boolean(beat?.chord) || chordModalOpen}
            onClick={openChordDiagramModal}
            title="Diagrama de acorde (librería y editor)"
          >
            <ChordGridIcon className="w-4 h-4" />
          </PaletteBtn>
          <PaletteBtn title="Escalas" dimmed>
            <ChordGridIcon className="w-4 h-4 opacity-70" />
          </PaletteBtn>
          <PaletteBtn title="Cejilla / Barre" dimmed>
            <span className="text-[11px] font-serif">⌈</span>
          </PaletteBtn>
          <PaletteBtn title="Bajo / Voz" dimmed>
            <span className="text-[10px] font-bold font-serif">BV</span>
          </PaletteBtn>
          <PaletteBtn title="Marcador de tiempo" dimmed>
            <span className="text-[9px] font-mono">0:00</span>
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(beat?.lyrics)}
            onClick={() => openPrompt('lyrics')}
            title="Añadir texto / letra (TXT)"
          >
            <span className="text-[9px] font-bold font-mono">TXT</span>
          </PaletteBtn>
          <PaletteBtn
            active={Boolean(masterBar?.sectionTitle)}
            onClick={() => openPrompt('section')}
            title="Marcador de sección [A] (Intro, Verso, Estribillo, Solo...)"
          >
            <span className="w-4 h-4 rounded-[3px] border text-[10px] font-bold font-serif flex items-center justify-center">
              A
            </span>
          </PaletteBtn>
          <div />
        </div>
      </div>

      {/* ═══ SECTION 5: Tempo & Automations (exact GP8 footer row!) ═══ */}
      <div className="pt-2">
        <div className="grid grid-cols-8 gap-0.5">
          <PaletteBtn
            onClick={() => {
              useUIStore.getState().setRightInspectorTab('song');
            }}
            title={`Tempo actual: ${doc?.tempo ?? 120} BPM (abrir Inspector)`}
          >
            <span className="flex items-center gap-0.5">
              <span className="font-smufl text-[14px] translate-y-[2px]">{'\uE1D5'}</span>
              <span className="text-[10px] font-bold">=</span>
            </span>
          </PaletteBtn>
          <PaletteBtn title="Automatización Máster" dimmed>
            <svg viewBox="0 0 18 16" className="w-4 h-3.5" fill="currentColor">
              <rect x="2" y="10" width="2.5" height="4" rx="0.5" />
              <rect x="6" y="7" width="2.5" height="7" rx="0.5" />
              <rect x="10" y="4" width="2.5" height="10" rx="0.5" />
            </svg>
          </PaletteBtn>
          <PaletteBtn title="Automatización Pista" dimmed>
            <svg viewBox="0 0 18 16" className="w-4 h-3.5" fill="currentColor">
              <rect x="2" y="7" width="2.5" height="7" rx="0.5" />
              <rect x="6" y="10" width="2.5" height="4" rx="0.5" />
              <rect x="10" y="5" width="2.5" height="9" rx="0.5" />
              <rect x="14" y="8" width="2.5" height="6" rx="0.5" />
            </svg>
          </PaletteBtn>
          <PaletteBtn
            active={isDesignMode}
            onClick={() => {
              if (!isDesignMode && useScoreStore.getState().layoutMode !== 'page') {
                alphaTabBridge.setLayoutMode('page');
              }
              toggleDesignMode();
            }}
            title="Modo Diseño: redimensionar compases y sistemas (+ / − por línea)"
          >
            <svg
              viewBox="0 0 18 16"
              className="w-4 h-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="2.5" y1="2.5" x2="2.5" y2="13.5" />
              <line x1="15.5" y1="2.5" x2="15.5" y2="13.5" />
              <line x1="5.5" y1="8" x2="12.5" y2="8" />
              <polyline points="7.5 6 5.5 8 7.5 10" />
              <polyline points="10.5 6 12.5 8 10.5 10" />
            </svg>
          </PaletteBtn>
          <div />
          <div />
          <div />
          <div />
        </div>
      </div>
    </aside>
  );
}
