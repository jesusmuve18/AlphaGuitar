import { describe, expect, it } from 'vitest';
import {
  normalizeSoundFontForAlphaSynth,
  remapSoundFontPreset,
} from '../core/audio/soundFontLoader';

function buildSyntheticSf2(sampleTypes: number[], bank = 0, preset = 0): Uint8Array {
  // phdr: 1 preset + 1 EOP sentinel (38 bytes each)
  const phdrSize = 2 * 38;
  // shdr: sampleTypes.length records + 1 EOS sentinel (46 bytes each)
  const shdrSize = (sampleTypes.length + 1) * 46;
  const pdtaListSize = 4 + 8 + phdrSize + 8 + shdrSize;
  const totalSize = 12 + 8 + pdtaListSize;
  const buf = new Uint8Array(totalSize);
  const view = new DataView(buf.buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      buf[offset + i] = text.charCodeAt(i);
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, totalSize - 8, true);
  writeAscii(8, 'sfbk');

  writeAscii(12, 'LIST');
  view.setUint32(16, pdtaListSize, true);
  writeAscii(20, 'pdta');

  // phdr chunk
  writeAscii(24, 'phdr');
  view.setUint32(28, phdrSize, true);
  const phdrStart = 32;
  writeAscii(phdrStart, 'Classical guitar');
  view.setUint16(phdrStart + 20, preset, true);
  view.setUint16(phdrStart + 22, bank, true);
  writeAscii(phdrStart + 38, 'EOP');

  // shdr chunk
  const shdrHeaderPos = phdrStart + phdrSize;
  writeAscii(shdrHeaderPos, 'shdr');
  view.setUint32(shdrHeaderPos + 4, shdrSize, true);
  const shdrStart = shdrHeaderPos + 8;

  for (let i = 0; i < sampleTypes.length; i++) {
    writeAscii(shdrStart + i * 46, `Sample_${i}`);
    view.setUint16(shdrStart + i * 46 + 44, sampleTypes[i], true);
  }
  const eosOffset = shdrStart + sampleTypes.length * 46;
  writeAscii(eosOffset, 'EOS');
  view.setUint16(eosOffset + 44, 0, true);

  return buf;
}

describe('soundFontLoader SF2 utilities', () => {
  it('converts SF2 right (2) and left (4) and SF3 Vorbis right (18) / left (20) to mono-compatible flags while preserving Vorbis/ROM bits', () => {
    const sf2 = buildSyntheticSf2([1, 2, 4, 17, 18, 20, 0x8002]);
    const { bytes, patchedSamples } = normalizeSoundFontForAlphaSynth(sf2);

    expect(patchedSamples).toBe(5);
    const view = new DataView(bytes.buffer);
    const shdrStart = 32 + 76 + 8;
    const readType = (idx: number) => view.getUint16(shdrStart + idx * 46 + 44, true);

    expect(readType(0)).toBe(1);
    expect(readType(1)).toBe(1);
    expect(readType(2)).toBe(1);
    expect(readType(3)).toBe(17);
    expect(readType(4)).toBe(17);
    expect(readType(5)).toBe(17);
    expect(readType(6)).toBe(0x8001);
    expect(readType(7)).toBe(0);
  });

  it('remaps a standalone SF2 preset header to a target GM bank and program', () => {
    const sf2 = buildSyntheticSf2([1], 0, 0);
    const ok = remapSoundFontPreset(sf2, 0, 24);
    expect(ok).toBe(true);
    const view = new DataView(sf2.buffer);
    expect(view.getUint16(32 + 20, true)).toBe(24);
    expect(view.getUint16(32 + 22, true)).toBe(0);
  });

  it('returns non-RIFF buffers untouched', () => {
    const random = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const { patchedSamples } = normalizeSoundFontForAlphaSynth(random);
    expect(patchedSamples).toBe(0);
    expect(remapSoundFontPreset(random, 0, 24)).toBe(false);
  });
});
