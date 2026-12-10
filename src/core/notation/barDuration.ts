import type { EditableBar, EditableMasterBar } from './scoreModel';

export type BarFillStatus = 'empty' | 'complete' | 'incomplete' | 'overflow';

export interface BarFillInfo {
  filled: number;
  capacity: number;
  denominator: number;
  status: BarFillStatus;
  /** Formatted fill readout, e.g. "2/4", "0.5/4", "4/4", "0/4" */
  displayText: string;
}

const EPSILON = 1e-3;

export function formatBeatNumber(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Computes how full a bar is relative to its time signature (e.g. 2/4, 0.5/4, 4/4).
 * Supports dots (×1.5), double dots (×1.75), triplets (×2/3), and grace notes (×0).
 * Untouched blank placeholder beats (`isBlank: true`) count as 0, so a completely
 * blank bar has status `'empty'` (not flagged red).
 */
export function getBarFillInfo(
  bar: EditableBar | undefined,
  masterBar: EditableMasterBar | undefined
): BarFillInfo {
  const capacity = masterBar?.timeSigNumerator || 4;
  const denominator = masterBar?.timeSigDenominator || 4;

  if (!bar || bar.beats.length === 0) {
    return {
      filled: 0,
      capacity,
      denominator,
      status: 'empty',
      displayText: `0/${capacity}`,
    };
  }

  let hasAnyContent = false;
  let filled = 0;

  for (const beat of bar.beats) {
    const isBlankBeat = Boolean(beat.isBlank) && beat.notes.length === 0;
    if (isBlankBeat) continue;

    hasAnyContent = true;
    if (beat.graceNote) continue; // Grace notes consume 0 metrical time

    const baseUnits = denominator / beat.duration;
    const dotMultiplier = beat.doubleDotted ? 1.75 : beat.dotted ? 1.5 : 1;
    const tupletMultiplier = beat.triplet ? 2 / 3 : 1;
    filled += baseUnits * dotMultiplier * tupletMultiplier;
  }

  const normalizedFilled = Math.round(filled * 1000) / 1000;
  let status: BarFillStatus;

  if (!hasAnyContent) {
    status = 'empty';
  } else if (Math.abs(normalizedFilled - capacity) < EPSILON) {
    status = 'complete';
  } else if (normalizedFilled < capacity) {
    status = 'incomplete';
  } else {
    status = 'overflow';
  }

  return {
    filled: normalizedFilled,
    capacity,
    denominator,
    status,
    displayText: `${formatBeatNumber(normalizedFilled)}/${capacity}`,
  };
}
