import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, planAlerts, type Settings } from './domain/alerts';
import { BackupError, itemsToRestore, readBackup, writeBackup } from './domain/backup';
import { today, type Day } from './domain/dates';
import { stateOf, type Item, type Photo } from './domain/item';
import type { Phone } from './native/phone';
import type { Storage } from './store/storage';
import { Ask } from './ui/bits';
import { Detail } from './ui/Detail';
import { Form } from './ui/Form';
import { Home } from './ui/Home';
import { SettingsScreen } from './ui/SettingsScreen';

type Screen = { at: 'home' } | { at: 'item'; id: string } | { at: 'form'; id: string | null } | { at: 'settings' } | { at: 'photo'; photo: Photo };

declare global {
  interface Window {
    /** Android's Back button asks the page first; true means the page used it (see MainActivity.java). */
    __coveredBack?: () => boolean;
  }
}

export function App({ storage, phone }: { storage: Storage; phone: Phone }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [stack, setStack] = useState<Screen[]>([{ at: 'home' }]);
  const [now, setNow] = useState<Day>(today());
  const [canAlert, setCanAlert] = useState(true);
  const [ask, setAsk] = useState<'discard' | { remove: Item } | null>(null);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const dirty = useRef(false);
  const screen = stack.at(-1)!;
  const itemId = screen.at === 'item' || screen.at === 'form' ? screen.id : null;
  const item = items?.find((i) => i.id === itemId) ?? null;

  const go = (next: Screen) => setStack((s) => [...s, next]);
  const back = useCallback(() => {
    dirty.current = false;
    setMessage('');
    setAsk(null);
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }, []);
  const leave = () => (screen.at === 'form' && dirty.current ? setAsk('discard') : back());

  useEffect(() => {
    storage.load().then(
      (d) => {
        setSettings(d.settings);
        setItems(d.items);
      },
      () => setFailed(true),
    );
  }, [storage]);

  // Android keeps the alerts; hand it the full list whenever anything that shapes them changes.
  useEffect(() => {
    if (items) void phone.setAlerts(planAlerts(items, settings, Date.now())).catch(() => {});
  }, [items, settings, now, phone]);

  useEffect(() => {
    document.documentElement.dataset.glass = settings.lightGlass ? 'light' : 'full';
  }, [settings.lightGlass]);

  // Coming back to the app: the day may have changed, or alerts been allowed in Android's settings.
  useEffect(() => {
    const look = () => {
      if (document.visibilityState !== 'visible') return;
      setNow(today());
      phone.canAlert().then(setCanAlert, () => {});
    };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, [phone]);

  // A tapped alert opens its warranty, unless that would throw away something half typed.
  const loaded = items !== null;
  useEffect(() => {
    if (!loaded) return;
    return phone.onAlertTap((id) => {
      if (dirty.current) return;
      setAsk(null);
      setStack([{ at: 'home' }, { at: 'item', id }]);
    });
  }, [phone, loaded]);

  useEffect(() => {
    window.__coveredBack = () => {
      if (ask) setAsk(null);
      else if (stack.length > 1) leave();
      else return false;
      return true;
    };
  });

  // An item that is gone (deleted, or an old alert) has no page to show.
  const missing = loaded && screen.at === 'item' && !item;
  useEffect(() => {
    if (missing) back();
  }, [missing, back]);

  const photoIds = item?.photos.join() ?? '';
  const [photosFor, setPhotosFor] = useState('');
  useEffect(() => {
    let stale = false;
    storage.photos(photoIds ? photoIds.split(',') : []).then(
      (found) => {
        if (stale) return;
        setPhotos(found);
        setPhotosFor(photoIds);
      },
      () => {},
    );
    return () => void (stale = true);
  }, [storage, photoIds]);

  // Newer Chrome returns a promise from scrollTo; an effect must not hand that back to React.
  useEffect(() => void window.scrollTo?.(0, 0), [stack.length]);

  if (failed) return <p className="nothing">Your warranties couldn’t be opened. Close Covered and open it again.</p>;
  if (!items) return null;

  const allow = async () => setCanAlert(await phone.askToAlert().catch(() => false));

  async function save(next: Item, withPhotos: Photo[]) {
    await storage.save([next], withPhotos);
    const first = items!.length === 0;
    setItems([...items!.filter((i) => i.id !== next.id), next]);
    dirty.current = false;
    setStack([{ at: 'home' }, { at: 'item', id: next.id }]);
    if (first && !canAlert) void allow();
  }

  async function change(next: Settings) {
    setSettings(next);
    await storage.saveSettings(next).catch(() => setMessage('That setting couldn’t be saved.'));
  }

  async function backup() {
    try {
      const at = Date.now();
      const text = writeBackup(await storage.all(), settings, at);
      if (!(await phone.saveFile(`covered-backup-${today()}.json`, text))) return;
      await change({ ...settings, backedUpAt: at });
      setMessage('Backup saved.');
    } catch (e) {
      setMessage(e instanceof BackupError ? e.message : 'The backup couldn’t be saved. Try another place.');
    }
  }

  async function restore(file: File) {
    try {
      const data = readBackup(await file.text());
      const incoming = itemsToRestore(items!, data.items);
      const wanted = new Set(incoming.flatMap((i) => i.photos));
      await storage.save(incoming, data.photos.filter((p) => wanted.has(p.id)));
      const ids = new Set(incoming.map((i) => i.id));
      if (items!.length === 0) await change({ ...data.settings, lightGlass: settings.lightGlass, backedUpAt: settings.backedUpAt });
      setItems([...items!.filter((i) => !ids.has(i.id)), ...incoming]);
      setMessage(incoming.length ? `Restored ${incoming.length} ${incoming.length === 1 ? 'warranty' : 'warranties'}.` : 'Everything in that backup is already here.');
    } catch (e) {
      setMessage(e instanceof BackupError ? e.message : 'That backup couldn’t be restored. Nothing was changed.');
    }
  }

  const tone = screen.at === 'item' && item ? stateOf(item, now) : 'plain';
  return (
    <div className="app">
      <div className={`dusk ${tone}`} aria-hidden="true" />
      {screen.at === 'home' && (
        <Home items={items} now={now} alertsOff={settings.alerts && !canAlert} onAdd={() => go({ at: 'form', id: null })} onOpen={(id) => go({ at: 'item', id })} onSettings={() => go({ at: 'settings' })} onAllowAlerts={allow} />
      )}
      {screen.at === 'item' && item && (
        <Detail item={item} photos={photosFor === photoIds ? photos : []} now={now} settings={settings} onBack={back} onEdit={() => go({ at: 'form', id: item.id })} onDelete={() => setAsk({ remove: item })} onPhoto={(photo) => go({ at: 'photo', photo })} />
      )}
      {screen.at === 'form' && (screen.id === null || photosFor === photoIds) && (
        <Form key={screen.id ?? 'new'} item={item} photos={item ? photos : []} now={now} settings={settings} onDirty={() => (dirty.current = true)} onCancel={leave} onSave={save} />
      )}
      {screen.at === 'settings' && (
        <SettingsScreen
          settings={settings}
          blocked={!canAlert}
          count={items.length}
          message={message}
          onBack={back}
          onChange={change}
          onAllow={allow}
          onTest={() => phone.testAlert().then(() => setMessage('A test alert comes within a minute. You can close the app.'), () => setMessage('The test alert couldn’t be sent.'))}
          onBattery={() => void phone.openBatterySettings().catch(() => setMessage('Open your phone’s Settings, then Apps, Covered, Battery.'))}
          onBackup={backup}
          onRestore={restore}
        />
      )}
      {screen.at === 'photo' && (
        <button type="button" className="viewer" aria-label="Close photo" onClick={back}>
          <img src={screen.photo.data} alt="Receipt" />
        </button>
      )}
      {ask === 'discard' && <Ask title="Leave without saving?" body="What you typed will be lost." yes="Leave" no="Keep editing" danger onYes={back} onNo={() => setAsk(null)} />}
      {ask && ask !== 'discard' && (
        <Ask
          title={`Delete ${ask.remove.name}?`}
          body="Its receipt photos and alerts go too. This can’t be undone."
          yes="Delete"
          no="Keep it"
          danger
          onYes={async () => {
            const gone = ask.remove.id;
            try {
              await storage.remove(gone);
            } catch {
              setAsk(null);
              return;
            }
            setAsk(null);
            setItems(items.filter((i) => i.id !== gone));
          }}
          onNo={() => setAsk(null)}
        />
      )}
    </div>
  );
}
