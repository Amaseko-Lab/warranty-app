import { describe, expect, it } from 'vitest';
import { alertDays, DEFAULT_SETTINGS, planAlerts } from '../domain/alerts';
import { BackupError, cleanSettings, itemsToRestore, readBackup, writeBackup } from '../domain/backup';
import { addMonths, at, isDay, makeDay, monthsBetween, showLongDay } from '../domain/dates';
import { endsOn, guessKind, leftText, problem, span, stateOf, used } from '../domain/item';
import { make } from './make';


describe('dates', () => {
  it('adds months without spilling into the next one', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
    expect(addMonths('2026-12-29', 24)).toBe('2028-12-29');
    expect(addMonths('2026-03-15', -12)).toBe('2025-03-15');
  });
  it('knows real dates', () => {
    expect(makeDay(2026, 2, 30)).toBeNull();
    expect(isDay('2026-2-3')).toBe(false);
    expect(isDay('')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
  });
  it('counts whole months', () => {
    expect(monthsBetween('2026-01-31', '2026-02-28')).toBe(1);
    expect(monthsBetween('2026-01-15', '2026-03-14')).toBe(1);
  });
  it('names the weekday', () => expect(showLongDay('2026-12-29')).toBe('Tue, 29 Dec 2026'));
});

describe('warranties', () => {
  it('ends the right day for each kind of term', () => {
    expect(endsOn(make())).toBe('2027-01-31');
    expect(endsOn(make({ term: { type: 'until', day: '2027-05-05' } }))).toBe('2027-05-05');
    expect(endsOn(make({ term: { type: 'lifetime' } }))).toBeNull();
  });
  it('is still covered on the last day and ended the day after', () => {
    expect(stateOf(make(), '2026-12-31')).toBe('covered');
    expect(stateOf(make(), '2027-01-01')).toBe('soon');
    expect(stateOf(make(), '2027-01-31')).toBe('soon');
    expect(leftText(make(), '2027-01-31')).toBe('Last day');
    expect(stateOf(make(), '2027-02-01')).toBe('ended');
  });
  it('says how long is left', () => {
    expect(span('2026-12-29', '2026-12-30')).toBe('1 day');
    expect(span('2026-12-29', '2027-06-10')).toBe('5 months');
    expect(span('2026-12-29', '2027-12-29')).toBe('1 year');
    expect(span('2026-12-29', '2029-03-29')).toBe('2 yr 3 mo');
  });
  it('measures use from 0 to 1', () => {
    expect(used(make(), '2025-01-01')).toBe(0);
    expect(used(make(), '2030-01-01')).toBe(1);
    expect(used(make({ term: { type: 'until', day: '2026-01-31' } }), '2026-01-31')).toBe(1);
  });
  it('explains what is wrong', () => {
    expect(problem(make({ name: '  ' }))?.field).toBe('name');
    expect(problem(make({ boughtOn: '' }))?.field).toBe('boughtOn');
    expect(problem(make({ term: { type: 'months', months: NaN } }))?.field).toBe('term');
    expect(problem(make({ term: { type: 'until', day: '2025-01-01' } }))?.field).toBe('term');
    expect(problem(make())).toBeNull();
  });
  it('guesses a type from the name', () => {
    expect(guessKind('Headphones')).toBe('audio');
    expect(guessKind('Oppo Find X9')).toBe('phone');
    expect(guessKind('Rice cooker')).toBe('kitchen');
    expect(guessKind('Apple Watch')).toBe('wear');
    expect(guessKind('Thing')).toBe('other');
  });
});

describe('alerts', () => {
  const now = at('2026-12-29', '17:00');
  it('plans each lead at the chosen time, soonest first', () => {
    const plan = planAlerts([make()], DEFAULT_SETTINGS, now);
    expect(plan.map((a) => [a.id, a.at])).toEqual([
      ['a:30', at('2027-01-01', '10:00')],
      ['a:7', at('2027-01-24', '10:00')],
      ['a:1', at('2027-01-30', '10:00')],
    ]);
    expect(plan[0].title).toBe('Kettle: warranty ends 31 Jan 2027');
    expect(plan[0].until).toBe(at('2027-02-01', '00:00'));
  });
  it('leaves out what has passed, what is off and what never ends', () => {
    expect(alertDays(make(), DEFAULT_SETTINGS, at('2027-01-24', '10:00'))).toEqual(['2027-01-30']);
    expect(planAlerts([make()], { ...DEFAULT_SETTINGS, alerts: false }, now)).toEqual([]);
    expect(planAlerts([make({ term: { type: 'lifetime' } })], DEFAULT_SETTINGS, now)).toEqual([]);
    expect(planAlerts([make()], DEFAULT_SETTINGS, at('2028-01-01', '00:00'))).toEqual([]);
  });
});

describe('backup', () => {
  const photo = { id: 'p1', data: 'data:image/jpeg;base64,AAAA' };
  const items = [make({ photos: ['p1'] }), make({ id: 'b', term: { type: 'lifetime' } })];
  it('comes back the same', () => {
    const read = readBackup(writeBackup({ items, photos: [photo] }, DEFAULT_SETTINGS, 5));
    expect(read.items).toEqual(items);
    expect(read.photos).toEqual([photo]);
    expect(read.settings).toEqual(DEFAULT_SETTINGS);
  });
  it('refuses other files and damaged records', () => {
    for (const bad of ['', '{}', 'null', '{"app":"other","items":[],"photos":[]}']) expect(() => readBackup(bad)).toThrow(BackupError);
    expect(() => readBackup(JSON.stringify({ app: 'covered', format: 2, items: [], photos: [] }))).toThrow(/newer/);
    expect(() => readBackup(writeBackup({ items: [make({ boughtOn: 'x' })], photos: [] }, DEFAULT_SETTINGS, 5))).toThrow(/damaged/);
    expect(() => readBackup(writeBackup({ items: [], photos: [{ id: 'p', data: 'https://example.com/x.jpg' }] }, DEFAULT_SETTINGS, 5))).toThrow(/damaged/);
  });
  it('never replaces a newer edit and never removes', () => {
    const mine = [make({ updatedAt: 9 }), make({ id: 'c' })];
    expect(itemsToRestore(mine, items).map((i) => i.id)).toEqual(['b']);
    expect(itemsToRestore([make({ updatedAt: 0 })], items).map((i) => i.id)).toEqual(['a', 'b']);
  });
  it('opens settings saved before lighter glass existed', () => {
    expect(cleanSettings({ alerts: true, leads: [30], time: '09:00', backedUpAt: 5 })).toEqual({ alerts: true, leads: [30], time: '09:00', lightGlass: false, backedUpAt: 5 });
  });
  it('repairs odd settings', () => {
    expect(cleanSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(cleanSettings({ leads: [7, 999], time: '25:00' })).toMatchObject({ leads: [7], time: '10:00' });
    expect(cleanSettings({ leads: [] }).leads).toEqual([]);
  });
});
