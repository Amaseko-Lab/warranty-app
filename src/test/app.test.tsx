import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../App';
import { writeBackup } from '../domain/backup';
import { DEFAULT_SETTINGS, type Alert } from '../domain/alerts';
import { addDays, addMonths, today } from '../domain/dates';
import type { Phone } from '../native/phone';
import { phoneStorage } from '../store/storage';
import { make } from './make';

let alerts: Alert[];
let tap: (id: string) => void;
let saved: { name: string; text: string } | null;
let phone: Phone;
const user = userEvent.setup();

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  // Newer Chrome answers a promise, which must never reach React as an effect's clean-up.
  window.scrollTo = vi.fn(async () => {}) as never;
  alerts = [];
  saved = null;
  phone = {
    setAlerts: async (a) => void (alerts = a),
    canAlert: async () => true,
    askToAlert: vi.fn(async () => true),
    testAlert: vi.fn(async () => {}),
    openBatterySettings: vi.fn(async () => {}),
    onAlertTap: (open) => ((tap = open), () => {}),
    saveFile: async (name, text) => ((saved = { name, text }), true),
  };
});
afterEach(cleanup);

const start = () => render(<App storage={phoneStorage()} phone={phone} />);
const press = async (name: string | RegExp) => user.click(await screen.findByRole('button', { name }));
async function add(name: string) {
  await press('Add warranty');
  await user.type(screen.getByLabelText('What is it?'), name);
  await press('Save');
  await screen.findByRole('heading', { name });
}

it('adds a warranty with a name and one tap, sets its alerts and keeps it', async () => {
  const view = start();
  await add('Headphones');
  expect(screen.getByText('1 year')).toBeTruthy();
  await waitFor(() => expect(alerts.map((a) => a.id.split(':')[1])).toEqual(['30', '7', '1']));
  view.unmount();
  start();
  expect((await screen.findAllByText('Headphones')).length).toBeGreaterThan(0);
});

it('says what is missing and goes there', async () => {
  start();
  await press('Add warranty');
  await press('Save');
  expect(await screen.findByText(/Give it a name/)).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByLabelText('What is it?'));
  await user.type(screen.getByLabelText('What is it?'), 'Fan');
  await press('End date');
  await press('Save');
  expect(await screen.findByText(/Pick the last day/)).toBeTruthy();
});

it('takes any length', async () => {
  start();
  await press('Add warranty');
  await user.type(screen.getByLabelText('What is it?'), 'Mattress');
  await press('Other');
  await user.clear(screen.getByLabelText('How many'));
  await user.type(screen.getByLabelText('How many'), '10');
  await press('years');
  await press('Save');
  expect(await screen.findByText('10 years')).toBeTruthy();
});

it('edits, asks before losing changes, and deletes only after a yes', async () => {
  start();
  await add('Kettle');
  await press('Edit');
  await user.type(await screen.findByLabelText('What is it?'), ' 2');
  await press('Cancel');
  await press('Keep editing');
  await press('Save');
  await screen.findByRole('heading', { name: 'Kettle 2' });
  await press('Delete');
  await press('Keep it');
  expect(screen.getByRole('heading', { name: 'Kettle 2' })).toBeTruthy();
  await press('Delete');
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('Add your first warranty')).toBeTruthy();
  await waitFor(() => expect(alerts).toEqual([]));
});

it('answers Android’s Back button', async () => {
  start();
  await screen.findByText('Add your first warranty');
  expect(window.__coveredBack!()).toBe(false);
  await press('Add warranty');
  await user.type(screen.getByLabelText('What is it?'), 'Fan');
  expect(window.__coveredBack!()).toBe(true);
  expect(await screen.findByRole('alertdialog')).toBeTruthy();
});

