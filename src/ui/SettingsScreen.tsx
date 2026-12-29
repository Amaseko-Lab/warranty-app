import { ArrowLeft } from 'lucide-react';
import { useRef } from 'react';
import { LEADS, type Settings } from '../domain/alerts';
import { showDay, today } from '../domain/dates';
import { Glass, IconButton, Switch } from './bits';

interface Props {
  settings: Settings;
  blocked: boolean;
  count: number;
  message: string;
  onBack: () => void;
  onChange: (next: Settings) => void;
  onAllow: () => void;
  onTest: () => void;
  onBattery: () => void;
  onBackup: () => void;
  onRestore: (file: File) => void;
}

export function SettingsScreen({ settings, blocked, count, message, onBack, onChange, onAllow, onTest, onBattery, onBackup, onRestore }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const toggle = (d: number) => onChange({ ...settings, leads: LEADS.filter((x) => (x === d ? !settings.leads.includes(x) : settings.leads.includes(x))) });
  return (
    <>
      <header className="top">
        <Glass>
          <IconButton label="Back" onClick={onBack}>
            <ArrowLeft size={24} />
          </IconButton>
        </Glass>
        <h1>Settings</h1>
      </header>
      <main className="page">
        <p className={message ? 'said' : 'said none'} role="status">
          {message}
        </p>
        <section className="surface card">
          <div className="line">
            <h2>Alerts</h2>
            <Switch label="Alerts" on={settings.alerts} onChange={(alerts) => onChange({ ...settings, alerts })} />
          </div>
          {settings.alerts && (
            <>
              <span className="label">Days before it ends</span>
              <div className="chips grid6" role="group" aria-label="Days before it ends">
                {LEADS.map((d) => (
                  <button key={d} type="button" className="chip" aria-pressed={settings.leads.includes(d)} aria-label={d === 1 ? '1 day before' : `${d} days before`} onClick={() => toggle(d)}>
                    {d}
                  </button>
                ))}
              </div>
              {settings.leads.length === 0 && <p className="note error">Pick at least one, or no alert will come.</p>}
              <div className="line">
                <label htmlFor="alert-time">Time of day</label>
                <input id="alert-time" type="time" value={settings.time} onChange={(e) => e.target.value && onChange({ ...settings, time: e.target.value })} />
              </div>
              {blocked ? (
                <button type="button" className="button" onClick={onAllow}>
                  Allow alerts
                </button>
              ) : (
                <button type="button" className="button" onClick={onTest}>
                  Send a test alert
                </button>
              )}
              <p>If alerts come late or not at all, let Covered run in the background.</p>
              <button type="button" className="button quiet" onClick={onBattery}>
                Open battery settings
              </button>
            </>
          )}
        </section>

        <section className="surface card">
          <h2>Backup and new phone</h2>
          <p>{settings.backedUpAt ? `Last backup: ${showDay(today(new Date(settings.backedUpAt)))}.` : 'No backup yet.'} Save one file with everything in it, receipt photos too. Open it in Covered on your next phone.</p>
          <button type="button" className="button" disabled={!count} onClick={onBackup}>
            Save a backup
          </button>
          <button type="button" className="button quiet" onClick={() => file.current?.click()}>
            Restore from a backup
          </button>
          <input
            ref={file}
            type="file"
            hidden
            aria-label="Backup file"
            accept="application/json,application/octet-stream,text/plain"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = '';
              if (picked) onRestore(picked);
            }}
          />
        </section>
        <section className="surface card">
          <div className="line">
            <h2>Lighter glass</h2>
            <Switch label="Lighter glass" on={settings.lightGlass} onChange={(lightGlass) => onChange({ ...settings, lightGlass })} />
          </div>
          <p>Turn this on if scrolling feels slow.</p>
        </section>
        <p className="fine">Your warranties stay on this phone. Covered has no account and sends nothing anywhere.</p>
      </main>
    </>
  );
}
