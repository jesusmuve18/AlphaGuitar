import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  alphaTabBridge,
  BASE_PAGE_SHEET_WIDTH,
  type DesignBarDividerHandle,
  type DesignDragSnapshot,
  type DesignModeLayout,
  type EditCursorOverlay,
  type EditSelectionRect,
  type InvalidBarRect,
  type PageFolioSlice,
} from '../../core/notation/alphaTabBridge';
import { getA4MetricsForPrintableWidth } from '../../core/notation/pageLayout';
import { useEditorStore } from '../../store/useEditorStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useScoreStore } from '../../store/useScoreStore';
import { useUIStore } from '../../store/useUIStore';

interface ActiveDividerDrag {
  snapshot: DesignDragSnapshot;
  currentX: number;
  lastAppliedX: number;
  lastApplyMs: number;
}

export function TabViewport() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const renderTargetRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [renderTick, setRenderTick] = useState(0);
  const [cursorOverlay, setCursorOverlay] = useState<EditCursorOverlay | null>(null);
  const [invalidBarRects, setInvalidBarRects] = useState<InvalidBarRect[]>([]);
  const [selectionRects, setSelectionRects] = useState<EditSelectionRect[]>([]);
  const [designLayout, setDesignLayout] = useState<DesignModeLayout>({
    systems: [],
    dividers: [],
    hasCustomLayout: false,
  });
  const [pageFolios, setPageFolios] = useState<PageFolioSlice[]>([]);
  const [dragDivider, setDragDivider] = useState<ActiveDividerDrag | null>(null);
  const dragDividerRef = useRef<ActiveDividerDrag | null>(null);

  const sheetTheme = useScoreStore((s) => s.sheetTheme);
  const layoutMode = useScoreStore((s) => s.layoutMode);
  const zoom = useScoreStore((s) => s.zoom);
  const isLoadingScore = useScoreStore((s) => s.isLoadingScore);
  const isRendering = useScoreStore((s) => s.isRendering);
  const errorMessage = useScoreStore((s) => s.errorMessage);
  const setErrorMessage = useScoreStore((s) => s.setErrorMessage);
  const isPlaying = usePlayerStore((s) => s.isPlaying);

  const isEditMode = useEditorStore((s) => s.isEditMode);
  const cursor = useEditorStore((s) => s.cursor);
  const selection = useEditorStore((s) => s.selection);
  const document = useEditorStore((s) => s.document);

  const isDesignMode = useUIStore((s) => s.isDesignMode);
  const setDesignMode = useUIStore((s) => s.setDesignMode);

  useEffect(() => {
    const renderEl = renderTargetRef.current;
    const scrollEl = scrollContainerRef.current;
    if (!renderEl || !scrollEl) return;

    const unsubscribeRender = alphaTabBridge.onRenderFinished(() => {
      setRenderTick((t) => t + 1);
    });

    void alphaTabBridge.mount(renderEl, scrollEl);

    return () => {
      unsubscribeRender();
      alphaTabBridge.destroy();
    };
  }, []);

  // Recompute Guitar Pro-style primary + shadow edit cursors, full-staff selection & invalid bar highlights
  useEffect(() => {
    if (!isEditMode) {
      setCursorOverlay(null);
      setInvalidBarRects([]);
      setSelectionRects([]);
      return;
    }
    const overlay = alphaTabBridge.getEditCursorOverlay(cursor);
    if (overlay) {
      setCursorOverlay(overlay);
    }
    setInvalidBarRects(alphaTabBridge.getInvalidBarRects(cursor.trackIndex));
    setSelectionRects(alphaTabBridge.getEditSelectionRects(selection));
  }, [isEditMode, cursor, selection, document, renderTick]);

  const printableWidth = Math.round(BASE_PAGE_SHEET_WIDTH * zoom);
  const { outerWidthPx: folioWidth, outerFolioHeightPx: targetFolioHeight } =
    getA4MetricsForPrintableWidth(printableWidth);

  // Recompute Guitar Pro 8 Design Mode handles (`▼` barline dividers + per-system `+` / `-` buttons)
  useEffect(() => {
    if (!isDesignMode || layoutMode !== 'page') {
      setDesignLayout({ systems: [], dividers: [], hasCustomLayout: false });
      return;
    }
    const update = () => setDesignLayout(alphaTabBridge.getDesignModeLayout());
    update();
    const rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [isDesignMode, layoutMode, zoom, document, renderTick]);

  // Recompute full-size A4 paginated folios using the EXACT same pagination math as PDF export
  useEffect(() => {
    if (layoutMode !== 'page') {
      setPageFolios([]);
      return;
    }
    const update = () =>
      setPageFolios(alphaTabBridge.getPageFolios(printableWidth));
    update();
    const rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [layoutMode, printableWidth, document, renderTick]);

  // Live real-time barline dragging in Design Mode (updates score smoothly while dragging + commits exact width on mouseup)
  useEffect(() => {
    if (!dragDivider) return;

    const onMouseMove = (e: MouseEvent) => {
      const renderEl = renderTargetRef.current;
      const current = dragDividerRef.current;
      if (!renderEl || !current) return;
      const rect = renderEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const { divider } = current.snapshot;
      const totalW = Math.max(1, divider.rightEndX - divider.leftStartX);
      const minX = divider.isTailHandle
        ? divider.leftStartX + 48
        : divider.leftStartX + Math.max(36, totalW * 0.18);
      const maxX = divider.isTailHandle
        ? divider.rightEndX
        : divider.rightEndX - Math.max(36, totalW * 0.18);
      const clampedX = Math.max(minX, Math.min(maxX, relX));

      const now = performance.now();
      let lastAppliedX = current.lastAppliedX;
      let lastApplyMs = current.lastApplyMs;

      // Throttle live re-renders to ~65ms when alphaTab is idle so bars resize smoothly in real time
      if (
        !alphaTabBridge.isDesignBusy() &&
        now - lastApplyMs >= 65 &&
        Math.abs(clampedX - lastAppliedX) >= 5
      ) {
        alphaTabBridge.applyDividerDrag(current.snapshot, clampedX);
        lastAppliedX = clampedX;
        lastApplyMs = now;
      }

      const updated: ActiveDividerDrag = {
        snapshot: current.snapshot,
        currentX: clampedX,
        lastAppliedX,
        lastApplyMs,
      };
      dragDividerRef.current = updated;
      setDragDivider(updated);
    };

    const onMouseUp = () => {
      const current = dragDividerRef.current;
      dragDividerRef.current = null;
      setDragDivider(null);
      if (!current) return;
      alphaTabBridge.applyDividerDrag(current.snapshot, current.currentX);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [Boolean(dragDivider)]);

  const startDividerDrag = (
    e: React.MouseEvent,
    divider: DesignBarDividerHandle
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const snapshot = alphaTabBridge.beginDividerDrag(divider);
    if (!snapshot) return;
    const initial: ActiveDividerDrag = {
      snapshot,
      currentX: divider.handleX,
      lastAppliedX: divider.handleX,
      lastApplyMs: 0,
    };
    dragDividerRef.current = initial;
    setDragDivider(initial);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void alphaTabBridge.loadLocalFile(file);
    }
  };

  return (
    <main
      className="relative isolate flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Design Mode action strip (only shown when Design Mode is active) */}
      {isDesignMode && (
        <div
          className="shrink-0 flex items-center justify-between gap-2 px-3 py-0.5 border-b text-[10px]"
          style={{
            backgroundColor: 'var(--ag-panel-alt)',
            borderColor: 'var(--ag-border-subtle)',
            color: 'var(--ag-text-muted)',
          }}
        >
          <span className="flex items-center gap-2 truncate">
            <strong className="ag-accent-text">MODO DISEÑO</strong>
            <span className="truncate">
              Arrastra los tiradores ▼ para ajustar el ancho de compases • Usa + / − a la derecha para compases por sistema
            </span>
            <button
              type="button"
              onClick={() => alphaTabBridge.resetDesignLayout()}
              className="px-1.5 py-0.5 rounded border text-[9px] font-medium inline-flex items-center gap-1 hover:bg-[var(--ag-hover)] cursor-pointer shrink-0"
              style={{ borderColor: 'var(--ag-border)' }}
              title="Restablecer anchos de compás y saltos de sistema automáticos"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Restablecer
            </button>
            <button
              type="button"
              onClick={() => setDesignMode(false)}
              className="px-1.5 py-0.5 rounded border text-[9px] font-medium hover:bg-[var(--ag-hover)] cursor-pointer shrink-0"
              style={{ borderColor: 'var(--ag-border)' }}
            >
              Salir (Esc)
            </button>
          </span>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-1.5 bg-rose-950/80 border-b border-rose-500/40 text-rose-200 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-300 hover:text-white text-xs underline cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Scrollable Sheet Canvas */}
      <div
        ref={scrollContainerRef}
        className="relative flex-1 overflow-auto transition-colors duration-200"
        style={{
          backgroundColor:
            layoutMode === 'horizontal'
              ? sheetTheme === 'dark'
                ? '#171922'
                : '#ffffff'
              : 'var(--ag-canvas-bg)',
        }}
      >
        {/* Single unified render wrapper (never unmounts renderTargetRef when switching Page <-> Horizontal!) */}
        <div
          className={
            layoutMode === 'horizontal'
              ? 'w-max min-w-full min-h-full px-6 py-6'
              : 'min-w-fit px-4 sm:px-8 py-5 min-h-full'
          }
        >
          <div
            className={
              layoutMode === 'horizontal'
                ? 'w-max min-w-full'
                : 'mx-auto pl-5 sm:pl-7 pr-10 sm:pr-12 pt-5 pb-6'
            }
            style={
              layoutMode === 'horizontal'
                ? undefined
                : { width: `${folioWidth}px` }
            }
          >
            <div
              className={`relative select-none ${isEditMode && !isPlaying ? 'ag-edit-mode' : ''}`}
              style={
                layoutMode === 'page' && pageFolios.length > 0
                  ? {
                      minHeight: `${
                        pageFolios[pageFolios.length - 1].top +
                        pageFolios[pageFolios.length - 1].height
                      }px`,
                    }
                  : layoutMode === 'page'
                    ? { minHeight: `${targetFolioHeight}px` }
                    : undefined
              }
            >
              {/* Full A4 Paginated Folios background stack (real A4 height + bottom margin + desk gap) */}
              {layoutMode === 'page' &&
                (pageFolios.length > 0
                  ? pageFolios
                  : [
                      {
                        pageNumber: 1,
                        totalPages: 1,
                        top: 0,
                        height: targetFolioHeight,
                        contentStartY: 0,
                        breakGapY: null,
                        shiftY: 0,
                      },
                    ]
                ).map((folio) => {
                  const isFirst = folio.pageNumber === 1;
                  const topOffset = isFirst ? -20 : folio.top;
                  const cardHeight = isFirst ? folio.height + 20 : folio.height;
                  return (
                    <div
                      key={`folio-${folio.pageNumber}`}
                      className={`pointer-events-none absolute -left-5 sm:-left-7 -right-10 sm:-right-12 z-0 rounded-md transition-colors duration-200 ${
                        sheetTheme === 'dark'
                          ? 'bg-[#171922] border border-[#2c3140] shadow-[0_10px_30px_rgba(0,0,0,0.45)]'
                          : 'bg-white border border-zinc-300 shadow-[0_8px_28px_rgba(0,0,0,0.18)]'
                      }`}
                      style={{
                        top: `${topOffset}px`,
                        height: `${cardHeight}px`,
                      }}
                    >
                      <span
                        className="absolute bottom-3.5 right-5 text-[10px] font-mono select-none"
                        style={{
                          color:
                            sheetTheme === 'dark'
                              ? 'rgba(148, 163, 184, 0.55)'
                              : 'rgba(100, 116, 139, 0.72)',
                        }}
                      >
                        Página {folio.pageNumber} / {folio.totalPages}
                      </span>
                    </div>
                  );
                })}

              <div ref={renderTargetRef} className="relative z-10" />

              {/* Red highlight for non-empty invalid bars ONLY after the edit cursor leaves that bar */}
              {isEditMode &&
                invalidBarRects
                  .filter((barRect) => barRect.barIndex !== cursor.barIndex)
                  .map((barRect) => (
                  <div
                    key={barRect.barIndex}
                    className="pointer-events-none absolute z-[950] rounded-xs bg-rose-500/14 border border-rose-500/70"
                    style={{
                      left: `${barRect.x}px`,
                      top: `${barRect.y}px`,
                      width: `${barRect.width}px`,
                      height: `${barRect.height}px`,
                    }}
                  />
                ))}

              {/* Guitar Pro 8-style seamless full-staff selection highlight (hides edit cursors while active) */}
              {isEditMode &&
                !isPlaying &&
                selectionRects.map((sel) => (
                  <div
                    key={sel.key}
                    className="pointer-events-none absolute z-[1050] rounded-[2px]"
                    style={{
                      left: `${sel.x}px`,
                      top: `${sel.y}px`,
                      width: `${sel.width}px`,
                      height: `${sel.height}px`,
                      backgroundColor: 'rgba(var(--ag-accent-rgb), 0.28)',
                    }}
                  />
                ))}

              {/* Guitar Pro 8-style Shadow Cursor on the counterpart staff (standard staff <-> tablature) */}
              {isEditMode &&
                !isPlaying &&
                selectionRects.length === 0 &&
                cursorOverlay?.shadow && (
                  <div
                    className="pointer-events-none absolute z-[1080] rounded-[3px] border transition-all duration-75"
                    style={{
                      left: `${cursorOverlay.shadow.x}px`,
                      top: `${cursorOverlay.shadow.y}px`,
                      width: `${cursorOverlay.shadow.width}px`,
                      height: `${cursorOverlay.shadow.height}px`,
                      borderColor:
                        sheetTheme === 'dark'
                          ? 'rgba(148, 163, 184, 0.58)'
                          : 'rgba(71, 85, 105, 0.55)',
                      backgroundColor:
                        sheetTheme === 'dark'
                          ? 'rgba(148, 163, 184, 0.22)'
                          : 'rgba(100, 116, 139, 0.22)',
                    }}
                  />
                )}

              {/* Guitar Pro 8-style Primary Edit Cursor (hidden automatically whenever a drag/range selection is active) */}
              {isEditMode &&
                !isPlaying &&
                selectionRects.length === 0 &&
                cursorOverlay?.primary && (
                  <div
                    className="pointer-events-none absolute z-[1100] rounded-[3px] border-2 transition-all duration-75"
                    style={{
                      left: `${cursorOverlay.primary.x}px`,
                      top: `${cursorOverlay.primary.y}px`,
                      width: `${cursorOverlay.primary.width}px`,
                      height: `${cursorOverlay.primary.height}px`,
                      borderColor: 'var(--ag-accent)',
                      backgroundColor: 'rgba(var(--ag-accent-rgb), 0.24)',
                      boxShadow: '0 0 10px rgba(var(--ag-accent-rgb), 0.48)',
                    }}
                  />
                )}

              {/* Guitar Pro 8 Design Mode Overlays: Draggable Bar Dividers (▼) & Per-System +/- Bar Controls */}
              {isDesignMode && layoutMode === 'page' && (
                <>
                  {/* Barline width divider handles */}
                  {designLayout.dividers.map((div) => {
                    const isThisDragged = dragDivider?.snapshot.divider.key === div.key;
                    const x = isThisDragged ? dragDivider.currentX : div.handleX;
                    const lineHeight = Math.max(24, div.bottomY - div.topY);
                    return (
                      <div
                        key={div.key}
                        onMouseDown={(e) => startDividerDrag(e, div)}
                        onDoubleClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (div.isTailHandle || div.rightBarIndex === null) {
                            alphaTabBridge.resetSingleBarScale(div.leftBarIndex);
                          } else {
                            alphaTabBridge.resizeBarBoundary(
                              div.systemIndex,
                              div.leftBarIndex,
                              div.rightBarIndex,
                              0.5
                            );
                          }
                        }}
                        className="group absolute z-[1150] cursor-col-resize select-none"
                        style={{
                          left: `${x - 9}px`,
                          top: `${div.topY - 14}px`,
                          width: '18px',
                          height: `${lineHeight + 16}px`,
                        }}
                        title={
                          div.isTailHandle
                            ? 'Arrastra para redimensionar el último compás (doble clic para restablecer)'
                            : 'Arrastra para redimensionar el compás en tiempo real (doble clic para igualar)'
                        }
                      >
                        {/* GP8 downward triangle handle ▼ */}
                        <div
                          className="mx-auto w-0 h-0 transition-transform group-hover:scale-125"
                          style={{
                            borderLeft: '5px solid transparent',
                            borderRight: '5px solid transparent',
                            borderTop: `8px solid ${
                              isThisDragged ? '#ef4444' : 'var(--ag-accent)'
                            }`,
                            opacity: isThisDragged ? 1 : 0.85,
                          }}
                        />
                        {/* Vertical dashed/solid guide line */}
                        <div
                          className="mx-auto mt-0.5 transition-opacity"
                          style={{
                            width: isThisDragged ? '2px' : '1px',
                            height: `${lineHeight}px`,
                            backgroundColor: isThisDragged
                              ? '#ef4444'
                              : 'transparent',
                            borderLeft: isThisDragged
                              ? 'none'
                              : '1px dashed rgba(var(--ag-accent-rgb), 0.55)',
                          }}
                        />
                      </div>
                    );
                  })}

                  {/* Per-system right-side stacked + / − buttons (exact GP8 video layout!) */}
                  {designLayout.systems.map((sys) => (
                    <div
                      key={`sys-ctrl-${sys.systemIndex}`}
                      className="absolute z-[1160] flex flex-col rounded-full overflow-hidden shadow-md border"
                      style={{
                        left: `${sys.rightX + 8}px`,
                        top: `${sys.centerY - 22}px`,
                        borderColor: 'rgba(var(--ag-accent-rgb), 0.5)',
                        backgroundColor: 'var(--ag-panel)',
                      }}
                    >
                      <button
                        type="button"
                        disabled={!sys.canAddBar}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          alphaTabBridge.adjustSystemBarCount(sys.systemIndex, 1);
                        }}
                        className="w-5 h-5 flex items-center justify-center ag-accent-bg hover:brightness-110 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition"
                        title={`Añadir 1 compás a la línea ${sys.systemIndex + 1} (actual: ${sys.barCount})`}
                      >
                        <Plus className="w-3 h-3" strokeWidth={2.5} />
                      </button>
                      <button
                        type="button"
                        disabled={!sys.canRemoveBar}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          alphaTabBridge.adjustSystemBarCount(sys.systemIndex, -1);
                        }}
                        className="w-5 h-5 flex items-center justify-center ag-accent-bg border-t border-black/15 hover:brightness-110 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition"
                        title={`Quitar 1 compás de la línea ${sys.systemIndex + 1} (actual: ${sys.barCount})`}
                      >
                        <Minus className="w-3 h-3" strokeWidth={2.5} />
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Loading Spinner Overlay */}
        {(isLoadingScore || isRendering) && (
          <div
            className="pointer-events-none fixed bottom-8 right-8 flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs shadow-xl z-30"
            style={{
              backgroundColor: 'var(--ag-panel)',
              borderColor: 'var(--ag-accent)',
              color: 'var(--ag-accent)',
            }}
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{isLoadingScore ? 'Abriendo archivo…' : 'Renderizando…'}</span>
          </div>
        )}
      </div>

      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-6">
          <div
            className="max-w-md w-full rounded-2xl border-2 border-dashed p-8 text-center"
            style={{
              borderColor: 'var(--ag-accent)',
              backgroundColor: 'rgba(var(--ag-accent-rgb), 0.14)',
            }}
          >
            <Upload className="w-10 h-10 ag-accent-text mx-auto mb-3" />
            <h2 className="text-base font-semibold text-white">
              Suelta tu archivo aquí
            </h2>
            <p className="text-xs text-zinc-300 mt-1">
              Soporta <span className="ag-accent-text font-mono">.gp, .gp3, .gp4, .gp5, .gpx</span>,
              MusicXML (<span className="font-mono">.xml / .mxl</span>),{' '}
              <span className="font-mono">.tex</span> o SoundFonts{' '}
              <span className="font-mono">.sf2</span>
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
