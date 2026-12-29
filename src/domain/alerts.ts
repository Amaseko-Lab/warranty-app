import { addDays, at, daysBetween, showDay, showLongDay, type Day } from './dates';
import { endsOn, type Item } from './item';

export interface Settings {
  alerts: boolean;
  /** Days before the end to alert on. */
  leads: number[];
  /** 'HH:MM' on the phone's clock. */
  time: string;
  /** Glass without blur or bending, for a phone where the full effect scrolls slowly. */
  lightGlass: boolean;
  /** When the last backup file was saved. */
  backedUpAt: number | null;
}

export const LEADS = [90, 60, 30, 14, 7, 1];
export const DEFAULT_SETTINGS: Settings = { alerts: true, leads: [30, 7, 1], time: '10:00', lightGlass: false, backedUpAt: null };

/** One phone alert. The native side keeps the list and shows each on time, with the app closed. */
export interface Alert {
  id: string;
  itemId: string;
  at: number;
  /** After this the alert is no longer true, so a phone that was off skips it. */
  until: number;
  title: string;
  body: string;
}

export const leadText = (days: number) => (days === 1 ? '1 day before' : `${days} days before`);

/** The days this item will be alerted on, from today on. */
export function alertDays(item: Pick<Item, 'boughtOn' | 'term'>, settings: Settings, now: number): Day[] {
  const end = endsOn(item);
  if (!end || !settings.alerts) return [];
  return [...new Set(settings.leads)]
    .sort((a, b) => b - a)
    .map((lead) => addDays(end, -lead))
    .filter((day) => at(day, settings.time) > now);
}

/** Every alert still to come. Dates in the text are absolute, so a late alert is still right. */
export function planAlerts(items: Item[], settings: Settings, now: number): Alert[] {
  return items
    .flatMap((item) => {
      const end = endsOn(item);
      if (!end) return [];
      return alertDays(item, settings, now).map((day) => ({
        id: `${item.id}:${daysBetween(day, end)}`,
        itemId: item.id,
        at: at(day, settings.time),
        until: at(addDays(end, 1), '00:00'),
        title: `${item.name}: warranty ends ${showDay(end)}`,
        body:
          daysBetween(day, end) <= 1
            ? `Covered until ${showLongDay(end)}. Claim now if anything is wrong.`
            : `Check it for faults while repairs are still covered.`,
      }));
    })
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}
