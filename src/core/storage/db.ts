import Dexie, { type EntityTable } from 'dexie';

export interface RecentScoreRecord {
  id?: number;
  fileName: string;
  title: string;
  artist: string;
  data: ArrayBuffer;
  pinned?: boolean;
  updatedAt: number;
}

export interface CustomChordRecord {
  id?: number;
  /** Canonical American name (e.g. "Am9", "Cadd9/G") */
  name: string;
  /** Fret numbers high-to-low matching alphaTab (`strings[0] = string 1`, `-1 = x`, `0 = o`) */
  strings: number[];
  firstFret: number;
  barreFrets: number[];
  createdAt: number;
}

class AlphaGuitarDatabase extends Dexie {
  recentScores!: EntityTable<RecentScoreRecord, 'id'>;
  customChords!: EntityTable<CustomChordRecord, 'id'>;

  constructor() {
    super('AlphaGuitarDB');
    this.version(1).stores({
      recentScores: '++id, fileName, updatedAt',
    });
    this.version(2).stores({
      recentScores: '++id, fileName, pinned, updatedAt',
    });
    this.version(3).stores({
      recentScores: '++id, fileName, pinned, updatedAt',
      customChords: '++id, name, createdAt',
    });
  }
}

export const db = new AlphaGuitarDatabase();

const MAX_RECENT_SCORES = 20;

export async function saveRecentScore(
  record: Omit<RecentScoreRecord, 'id' | 'updatedAt'>
) {
  try {
    const existing = await db.recentScores
      .where('fileName')
      .equals(record.fileName)
      .first();

    if (existing?.id !== undefined) {
      await db.recentScores.update(existing.id, {
        ...record,
        pinned: existing.pinned ?? false,
        updatedAt: Date.now(),
      });
    } else {
      await db.recentScores.add({
        ...record,
        pinned: false,
        updatedAt: Date.now(),
      });
    }

    const all = await db.recentScores.orderBy('updatedAt').reverse().toArray();
    const unpinned = all.filter((r) => !r.pinned);
    if (unpinned.length > MAX_RECENT_SCORES) {
      const staleIds = unpinned
        .slice(MAX_RECENT_SCORES)
        .map((r) => r.id)
        .filter((id): id is number => id !== undefined);
      await db.recentScores.bulkDelete(staleIds);
    }
  } catch (err) {
    console.warn('[AlphaGuitarDB] Could not persist recent score:', err);
  }
}

export async function getRecentScores(): Promise<RecentScoreRecord[]> {
  try {
    const all = await db.recentScores.orderBy('updatedAt').reverse().toArray();
    // Pinned items first (just like Guitar Pro 8's home list!)
    return [
      ...all.filter((r) => r.pinned),
      ...all.filter((r) => !r.pinned),
    ].slice(0, MAX_RECENT_SCORES);
  } catch {
    return [];
  }
}

export async function togglePinRecentScore(id: number): Promise<void> {
  const item = await db.recentScores.get(id);
  if (!item) return;
  await db.recentScores.update(id, { pinned: !item.pinned });
}

export async function clearRecentScores(): Promise<void> {
  const all = await db.recentScores.toArray();
  const unpinnedIds = all
    .filter((r) => !r.pinned)
    .map((r) => r.id)
    .filter((id): id is number => id !== undefined);
  await db.recentScores.bulkDelete(unpinnedIds);
}

export async function getCustomChords(): Promise<CustomChordRecord[]> {
  try {
    return await db.customChords.orderBy('createdAt').reverse().toArray();
  } catch {
    return [];
  }
}

export async function saveCustomChord(
  chord: Omit<CustomChordRecord, 'id' | 'createdAt'>
): Promise<number | undefined> {
  try {
    const existing = await db.customChords
      .where('name')
      .equalsIgnoreCase(chord.name)
      .first();
    if (existing?.id !== undefined) {
      await db.customChords.update(existing.id, {
        ...chord,
        createdAt: Date.now(),
      });
      return existing.id;
    }
    return await db.customChords.add({
      ...chord,
      createdAt: Date.now(),
    });
  } catch (err) {
    console.warn('[AlphaGuitarDB] Could not save custom chord:', err);
    return undefined;
  }
}

export async function deleteCustomChord(id: number): Promise<void> {
  try {
    await db.customChords.delete(id);
  } catch (err) {
    console.warn('[AlphaGuitarDB] Could not delete custom chord:', err);
  }
}
