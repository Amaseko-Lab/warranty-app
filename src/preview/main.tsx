import '@fontsource-variable/figtree/wght.css';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '../App';
import { DEFAULT_SETTINGS, type Alert } from '../domain/alerts';
import { BackupError } from '../domain/backup';
import { today } from '../domain/dates';
import type { Phone } from '../native/phone';
import { memoryStorage } from '../store/storage';
import '../ui/app.css';
import './preview.css';
import { samples } from './samples';

let alerts: Alert[] = [];
let openItem: (id: string) => void = () => {};
let popUp: (alert: Alert | null) => void = () => {};

/** Stands in for Android: "Send a test alert" shows what the first real alert would look like. */
const phone: Phone = {
  setAlerts: async (list) => void (alerts = list),
  canAlert: async () => true,
  askToAlert: async () => true,
  testAlert: async () => void setTimeout(() => popUp(alerts[0] ?? null), 1200),
  openBatterySettings: () => Promise.reject(),
  onAlertTap: (open) => ((openItem = open), () => {}),
  saveFile: () => Promise.reject(new BackupError('Saving a backup works in the phone app, not in this preview.')),
};
const storage = memoryStorage(samples(today()), DEFAULT_SETTINGS);

function Preview() {
  const [alert, setAlert] = useState<Alert | null>(null);
  useEffect(() => void (popUp = setAlert), []);
  return (
    <>
      <p className="preview-note">Preview with made-up items. Nothing you type is kept.</p>
      <App storage={storage} phone={phone} />
      {alert && (
        <button
          type="button"
          className="notification"
          onClick={() => {
            openItem(alert.itemId);
            setAlert(null);
          }}
        >
          <ShieldCheck size={26} aria-hidden="true" />
          <span>
            <small>Covered · now</small>
            <b>{alert.title}</b>
            <span>{alert.body}</span>
          </span>
        </button>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Preview />);
