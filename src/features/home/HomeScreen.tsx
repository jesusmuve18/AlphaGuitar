import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Command,
  FileMusic,
  FilePlus2,
  FolderOpen,
  Guitar,
  Keyboard,
  Layers,
  Pin,
  Play,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { alphaTabBridge } from '../../core/notation/alphaTabBridge';
import {
  SCORE_EXAMPLES,
  SCORE_TEMPLATES,
} from '../../core/notation/sampleLibrary';
import {
  clearRecentScores,
  getRecentScores,
  togglePinRecentScore,
  type RecentScoreRecord,
} from '../../core/storage/db';
import { useEditorStore } from '../../store/useEditorStore';
import { useUIStore } from '../../store/useUIStore';

type RightSectionTab = 'templates' | 'examples';

interface HomeScreenProps {
  onOpenFile: () => void;
}

/**
 * VS Code-inspired integrated Welcome ("Inicio") view hosted directly inside the
 * main editor pane as a dismissible tab, keeping the full workbench shell & audio engine active.
 */
export function HomeScreen({ onOpenFile }: HomeScreenProps) {
  const [rightTab, setRightTab] = useState<RightSectionTab>('templates');
  const [searchQuery, setSearchQuery] = useState('');
  const [recentFiles, setRecentFiles] = useState<RecentScoreRecord[]>([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const activeView = useUIStore((s) => s.activeView);
  const setActiveView = useUIStore((s) => s.setActiveView);
  const upsertActiveTab = useUIStore((s) => s.upsertActiveTab);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const setHelpModalOpen = useUIStore((s) => s.setHelpModalOpen);

  const createNewScore = useEditorStore((s) => s.createNewScore);
  const loadEditableScore = useEditorStore((s) => s.loadEditableScore);

  const refreshRecent = useCallback(async () => {
    const list = await getRecentScores();
    setRecentFiles(list);
  }, []);

  useEffect(() => {
    if (activeView === 'home') {
      void refreshRecent();
    }
  }, [activeView, refreshRecent]);

  const filteredRecent = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return recentFiles;
    return recentFiles.filter(
      (r) =>
        r.fileName.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.artist.toLowerCase().includes(q)
    );
  }, [recentFiles, searchQuery]);

  const handleNewBlank = () => {
    upsertActiveTab('Nueva Tablatura');
    setActiveView('studio');
    alphaTabBridge.scheduleOnReady(() => {
      createNewScore('Nueva Tablatura');
    });
  };

  const handleOpenRecent = (record: RecentScoreRecord) => {
    upsertActiveTab(record.title || record.fileName, record.artist);
    setActiveView('studio');
    alphaTabBridge.scheduleOnReady(() => {
      void alphaTabBridge.loadFromBuffer(record.fileName, record.data);
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    upsertActiveTab(file.name);
    setActiveView('studio');
    alphaTabBridge.scheduleOnReady(() => {
      void alphaTabBridge.loadLocalFile(file);
    });
  };

  return (
    <div
      className="relative flex-1 min-h-0 overflow-y-auto select-none"
      style={{ backgroundColor: 'var(--ag-bg)', color: 'var(--ag-text)' }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag & drop overlay */}
      {isDraggingFile && (
        <div
          className="pointer-events-none absolute inset-4 z-50 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 backdrop-blur-xs"
          style={{
            borderColor: 'var(--ag-accent)',
            backgroundColor: 'rgba(var(--ag-accent-rgb), 0.12)',
          }}
        >
          <Upload className="w-8 h-8 ag-accent-text" />
          <p className="text-sm font-semibold">
            Suelta aquí tu archivo .gp, .gpx, .gp5, .mid o .tex
          </p>
        </div>
      )}

      {/* VS Code Welcome Container */}
      <div className="max-w-4xl mx-auto px-8 sm:px-12 py-10 sm:py-12">
        {/* Header */}
        <header className="mb-9">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-3xl font-light tracking-tight">
              Alpha<span className="font-semibold">Guitar</span>
            </h1>
            <span
              className="text-[11px] font-mono px-1.5 py-0.5 rounded border"
              style={{
                backgroundColor: 'var(--ag-panel)',
                borderColor: 'var(--ag-border)',
                color: 'var(--ag-text-muted)',
              }}
            >
              GPLv3
            </span>
          </div>
          <p
            className="text-sm mt-1.5"
            style={{ color: 'var(--ag-text-muted)' }}
          >
            Editor y reproductor open source de tablaturas y partituras
          </p>
        </header>

        {/* Two-Column VS Code Welcome Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* LEFT COLUMN: Iniciar + Recientes */}
          <div className="lg:col-span-5 flex flex-col gap-8">
            {/* Section: Iniciar */}
            <section>
              <h2
                className="text-[11px] font-semibold uppercase tracking-wider mb-3"
                style={{ color: 'var(--ag-text-muted)' }}
              >
                Iniciar
              </h2>
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={handleNewBlank}
                  className="group flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-md text-xs transition cursor-pointer hover:bg-[var(--ag-hover)] text-left"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <FilePlus2 className="w-4 h-4 shrink-0 ag-accent-text" />
                    <span className="font-medium truncate">Nuevo archivo...</span>
                  </span>
                  <kbd
                    className="text-[10px] font-mono shrink-0"
                    style={{ color: 'var(--ag-text-muted)' }}
                  >
                    Ctrl+N
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={onOpenFile}
                  className="group flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-md text-xs transition cursor-pointer hover:bg-[var(--ag-hover)] text-left"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <FolderOpen className="w-4 h-4 shrink-0 ag-accent-text" />
                    <span className="font-medium truncate">Abrir archivo...</span>
                  </span>
                  <kbd
                    className="text-[10px] font-mono shrink-0"
                    style={{ color: 'var(--ag-text-muted)' }}
                  >
                    Ctrl+O
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(true)}
                  className="group flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-md text-xs transition cursor-pointer hover:bg-[var(--ag-hover)] text-left"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Command className="w-4 h-4 shrink-0 ag-accent-text" />
                    <span className="font-medium truncate">
                      Paleta de comandos...
                    </span>
                  </span>
                  <kbd
                    className="text-[10px] font-mono shrink-0"
                    style={{ color: 'var(--ag-text-muted)' }}
                  >
                    Ctrl+K
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setHelpModalOpen(true)}
                  className="group flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-md text-xs transition cursor-pointer hover:bg-[var(--ag-hover)] text-left"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Keyboard className="w-4 h-4 shrink-0 ag-accent-text" />
                    <span className="font-medium truncate">
                      Atajos de teclado y guía
                    </span>
                  </span>
                  <kbd
                    className="text-[10px] font-mono shrink-0"
                    style={{ color: 'var(--ag-text-muted)' }}
                  >
                    ?
                  </kbd>
                </button>
              </div>
            </section>

            {/* Section: Recientes */}
            <section>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--ag-text-muted)' }}
                >
                  Recientes
                </h2>
                {recentFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void clearRecentScores().then(refreshRecent)}
                    className="inline-flex items-center gap-1 text-[10px] opacity-65 hover:opacity-100 transition cursor-pointer"
                    style={{ color: 'var(--ag-text-muted)' }}
                    title="Limpiar historial de archivos recientes"
                  >
                    <Trash2 className="w-3 h-3" />
                    Limpiar
                  </button>
                )}
              </div>

              {recentFiles.length > 4 && (
                <div className="relative mb-2.5">
                  <Search
                    className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--ag-text-muted)' }}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filtrar recientes..."
                    className="w-full pl-8 pr-2.5 py-1 rounded-md border text-xs focus:outline-none focus:border-[var(--ag-accent)] transition"
                    style={{
                      backgroundColor: 'var(--ag-input)',
                      borderColor: 'var(--ag-border)',
                      color: 'var(--ag-text)',
                    }}
                  />
                </div>
              )}

              {filteredRecent.length === 0 ? (
                <div
                  className="rounded-lg border border-dashed px-4 py-5 text-xs"
                  style={{
                    borderColor: 'var(--ag-border)',
                    color: 'var(--ag-text-muted)',
                  }}
                >
                  {recentFiles.length === 0 ? (
                    <>
                      Aún no hay archivos recientes. Abre un archivo{' '}
                      <span className="font-mono">.gp</span>,{' '}
                      <span className="font-mono">.gpx</span> o{' '}
                      <span className="font-mono">.gp5</span> o arrástralo
                      directamente aquí.
                    </>
                  ) : (
                    'Ningún archivo reciente coincide con el filtro.'
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-0.5 max-h-72 overflow-y-auto pr-1">
                  {filteredRecent.map((r) => (
                    <div
                      key={r.id ?? r.fileName}
                      onClick={() => handleOpenRecent(r)}
                      className="group flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs cursor-pointer transition hover:bg-[var(--ag-hover)]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileMusic
                          className="w-3.5 h-3.5 shrink-0 opacity-70 group-hover:opacity-100"
                          style={{ color: 'var(--ag-accent)' }}
                        />
                        <div className="min-w-0">
                          <div className="font-medium truncate">
                            {r.title || r.fileName}
                          </div>
                          {(r.artist || r.fileName !== r.title) && (
                            <div
                              className="text-[10px] truncate"
                              style={{ color: 'var(--ag-text-muted)' }}
                            >
                              {r.artist || r.fileName}
                            </div>
                          )}
                        </div>
                      </div>
                      {r.id !== undefined && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void togglePinRecentScore(r.id!).then(refreshRecent);
                          }}
                          className={`p-1 rounded transition cursor-pointer ${
                            r.pinned
                              ? 'opacity-100 ag-accent-text'
                              : 'opacity-0 group-hover:opacity-60 hover:!opacity-100'
                          }`}
                          title={r.pinned ? 'Desfijar' : 'Fijar arriba'}
                        >
                          <Pin className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN: Plantillas y Ejemplos (VS Code Walkthrough-style cards) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ag-text-muted)' }}
              >
                Comenzar con
              </h2>
              <div
                className="inline-flex rounded-md border p-0.5 text-[11px]"
                style={{
                  backgroundColor: 'var(--ag-panel)',
                  borderColor: 'var(--ag-border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setRightTab('templates')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-medium transition cursor-pointer ${
                    rightTab === 'templates'
                      ? 'ag-accent-bg'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  Plantillas
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('examples')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-medium transition cursor-pointer ${
                    rightTab === 'examples'
                      ? 'ag-accent-bg'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  Ejemplos
                </button>
              </div>
            </div>

            {rightTab === 'templates' ? (
              <div className="flex flex-col gap-2.5">
                {SCORE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      const doc = tpl.create();
                      upsertActiveTab(doc.title);
                      setActiveView('studio');
                      alphaTabBridge.scheduleOnReady(() => {
                        loadEditableScore(doc);
                      });
                    }}
                    className="group w-full text-left rounded-lg border px-4 py-3 transition cursor-pointer hover:border-[var(--ag-accent)]"
                    style={{
                      backgroundColor: 'var(--ag-panel)',
                      borderColor: 'var(--ag-border-subtle)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 mt-0.5 border"
                          style={{
                            backgroundColor: 'var(--ag-surface)',
                            borderColor: 'var(--ag-border)',
                          }}
                        >
                          <Guitar className="w-4 h-4 ag-accent-text" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold group-hover:underline">
                            {tpl.name}
                          </div>
                          <p
                            className="text-[11px] mt-0.5"
                            style={{ color: 'var(--ag-text-muted)' }}
                          >
                            {tpl.description}
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {tpl.tracksSummary.map((tr) => (
                              <span
                                key={tr}
                                className="text-[10px] px-1.5 py-0.5 rounded border"
                                style={{
                                  backgroundColor: 'var(--ag-bg)',
                                  borderColor: 'var(--ag-border-subtle)',
                                  color: 'var(--ag-text-secondary)',
                                }}
                              >
                                {tr}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <span
                        className="text-[10px] font-medium opacity-0 group-hover:opacity-100 transition ag-accent-text shrink-0"
                      >
                        Crear →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {SCORE_EXAMPLES.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      upsertActiveTab(ex.title, ex.artist);
                      setActiveView('studio');
                      alphaTabBridge.scheduleOnReady(() => {
                        alphaTabBridge.loadAlphaTexString(
                          ex.title,
                          ex.alphaTex,
                          'demo'
                        );
                      });
                    }}
                    className="group w-full text-left rounded-lg border px-4 py-3 transition cursor-pointer hover:border-[var(--ag-accent)]"
                    style={{
                      backgroundColor: 'var(--ag-panel)',
                      borderColor: 'var(--ag-border-subtle)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 mt-0.5 border"
                          style={{
                            backgroundColor: 'var(--ag-surface)',
                            borderColor: 'var(--ag-border)',
                          }}
                        >
                          <Play className="w-3.5 h-3.5 ag-accent-text" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold group-hover:underline">
                              {ex.title}
                            </span>
                            <span
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                              style={{
                                backgroundColor: 'var(--ag-bg)',
                                color: 'var(--ag-text-muted)',
                              }}
                            >
                              {ex.tempo} BPM
                            </span>
                          </div>
                          <p
                            className="text-[11px] mt-0.5"
                            style={{ color: 'var(--ag-text-muted)' }}
                          >
                            {ex.artist}
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {ex.tracksSummary.map((tr) => (
                              <span
                                key={tr}
                                className="text-[10px] px-1.5 py-0.5 rounded border"
                                style={{
                                  backgroundColor: 'var(--ag-bg)',
                                  borderColor: 'var(--ag-border-subtle)',
                                  color: 'var(--ag-text-secondary)',
                                }}
                              >
                                {tr}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-medium opacity-0 group-hover:opacity-100 transition ag-accent-text shrink-0">
                        Abrir →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Quick Drag & Drop / Shortcut Tip */}
            <div
              className="mt-1 rounded-lg border px-4 py-2.5 flex items-center justify-between gap-3 text-[11px]"
              style={{
                backgroundColor: 'var(--ag-panel-alt)',
                borderColor: 'var(--ag-border-subtle)',
                color: 'var(--ag-text-muted)',
              }}
            >
              <span>
                Arrastra cualquier partitura{' '}
                <span className="font-mono">.gp</span> /{' '}
                <span className="font-mono">.gpx</span> /{' '}
                <span className="font-mono">.gp5</span> /{' '}
                <span className="font-mono">.mid</span> aquí para abrirla al
                instante.
              </span>
              <button
                type="button"
                onClick={() => setActiveView('studio')}
                className="shrink-0 font-medium ag-accent-text hover:underline cursor-pointer"
              >
                Ir a la partitura →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
