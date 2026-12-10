/**
 * Dual-platform file system adapter:
 * - In Tauri desktop (Ubuntu .deb / .AppImage): uses native @tauri-apps/plugin-dialog & plugin-fs
 * - In Browser / PWA: uses File System Access API (when supported) or standard file input/blob download
 */

export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
  );
}

export interface OpenedBinaryFile {
  name: string;
  buffer: ArrayBuffer;
  path?: string;
}

export async function openScoreFileNative(): Promise<OpenedBinaryFile | null> {
  if (!isTauriRuntime()) return null;
  try {
    const [{ open }, { readFile }] = await Promise.all([
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
    ]);
    const selected = await open({
      multiple: false,
      title: 'Abrir partitura en AlphaGuitar',
      filters: [
        {
          name: 'Partituras y Tablaturas',
          extensions: ['gp', 'gp3', 'gp4', 'gp5', 'gpx', 'xml', 'mxl', 'musicxml', 'tex', 'alphatex'],
        },
        {
          name: 'SoundFonts',
          extensions: ['sf2', 'sf3'],
        },
      ],
    });
    if (!selected || typeof selected !== 'string') return null;

    const bytes = await readFile(selected);
    const name = selected.split(/[\\/]/).pop() || 'score.gp';
    return {
      name,
      path: selected,
      buffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    };
  } catch (err) {
    console.warn('[fileAdapter] Tauri native open failed:', err);
    return null;
  }
}

export async function saveBinaryFile(
  bytes: Uint8Array,
  suggestedName: string,
  mimeType: string,
  extension: string
): Promise<boolean> {
  if (isTauriRuntime()) {
    try {
      const [{ save }, { writeFile }] = await Promise.all([
        import('@tauri-apps/plugin-dialog'),
        import('@tauri-apps/plugin-fs'),
      ]);
      const targetPath = await save({
        defaultPath: suggestedName,
        filters: [{ name: extension.toUpperCase(), extensions: [extension] }],
      });
      if (!targetPath) return false;
      await writeFile(targetPath, bytes);
      return true;
    } catch (err) {
      console.warn('[fileAdapter] Tauri save failed, falling back to download:', err);
    }
  }

  // Browser / PWA download fallback
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

