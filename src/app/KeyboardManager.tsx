import { useEffect } from 'react';
import { midiBridge } from '../core/audio/midiBridge';
import { alphaTabBridge } from '../core/notation/alphaTabBridge';
import { useAudioEffectsStore } from '../store/useAudioEffectsStore';
import { useEditorStore } from '../store/useEditorStore';
import { usePlayerStore } from '../store/usePlayerStore';
import { useScoreStore } from '../store/useScoreStore';
import { useUIStore } from '../store/useUIStore';

const TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'number',
  'email',
  'password',
  'url',
  'tel',
]);

/**
 * Returns true ONLY when the user is actively typing inside a text field.
 * Non-text controls (<select>, <button>, <input type="range"|"checkbox"|"color">)
 * must NEVER steal Space, E, or other global musical shortcuts.
 */
function isTextEntryElement(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return TEXT_INPUT_TYPES.has(type);
  }
  return false;
}

function blurIfNonTextControl(el: Element | null): void {
  if (el instanceof HTMLElement && !isTextEntryElement(el)) {
    el.blur();
  }
}

interface KeyboardManagerProps {
  onOpenFile: () => void;
}

export function KeyboardManager({ onOpenFile }: KeyboardManagerProps) {
  // Web MIDI input listener: write incoming MIDI notes straight onto the active edit cursor
  useEffect(() => {
    return midiBridge.onNoteOn((midiNote) => {
      const editor = useEditorStore.getState();
      if (!editor.isEditMode || !editor.document) return;
      const track = editor.document.tracks[editor.cursor.trackIndex];
      if (!track || track.isPercussion) return;

      const capo = track.capo ?? 0;
      const curBase = track.tuning[editor.cursor.stringNumber - 1];
      if (curBase !== undefined) {
        const fret = midiNote - (curBase + capo);
        if (fret >= 0 && fret <= 24) {
          editor.setExactNote(editor.cursor.stringNumber, fret);
          return;
        }
      }
      for (let i = 0; i < track.tuning.length; i++) {
        const fret = midiNote - (track.tuning[i] + capo);
        if (fret >= 0 && fret <= 24) {
          editor.setExactNote(i + 1, fret);
          return;
        }
      }
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const ui = useUIStore.getState();
      const lowerKey = e.key.toLowerCase();

      // Official GP8 (Ctrl+E) & VSCode (Ctrl+K / Ctrl+Shift+P) Command Palette
      if (
        (e.ctrlKey || e.metaKey) &&
        (lowerKey === 'k' ||
          lowerKey === 'e' ||
          (e.shiftKey && lowerKey === 'p'))
      ) {
        e.preventDefault();
        ui.setCommandPaletteOpen(!ui.commandPaletteOpen);
        return;
      }

      // New File (Ctrl+N)
      if ((e.ctrlKey || e.metaKey) && lowerKey === 'n') {
        e.preventDefault();
        ui.setActiveView('studio');
        alphaTabBridge.scheduleOnReady(() => {
          useEditorStore.getState().createNewScore();
        });
        return;
      }

      // Open File (Ctrl+O)
      if ((e.ctrlKey || e.metaKey) && lowerKey === 'o') {
        e.preventDefault();
        onOpenFile();
        return;
      }

      // Official GP8 Function Keys (F1, F2, F4, F5, F6, F8)
      if (e.key === 'F1') {
        e.preventDefault();
        ui.setHelpModalOpen(!ui.helpModalOpen);
        return;
      }
      if (ui.activeView === 'studio') {
        if (e.key === 'F2') {
          e.preventDefault();
          ui.toggleLeftPalette();
          return;
        }
        if (e.key === 'F4') {
          e.preventDefault();
          const invalidIdx = useEditorStore.getState().findNextInvalidBarIndex();
          if (invalidIdx !== null) {
            useEditorStore.getState().setEditMode(true);
            alphaTabBridge.jumpToBar(invalidIdx);
          }
          return;
        }
        if (e.key === 'F5') {
          e.preventDefault();
          ui.setRightInspectorTab('song');
          return;
        }
        if (e.key === 'F6') {
          e.preventDefault();
          ui.setRightInspectorTab('track');
          return;
        }
        if (e.key === 'F8') {
          e.preventDefault();
          ui.toggleBottomPanel();
          return;
        }
      }

      // Escape closes open overlays first
      if (e.key === 'Escape') {
        if (ui.commandPaletteOpen) {
          e.preventDefault();
          ui.setCommandPaletteOpen(false);
          return;
        }
        if (ui.goToBarModalOpen) {
          e.preventDefault();
          ui.setGoToBarModalOpen(false);
          return;
        }
        if (ui.helpModalOpen) {
          e.preventDefault();
          ui.setHelpModalOpen(false);
          return;
        }
        if (ui.addTrackModalOpen) {
          e.preventDefault();
          ui.setAddTrackModalOpen(false);
          return;
        }
        if (ui.chordModalOpen) {
          e.preventDefault();
          ui.setChordModalOpen(false);
          return;
        }
        if (useAudioEffectsStore.getState().isPedalboardOpen) {
          e.preventDefault();
          useAudioEffectsStore.getState().setPedalboardOpen(false);
          return;
        }
        if (ui.isDesignMode) {
          e.preventDefault();
          ui.setDesignMode(false);
          return;
        }
      }

      if (ui.activeView !== 'studio') return;
      if (ui.chordModalOpen) return;

      const target = e.target as Element | null;
      if (isTextEntryElement(target) || isTextEntryElement(document.activeElement)) {
        return;
      }

      const consume = () => {
        blurIfNonTextControl(target);
        blurIfNonTextControl(document.activeElement);
        e.preventDefault();
        e.stopPropagation();
      };

      const editor = useEditorStore.getState();
      const player = usePlayerStore.getState();

      // Ctrl / Cmd shortcuts inside Studio
      if (e.ctrlKey || e.metaKey) {
        // VSCode panel toggles: Ctrl+B (left sidebar), Ctrl+J (bottom panel)
        if (lowerKey === 'b') {
          e.preventDefault();
          ui.toggleLeftPalette();
          return;
        }
        if (lowerKey === 'j') {
          e.preventDefault();
          ui.toggleBottomPanel();
          return;
        }
        // GP8 Go To Bar (Ctrl+G)
        if (lowerKey === 'g') {
          e.preventDefault();
          ui.setGoToBarModalOpen(true);
          return;
        }
        // Undo / Redo
        if (lowerKey === 'z') {
          e.preventDefault();
          if (e.shiftKey) editor.redo();
          else editor.undo();
          return;
        }
        if (lowerKey === 'y') {
          e.preventDefault();
          editor.redo();
          return;
        }
        // Clipboard Copy / Cut / Paste
        if (lowerKey === 'c' && editor.isEditMode) {
          e.preventDefault();
          editor.copySelection();
          return;
        }
        if (lowerKey === 'x' && editor.isEditMode) {
          e.preventDefault();
          editor.cutSelection();
          return;
        }
        if (lowerKey === 'v' && editor.isEditMode) {
          e.preventDefault();
          editor.pasteAtCursor();
          return;
        }
        // Select All in bar / track
        if (lowerKey === 'a' && editor.isEditMode) {
          e.preventDefault();
          editor.selectAllInBarOrTrack();
          return;
        }
        // Delete Bar (Ctrl+Delete) / Insert Bar (Ctrl+Insert / Ctrl+Shift+Insert)
        if (e.key === 'Delete') {
          e.preventDefault();
          editor.setEditMode(true);
          editor.deleteCurrentBar();
          return;
        }
        if (e.key === 'Insert') {
          e.preventDefault();
          editor.setEditMode(true);
          if (e.shiftKey) editor.insertBarBeforeCursor();
          else editor.addBarAfterCursor();
          return;
        }
        // Zoom (Ctrl + / -)
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          alphaTabBridge.setZoom(useScoreStore.getState().zoom + 0.1);
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          alphaTabBridge.setZoom(useScoreStore.getState().zoom - 0.1);
          return;
        }
        return;
      }

      // Alt + Arrows (GP8 string shift + step-by-step navigation)
      if (e.altKey) {
        if (editor.isEditMode) {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            editor.shiftNoteString('down');
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            editor.shiftNoteString('up');
            return;
          }
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            editor.moveCursor('left');
            return;
          }
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            editor.moveCursor('right');
            return;
          }
        }
        return;
      }

      // Global playback controls (work in both Play and Edit modes — never hijacked by focused buttons/selects)
      if (e.code === 'Space') {
        consume();
        alphaTabBridge.playPause();
        return;
      }

      // GP8 official feature: + / - while playing adjusts playback speed in ±5% steps!
      if (player.isPlaying) {
        if (e.key === '+' || e.key === '=') {
          consume();
          alphaTabBridge.setSpeed(player.playbackSpeed + 0.05);
          return;
        }
        if (e.key === '-') {
          consume();
          alphaTabBridge.setSpeed(player.playbackSpeed - 0.05);
          return;
        }
      }

      if (e.key === 'Escape') {
        consume();
        if (editor.isEditMode && editor.selection) {
          editor.clearSelection();
          return;
        }
        alphaTabBridge.stop();
        return;
      }

      // Toggle Edit Mode with E
      if (lowerKey === 'e') {
        consume();
        editor.toggleEditMode();
        return;
      }

      // ──────────────────────────────────────────────────────────────────
      // EDIT MODE SHORTCUTS (Official Guitar Pro 8 mapping)
      // ──────────────────────────────────────────────────────────────────
      if (editor.isEditMode) {
        switch (e.key) {
          case 'ArrowUp':
            consume();
            editor.moveCursor('up');
            return;
          case 'ArrowDown':
            consume();
            editor.moveCursor('down');
            return;
          case 'ArrowLeft':
            consume();
            if (e.shiftKey) editor.extendSelection('left');
            else editor.moveCursor('left');
            return;
          case 'ArrowRight':
            consume();
            if (e.shiftKey) editor.extendSelection('right');
            else editor.moveCursor('right');
            return;
          case 'Delete':
          case 'Backspace':
            consume();
            editor.deleteAtCursor();
            return;
          case 'Insert':
            consume();
            editor.insertBeatAfterCursor();
            return;
          case 'Enter':
            consume();
            if (e.shiftKey) editor.addBarAfterCursor();
            else editor.insertBeatAfterCursor();
            return;
          case '+':
          case '=':
            consume();
            editor.stepDuration('shorter');
            return;
          case '-':
            consume();
            editor.stepDuration('longer');
            return;
          case '.':
            consume();
            if (e.shiftKey) editor.toggleDoubleDottedAtCursor();
            else editor.toggleDottedAtCursor();
            return;
          case '>':
            consume();
            editor.toggleDoubleDottedAtCursor();
            return;
        }

        if (/^[0-9]$/.test(e.key)) {
          consume();
          editor.inputFretDigit(Number.parseInt(e.key, 10));
          return;
        }

        switch (lowerKey) {
          case 'c':
            consume();
            editor.repeatPreviousBeat();
            return;
          case 'l':
            consume();
            editor.toggleTechniqueAtCursor('tied');
            return;
          case 'r':
            consume();
            editor.toggleRestAtCursor();
            return;
          case 'h':
            consume();
            editor.toggleTechniqueAtCursor('hammerPull');
            return;
          case 'b':
            consume();
            editor.toggleTechniqueAtCursor('bend');
            return;
          case 's':
            consume();
            editor.toggleTechniqueAtCursor('slide');
            return;
          case 'p':
          case '[':
            consume();
            editor.toggleTechniqueAtCursor('palmMute');
            return;
          case 'i':
            consume();
            editor.toggleTechniqueAtCursor('letRing');
            return;
          case 'v':
            consume();
            if (e.shiftKey) editor.toggleTechniqueAtCursor('wideVibrato');
            else editor.toggleTechniqueAtCursor('vibrato');
            return;
          case 'y':
          case 'n':
            consume();
            if (e.shiftKey) editor.toggleTechniqueAtCursor('artificialHarmonic');
            else editor.toggleTechniqueAtCursor('naturalHarmonic');
            return;
          case 'x':
            consume();
            editor.toggleTechniqueAtCursor('deadNote');
            return;
          case 'o':
          case 'g':
            consume();
            editor.toggleTechniqueAtCursor('ghostNote');
            return;
          case 'w':
            if (e.shiftKey) {
              consume();
              editor.cycleBeatWhammy();
            }
            return;
          case 'a':
            if (!e.shiftKey) {
              consume();
              ui.setChordModalOpen(true);
            } else {
              consume();
              editor.toggleTechniqueAtCursor('artificialHarmonic');
            }
            return;
          case 't':
            if (e.shiftKey) {
              consume();
              editor.toggleBeatTremoloPicking();
            }
            return;
        }

        return;
      }

      // ──────────────────────────────────────────────────────────────────
      // PLAYER MODE SHORTCUTS
      // ──────────────────────────────────────────────────────────────────
      switch (lowerKey) {
        case 'l':
          consume();
          alphaTabBridge.toggleLoop();
          break;
        case 'm':
          consume();
          alphaTabBridge.toggleMetronome();
          break;
        case 'c':
          consume();
          alphaTabBridge.toggleCountIn();
          break;
        case '[':
          consume();
          alphaTabBridge.setSpeed(player.playbackSpeed - 0.05);
          break;
        case ']':
          consume();
          alphaTabBridge.setSpeed(player.playbackSpeed + 0.05);
          break;
        case '0':
          consume();
          alphaTabBridge.setSpeed(1.0);
          break;
        case '+':
        case '=':
          consume();
          alphaTabBridge.setZoom(useScoreStore.getState().zoom + 0.1);
          break;
        case '-':
          consume();
          alphaTabBridge.setZoom(useScoreStore.getState().zoom - 0.1);
          break;
      }
    };

    // Guard Space keyup so focused buttons/selects never fire a synthetic click on key release
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (useUIStore.getState().activeView !== 'studio') return;
      if (
        isTextEntryElement(e.target as Element | null) ||
        isTextEntryElement(document.activeElement)
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
    };

    // Automatically release focus from <select>, sliders, checkboxes and mouse-clicked <button>s
    // so subsequent Space / E / musical keys always control the score
    const onControlChange = (e: Event) => {
      const el = e.target as Element | null;
      if (!(el instanceof HTMLElement)) return;
      if (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !isTextEntryElement(el))) {
        el.blur();
      }
    };

    const onMouseClick = (e: MouseEvent) => {
      if (e.detail === 0) return; // ignore keyboard-triggered clicks
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (btn instanceof HTMLButtonElement) {
        queueMicrotask(() => btn.blur());
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('keyup', onKeyUp, { capture: true });
    document.addEventListener('change', onControlChange, { capture: true });
    document.addEventListener('click', onMouseClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('keyup', onKeyUp, { capture: true });
      document.removeEventListener('change', onControlChange, { capture: true });
      document.removeEventListener('click', onMouseClick);
    };
  }, [onOpenFile]);

  return null;
}
