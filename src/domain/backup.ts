import { DEFAULT_SETTINGS, LEADS, type Settings } from './alerts';
import { isDay } from './dates';
import { KINDS, problem, type Item, type Kind, type Photo, type Term } from './item';

export interface Data {
  items: Item[];
  photos: Photo[];
}

export function writeBackup(data: Data, settings: Settings, savedAt: number): string {
  return JSON.stringify({ app: 'covered', format: 1, savedAt, settings, ...data });
}

export class BackupError extends Error {}

const text = (v: unknown, max = 5000) => (typeof v === 'string' ? v.slice(0, max) : '');
const id = (v: unknown) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v);

function term(v: any): Term | null {
  if (v?.type === 'lifetime') return { type: 'lifetime' };
  if (v?.type === 'until' && isDay(v.day)) return { type: 'until', day: v.day };
  if (v?.type === 'months' && Number.isInteger(v.months)) return { type: 'months', months: v.months };
  return null;
}

/** Reads a backup file and checks every record. It never half-reads: one bad record refuses the file. */
export function readBackup(raw: string): Data & { settings: Settings } {
  let file: any;
  try {
    file = JSON.parse(raw);
  } catch {
    throw new BackupError('That file isn’t a Covered backup.');
  }
  if (file?.app !== 'covered' || !Array.isArray(file.items) || !Array.isArray(file.photos)) throw new BackupError('That file isn’t a Covered backup.');
  if (file.format !== 1) throw new BackupError('This backup is from a newer version. Update Covered, then try again.');

  const photos: Photo[] = file.photos.map((p: any) => {
    if (!id(p?.id) || typeof p.data !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(p.data)) throw new BackupError('A photo in this backup is damaged, so nothing was changed.');
    return { id: p.id, data: p.data };
  });
  const known = new Set(photos.map((p) => p.id));
  const items: Item[] = file.items.map((i: any) => {
    const t = term(i?.term);
    if (!id(i?.id) || !t || problem({ name: text(i.name), boughtOn: i.boughtOn, term: t })) throw new BackupError('An item in this backup is damaged, so nothing was changed.');
    return {
      id: i.id,
      name: text(i.name, 200),
      kind: KINDS.includes(i.kind) ? (i.kind as Kind) : 'other',
      boughtOn: i.boughtOn,
      term: t,
      shop: text(i.shop, 200),
      price: text(i.price, 40),
      serial: text(i.serial, 100),
      claim: text(i.claim),
      notes: text(i.notes),
      photos: Array.isArray(i.photos) ? i.photos.filter((p: unknown) => known.has(p as string)) : [],
      createdAt: Number(i.createdAt) || 0,
      updatedAt: Number(i.updatedAt) || 0,
    };
  });
  return { items, photos, settings: cleanSettings(file.settings) };
}

export function cleanSettings(v: any): Settings {
  const leads = Array.isArray(v?.leads) ? LEADS.filter((d) => v.leads.includes(d)) : DEFAULT_SETTINGS.leads;
  return {
    alerts: typeof v?.alerts === 'boolean' ? v.alerts : DEFAULT_SETTINGS.alerts,
    leads,
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(v?.time) ? v.time : DEFAULT_SETTINGS.time,
    lightGlass: v?.lightGlass === true,
    backedUpAt: Number.isFinite(v?.backedUpAt) && v.backedUpAt > 0 ? v.backedUpAt : null,
  };
}

/** Restoring only adds: an item on the phone stays, and where both have it the newer edit wins. */
export function itemsToRestore(mine: Item[], theirs: Item[]): Item[] {
  const have = new Map(mine.map((i) => [i.id, i.updatedAt]));
  return theirs.filter((i) => !have.has(i.id) || have.get(i.id)! < i.updatedAt);
}