it('opens the warranty whose alert was tapped, and ignores one that is gone', async () => {
  const store = phoneStorage();
  await store.save([make({ id: 'x', name: 'Drone', boughtOn: today() })], []);
  start();
  await screen.findAllByText('Drone');
  tap('x');
  expect(await screen.findByRole('heading', { name: 'Drone' })).toBeTruthy();
  tap('gone');
  expect(await screen.findByRole('heading', { name: 'Warranties' })).toBeTruthy();
});

it('groups by state and finds by serial', async () => {
  const ending = (days: number) => addMonths(addDays(today(), days), -12);
  await phoneStorage().save([make({ id: '1', name: 'Soon', boughtOn: ending(5) }), make({ id: '2', name: 'Later', boughtOn: ending(200), serial: 'ZX81' }), make({ id: '3', name: 'Gone', boughtOn: ending(-40) })], []);
  start();
  await screen.findByRole('heading', { name: 'Ending soon' });
  expect(screen.queryByText('Gone')).toBeNull();
  await press(/Ended/);
  expect(screen.getByText('Gone')).toBeTruthy();
  await press('Search');
  await user.type(screen.getByLabelText('Search warranties'), 'zx81');
  expect(screen.getByText('Later')).toBeTruthy();
  expect(screen.queryByText('Soon')).toBeNull();
});

it('changes when alerts come', async () => {
  await phoneStorage().save([make({ boughtOn: today() })], []);
  start();
  await press('Settings');
  await press('7 days before');
  await press('90 days before');
  await waitFor(() => expect(alerts.map((a) => a.id)).toEqual(['a:90', 'a:30', 'a:1']));
  await user.click(screen.getByRole('switch', { name: 'Alerts' }));
  await waitFor(() => expect(alerts).toEqual([]));
});

it('switches to lighter glass and remembers it', async () => {
  const view = start();
  await press('Settings');
  await user.click(screen.getByRole('switch', { name: 'Lighter glass' }));
  await waitFor(() => expect(document.documentElement.dataset.glass).toBe('light'));
  view.unmount();
  document.documentElement.dataset.glass = '';
  start();
  await waitFor(() => expect(document.documentElement.dataset.glass).toBe('light'));
});

it('backs up and restores on an empty phone, photos included', async () => {
  const photo = { id: 'p1', data: 'data:image/jpeg;base64,AAAA' };
  await phoneStorage().save([make({ photos: ['p1'] })], [photo]);
  const view = start();
  await press('Settings');
  await press('Save a backup');
  await screen.findByText('Backup saved.');
  expect(saved!.name).toMatch(/^covered-backup-\d{4}-\d\d-\d\d\.json$/);
  view.unmount();
  globalThis.indexedDB = new IDBFactory();
  start();
  await press('Settings');
  await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, new File([saved!.text], 'b.json', { type: 'application/json' }));
  await screen.findByText('Restored 1 warranty.');
  expect((await phoneStorage().all()).photos).toEqual([photo]);
});

it('changes nothing when a backup is damaged', async () => {
  await phoneStorage().save([make()], []);
  start();
  await press('Settings');
  const bad = writeBackup({ items: [make({ id: 'z', boughtOn: 'nope' })], photos: [] }, DEFAULT_SETTINGS, 1);
  await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, new File([bad], 'b.json', { type: 'application/json' }));
  await screen.findByText(/nothing was changed/);
  expect((await phoneStorage().all()).items).toHaveLength(1);
});

it('drops photos no warranty uses', async () => {
  const store = phoneStorage();
  const photo = { id: 'p1', data: 'data:image/jpeg;base64,AAAA' };
  await store.save([make({ photos: ['p1'] })], [photo]);
  await store.save([make({ photos: [] })], []);
  expect((await store.all()).photos).toEqual([]);
});

it('offers to unblock alerts when Android blocks them', async () => {
  phone.canAlert = async () => false;
  await phoneStorage().save([make({ boughtOn: today() })], []);
  start();
  await press(/Alerts are blocked/);
  expect(phone.askToAlert).toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByText(/Alerts are blocked/)).toBeNull());
});
