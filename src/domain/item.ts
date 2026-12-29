import { addMonths, daysBetween, isDay, monthsBetween, type Day } from './dates';

export const KINDS = ['phone', 'computer', 'audio', 'camera', 'game', 'home', 'kitchen', 'wear', 'transport', 'other'] as const;
export type Kind = (typeof KINDS)[number];

/** How long the cover runs: a length from the purchase date, a fixed last day, or for life. */
export type Term = { type: 'months'; months: number } | { type: 'until'; day: Day } | { type: 'lifetime' };

export interface Item {
  id: string;
  name: string;
  kind: Kind;
  boughtOn: Day;
  term: Term;
  shop: string;
  price: string;
  serial: string;
  /** Who to contact and what to bring. */
  claim: string;
  notes: string;
  /** Ids of receipt photos, in order. */
  photos: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Photo {
  id: string;
  /** A JPEG as a data: URL. */
  data: string;
}

/** The last day of cover, or null for lifetime cover. */
export function endsOn(item: Pick<Item, 'boughtOn' | 'term'>): Day | null {
  if (item.term.type === 'lifetime') return null;
  return item.term.type === 'until' ? item.term.day : addMonths(item.boughtOn, item.term.months);
}

export type State = 'soon' | 'covered' | 'ended';
export const SOON_DAYS = 30;

export function stateOf(item: Item, now: Day): State {
  const end = endsOn(item);
  if (end === null) return 'covered';
  const left = daysBetween(now, end);
  return left < 0 ? 'ended' : left <= SOON_DAYS ? 'soon' : 'covered';
}

/** "12 days", "5 months", "2 yr 3 mo": coarser the further away it is. */
export function span(from: Day, to: Day): string {
  const days = daysBetween(from, to);
  if (days < 60) return days === 1 ? '1 day' : `${days} days`;
  const months = monthsBetween(from, to);
  if (months < 12) return months === 1 ? '1 month' : `${months} months`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m === 0 ? (y === 1 ? '1 year' : `${y} years`) : `${y} yr ${m} mo`;
}

export function leftText(item: Item, now: Day): string {
  const end = endsOn(item);
  if (end === null) return 'For life';
  const days = daysBetween(now, end);
  if (days < 0) return 'Ended';
  if (days === 0) return 'Last day';
  return span(now, end);
}

/** How much of the cover is used up, 0 to 1. */
export function used(item: Item, now: Day): number {
  const end = endsOn(item);
  if (end === null) return 0;
  const total = daysBetween(item.boughtOn, end);
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, daysBetween(item.boughtOn, now) / total));
}

/** Soonest to end first; lifetime cover last. */
export function byEnd(a: Item, b: Item): number {
  return (endsOn(a) ?? '9999').localeCompare(endsOn(b) ?? '9999') || a.name.localeCompare(b.name);
}

export function matches(item: Item, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = [item.name, item.shop, item.serial, item.notes].join(' ').toLowerCase();
  return words.every((w) => text.includes(w));
}

/** What stops this from being saved, in the words the form shows; null when it is fine. */
export function problem(d: Pick<Item, 'name' | 'boughtOn' | 'term'>): { field: 'name' | 'boughtOn' | 'term'; text: string } | null {
  if (!d.name.trim()) return { field: 'name', text: 'Give it a name, like "Headphones".' };
  if (!isDay(d.boughtOn)) return { field: 'boughtOn', text: 'Pick the day you bought it.' };
  if (d.term.type === 'months' && !(Number.isInteger(d.term.months) && d.term.months >= 1 && d.term.months <= 600))
    return { field: 'term', text: 'Enter a length from 1 month to 50 years.' };
  if (d.term.type === 'until' && !isDay(d.term.day)) return { field: 'term', text: 'Pick the last day of the warranty.' };
  if (d.term.type === 'until' && d.term.day < d.boughtOn) return { field: 'term', text: 'The warranty ends before you bought it. Check both dates.' };
  return null;
}

const WORDS: [Kind, RegExp][] = [
  ['audio', /head(phone|set)|ear(bud|phone|pod)|airpod|speaker|soundbar|\bmic(rophone)?\b|amplifier|turntable|wh-|wf-/i],
  ['wear', /watch|\bband\b|ring\b|glasses|shoe|jacket|bag\b/i],
  ['camera', /camera|gopro|lens\b|drone|webcam|gimbal/i],
  ['game', /playstation|\bps ?[45]\b|xbox|switch\b|steam deck|controller|console|joy-?con/i],
  ['computer', /laptop|macbook|\bpc\b|desktop|monitor|keyboard|mouse\b|ssd|hard drive|router|printer|ipad|tablet|\bgpu\b|graphics card/i],
  ['phone', /phone|galaxy|pixel|oppo|xiaomi|power ?bank|charger/i],
  ['kitchen', /fridge|refrigerator|oven|microwave|kettle|blender|cooker|air ?fryer|toaster|coffee|dishwasher|\bhob\b|\bhood\b/i],
  ['home', /air ?con|\bfan\b|vacuum|washer|washing|dryer|\btv\b|television|lamp|mattress|sofa|chair|desk\b|purifier|heater|lock\b|iron\b/i],
  ['transport', /\bcar\b|bike|bicycle|scooter|helmet|tyre|\bpmd\b/i],
];

/** A type for the icon, from the name, so the form needn't ask. */
export const guessKind = (name: string): Kind => WORDS.find(([, words]) => words.test(name))?.[0] ?? 'other';
