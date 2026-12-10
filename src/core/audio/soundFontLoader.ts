import type { SoundFontInfo } from '../../types/music';
import { isTauriRuntime } from '../storage/fileAdapter';

const CANDIDATE_SOUNDFONTS: SoundFontInfo[] = [
  {
    name: 'Estudio Nylon (FreePats CC0) + GeneralUser GS v2',
    url: '/soundfonts/GeneralUser-GS.sf2',
    source: 'system',
    overlays: [
      {
        url: '/soundfonts/SpanishClassicalGuitar.sf2',
        remapBank: 0,
        remapPreset: 24, // GM Acoustic Guitar (Nylon)
      },
    ],
  },
  {
    name: 'GeneralUser GS v2 (31 MB)',
    url: '/soundfonts/GeneralUser-GS.sf2',
    source: 'system',
  },
  {
    name: 'FluidR3_GM.sf2 (142 MB)',
    url: '/soundfonts/FluidR3_GM.sf2',
    source: 'system',
  },
  {
    name: 'SONiVOX GM (Ligero)',
    url: '/soundfont/sonivox.sf2',
    source: 'bundled',
  },
];

async function isSoundFontReachable(url: string): Promise<boolean> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<boolean>('check_bundled_soundfont', { path: url });
    } catch {
      // Fall through to HTTP probe if command isn't available
    }
  }

  try {
    const response = await fetch(url, { method: 'HEAD' });
    const contentType = response.headers.get('content-type') ?? '';
    if (response.ok && !contentType.includes('text/html')) {
      return true;
    }
    if (response.status === 405 || !response.ok) {
      const probe = await fetch(url, {
        method: 'GET',
        headers: { Range: 'bytes=0-15' },
      });
      const probeType = probe.headers.get('content-type') ?? '';
      return probe.ok && !probeType.includes('text/html');
    }
    return false;
  } catch {
    return false;
  }
}

function readFourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3]
  );
}

interface PdtaSubChunks {
  phdr?: { start: number; end: number };
  shdr?: { start: number; end: number };
}

function locatePdtaChunks(bytes: Uint8Array): PdtaSubChunks {
  if (bytes.byteLength < 12) return {};
  if (readFourCC(bytes, 0) !== 'RIFF' || readFourCC(bytes, 8) !== 'sfbk') {
    return {};
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const found: PdtaSubChunks = {};

  let pos = 12;
  const end = bytes.byteLength;
  while (pos + 8 <= end) {
    const chunkId = readFourCC(bytes, pos);
    const chunkSize = view.getUint32(pos + 4, true);
    const dataStart = pos + 8;
    const dataEnd = Math.min(end, dataStart + chunkSize);

    if (chunkId === 'LIST' && dataStart + 4 <= dataEnd) {
      const listType = readFourCC(bytes, dataStart);
      if (listType === 'pdta') {
        let subPos = dataStart + 4;
        while (subPos + 8 <= dataEnd) {
          const subId = readFourCC(bytes, subPos);
          const subSize = view.getUint32(subPos + 4, true);
          const subDataStart = subPos + 8;
          const subDataEnd = Math.min(dataEnd, subDataStart + subSize);
          if (subId === 'phdr') {
            found.phdr = { start: subDataStart, end: subDataEnd };
          } else if (subId === 'shdr') {
            found.shdr = { start: subDataStart, end: subDataEnd };
          }
          subPos = subDataStart + subSize + (subSize & 1);
        }
        return found;
      }
    }

    pos = dataStart + chunkSize + (chunkSize & 1);
  }

  return found;
}

/**
 * SoundFont 2.04 stores stereo pairs as two separate mono PCM/Vorbis streams in `smpl`
 * whose `shdr.sfSampleType` is `2` (rightSample) or `4` (leftSample) — or `18`/`20` for SF3 —
 * while their instrument zones (`igen`) already carry hard-left (-500) and hard-right (+500) pan.
 *
 * AlphaSynth's TinySoundFont loader only checks `(sampleType & 1) !== 0` and skips `2`/`4`
 * even though its mixer fully supports left/right zone panning. Normalizing right/left flags
 * to monoSample (`(sampleType & ~6) | 1`) in-place enables true stereo playback for all SF2/SF3
 * instruments with zero console warnings and <0.1ms cost.
 */
export function normalizeSoundFontForAlphaSynth(bytes: Uint8Array): {
  bytes: Uint8Array;
  patchedSamples: number;
} {
  const { shdr } = locatePdtaChunks(bytes);
  if (!shdr) {
    return { bytes, patchedSamples: 0 };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let patchedSamples = 0;

  // Each sfSample record is 46 bytes; the final 46-byte record is the EOS sentinel.
  const limit = shdr.end - 46;
  for (let pos = shdr.start; pos + 46 <= limit; pos += 46) {
    const sampleTypeOffset = pos + 44;
    const sampleType = view.getUint16(sampleTypeOffset, true);
    if ((sampleType & 1) === 0 && (sampleType & 6) !== 0) {
      const normalized = (sampleType & ~6) | 1;
      view.setUint16(sampleTypeOffset, normalized, true);
      patchedSamples++;
    }
  }

  return { bytes, patchedSamples };
}

/**
 * Remaps the first preset header (`phdr`) of a standalone single-instrument SF2
 * (e.g. FreePats Spanish Classical Guitar at bank 0 / preset 0) onto a target GM bank/program
 * (e.g. bank 0 / preset 24 = Acoustic Guitar Nylon) so it can be cleanly layered over a full GM bank.
 */
export function remapSoundFontPreset(
  bytes: Uint8Array,
  targetBank: number,
  targetPreset: number
): boolean {
  const { phdr } = locatePdtaChunks(bytes);
  // Need at least 2 records: 1 real preset + 1 terminal EOP record (38 bytes each)
  if (!phdr || phdr.end - phdr.start < 76) {
    return false;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setUint16(phdr.start + 20, targetPreset & 0xffff, true);
  view.setUint16(phdr.start + 22, targetBank & 0xffff, true);
  return true;
}

/**
 * Downloads a SoundFont from `url` with streaming progress and normalizes stereo `shdr` flags
 * for full AlphaSynth compatibility.
 */
export async function fetchNormalizedSoundFont(
  url: string,
  onProgress?: (percent: number) => void,
  remap?: { bank?: number; preset?: number }
): Promise<Uint8Array> {
  let rawBytes: Uint8Array | null = null;

  if (isTauriRuntime()) {
    try {
      onProgress?.(20);
      const { invoke } = await import('@tauri-apps/api/core');
      const data = await invoke<ArrayBuffer | Uint8Array | number[]>(
        'read_bundled_soundfont',
        { path: url }
      );
      rawBytes =
        data instanceof Uint8Array
          ? data
          : data instanceof ArrayBuffer
            ? new Uint8Array(data)
            : new Uint8Array(data);
      onProgress?.(92);
    } catch (err) {
      console.warn('[SoundFontLoader] Tauri IPC fallback to fetch:', err);
    }
  }

  if (!rawBytes) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`No se pudo descargar el SoundFont (${response.status}): ${url}`);
    }

    const contentLengthHeader = response.headers.get('content-length');
    const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;

    if (response.body && totalBytes > 0 && onProgress) {
      const reader = response.body.getReader();
      rawBytes = new Uint8Array(totalBytes);
      let received = 0;
      let lastPct = -1;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;

        if (received + value.byteLength <= rawBytes.byteLength) {
          rawBytes.set(value, received);
        } else {
          const grown = new Uint8Array(received + value.byteLength);
          grown.set(rawBytes.subarray(0, received), 0);
          grown.set(value, received);
          rawBytes = grown;
        }
        received += value.byteLength;

        const pct = Math.min(98, Math.round((received / totalBytes) * 98));
        if (pct !== lastPct) {
          lastPct = pct;
          onProgress(pct);
        }
      }

      if (received < rawBytes.byteLength) {
        rawBytes = rawBytes.subarray(0, received);
      }
    } else {
      onProgress?.(25);
      const buffer = await response.arrayBuffer();
      rawBytes = new Uint8Array(buffer);
      onProgress?.(95);
    }
  }

  const { bytes } = normalizeSoundFontForAlphaSynth(rawBytes);
  if (remap?.preset !== undefined) {
    remapSoundFontPreset(bytes, remap.bank ?? 0, remap.preset);
  }
  return bytes;
}

/**
 * Probes all locally available SoundFonts (including multi-layer bundles) in priority order.
 */
export async function listAvailableSoundFonts(): Promise<SoundFontInfo[]> {
  const results = await Promise.all(
    CANDIDATE_SOUNDFONTS.map(async (sf) => {
      const urls = [sf.url, ...(sf.overlays?.map((o) => o.url) ?? [])];
      const checks = await Promise.all(urls.map((u) => isSoundFontReachable(u)));
      return { sf, ok: checks.every(Boolean) };
    })
  );
  const available = results.filter((r) => r.ok).map((r) => r.sf);
  return available.length > 0
    ? available
    : [CANDIDATE_SOUNDFONTS[CANDIDATE_SOUNDFONTS.length - 1]];
}

export async function resolveDefaultSoundFont(): Promise<SoundFontInfo> {
  const available = await listAvailableSoundFonts();
  return available[0];
}
