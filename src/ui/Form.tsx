import { Camera, ChevronDown, ImagePlus, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { alertDays, type Settings } from '../domain/alerts';
import { showDay, showLongDay, type Day } from '../domain/dates';
import { endsOn, guessKind, KINDS, problem, type Item, type Kind, type Photo, type Term } from '../domain/item';
import { shrinkPhoto } from '../native/photo';
import { Chips, Field, Glass, IconButton } from './bits';
import { KIND } from './icons';

type Length = '6' | '12' | '24' | '36' | '60' | 'other' | 'until' | 'lifetime';
const LENGTHS: { value: Length; label: string }[] = [
  { value: '6', label: '6 months' },
  { value: '12', label: '1 year' },
  { value: '24', label: '2 years' },
  { value: '36', label: '3 years' },
  { value: '60', label: '5 years' },
  { value: 'other', label: 'Other' },
  { value: 'until', label: 'End date' },
  { value: 'lifetime', label: 'Lifetime' },
];

function lengthOf(term: Term): Length {
  if (term.type !== 'months') return term.type === 'until' ? 'until' : 'lifetime';
  const preset = String(term.months) as Length;
  return LENGTHS.some((l) => l.value === preset) ? preset : 'other';
}

interface Props {
  item: Item | null;
  photos: Photo[];
  now: Day;
  settings: Settings;
  /** Tells the app there is something to lose, so Back can ask first. */
  onDirty: () => void;
  onCancel: () => void;
  onSave: (item: Item, photos: Photo[]) => Promise<void>;
}

export function Form({ item, photos: saved, now, settings, onDirty, onCancel, onSave }: Props) {
  const [name, setName] = useState(item?.name ?? '');
  const [kind, setKind] = useState<Kind | null>(item?.kind ?? null);
  const [boughtOn, setBoughtOn] = useState<Day>(item?.boughtOn ?? now);
  const [length, setLength] = useState<Length>(item ? lengthOf(item.term) : '12');
  const months = item?.term.type === 'months' ? item.term.months : 18;
  const [count, setCount] = useState(String(months % 12 ? months : months / 12));
  const [unit, setUnit] = useState<'months' | 'years'>(months % 12 ? 'months' : 'years');
  const [until, setUntil] = useState<Day>(item?.term.type === 'until' ? item.term.day : '');
  const [more, setMore] = useState({ shop: item?.shop ?? '', price: item?.price ?? '', serial: item?.serial ?? '', claim: item?.claim ?? '', notes: item?.notes ?? '' });
  const [photos, setPhotos] = useState<Photo[]>(saved);
  const [open, setOpen] = useState(!!item && (saved.length > 0 || Object.values(more).some(Boolean)));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState('');
  const form = useRef<HTMLFormElement>(null);

  const term: Term = useMemo(() => {
    if (length === 'lifetime') return { type: 'lifetime' };
    if (length === 'until') return { type: 'until', day: until };
    if (length === 'other') return { type: 'months', months: Number(count || 'x') * (unit === 'years' ? 12 : 1) };
    return { type: 'months', months: +length };
  }, [length, until, count, unit]);

  const wrong = problem({ name, boughtOn, term });
  const show = (field: string) => (tried && wrong?.field === field ? wrong.text : undefined);
  const termOk = !problem({ name: 'x', boughtOn, term });
  const end = termOk ? endsOn({ boughtOn, term }) : null;
  const days = termOk ? alertDays({ boughtOn, term }, settings, Date.now()) : [];

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    onDirty();
    setTrouble('');
    for (const file of [...files]) {
      try {
        const data = await shrinkPhoto(file);
        setPhotos((p) => [...p, { id: crypto.randomUUID(), data }]);
      } catch {
        setTrouble('That photo couldn’t be opened. Try another one.');
      }
    }
  }

  async function submit() {
    setTried(true);
    if (wrong) {
      form.current?.querySelector<HTMLElement>(`[data-field="${wrong.field}"] input`)?.focus();
      return;
    }
    setBusy(true);
    const at = Date.now();
    const trimmed = Object.fromEntries(Object.entries(more).map(([k, v]) => [k, v.trim()])) as typeof more;
    try {
      await onSave(
        { id: item?.id ?? crypto.randomUUID(), name: name.trim(), kind: kind ?? guessKind(name), boughtOn, term, ...trimmed, photos: photos.map((p) => p.id), createdAt: item?.createdAt ?? at, updatedAt: at },
        photos,
      );
    } catch {
      setTrouble('It couldn’t be saved. Your phone may be out of space.');
      setBusy(false);
    }
  }

  const detail = (key: keyof typeof more) => ({ value: more[key], onChange: (e: { target: { value: string } }) => setMore({ ...more, [key]: e.target.value }) });

  return (
    <form
      ref={form}
      className="form"
      noValidate
      onChange={onDirty}
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void submit();
      }}
    >
      <header className="top">
        <Glass>
          <IconButton label="Cancel" onClick={onCancel}>
            <X size={24} />
          </IconButton>
        </Glass>
        <h1>{item ? 'Edit warranty' : 'Add warranty'}</h1>
      </header>
      <main className="page with-add">
        <div data-field="name">
          <Field label="What is it?" error={show('name')}>
            {(id, note) => (
              <input id={id} aria-describedby={note} aria-invalid={!!show('name')} value={name} autoFocus={!item} autoComplete="off" autoCapitalize="sentences" enterKeyHint="done" placeholder="Headphones" onChange={(e) => setName(e.target.value)} />
            )}
          </Field>
        </div>
        <div data-field="boughtOn">
          <Field label="Bought on" error={show('boughtOn')}>
            {(id, note) => <input id={id} type="date" aria-describedby={note} max="2200-12-31" value={boughtOn} onChange={(e) => setBoughtOn(e.target.value)} />}
          </Field>
        </div>
        <div className="field" data-field="term">
          <span className="label">Warranty length</span>
          <Chips
            label="Warranty length"
            grid
            options={LENGTHS}
            value={length}
            onChange={(v) => {
              setLength(v);
              onDirty();
            }}
          />
          {length === 'other' && (
            <div className="pair">
              <input aria-label="How many" inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, '').slice(0, 3))} />
              <Chips label="Months or years" options={[{ value: 'months', label: 'months' }, { value: 'years', label: 'years' }]} value={unit} onChange={setUnit} />
            </div>
          )}
          {length === 'until' && <input aria-label="Last day of the warranty" type="date" value={until} onChange={(e) => setUntil(e.target.value)} />}
          {show('term') && <p className="note error">{show('term')}</p>}
        </div>

        <div className="result" aria-live="polite">
          {length === 'lifetime' ? (
            <b>Covered for life. No alerts needed.</b>
          ) : end ? (
            <>
              <b>{end < now ? `Ended on ${showDay(end)}` : `Covered until ${showLongDay(end)}`}</b>
              <span>{days.length ? `Alerts on ${list(days)}` : end < now ? 'Too late for alerts.' : settings.alerts ? 'Too close to the end for more alerts.' : 'Alerts are off in Settings.'}</span>
            </>
          ) : (
            <span>Fill in the length to see when it ends.</span>
          )}
        </div>

        <button type="button" className="fold" aria-expanded={open} onClick={() => setOpen(!open)}>
          <h2>More details</h2>
          <span>optional</span>
          <ChevronDown size={20} aria-hidden="true" />
        </button>
        {open && (
          <>
            <Field label="Shop">{(id) => <input id={id} autoComplete="off" {...detail('shop')} />}</Field>
            <Field label="Price">{(id) => <input id={id} inputMode="decimal" autoComplete="off" placeholder="S$" {...detail('price')} />}</Field>
            <Field label="Serial number">{(id) => <input id={id} autoComplete="off" autoCapitalize="characters" {...detail('serial')} />}</Field>
            <Field label="How to claim">{(id) => <textarea id={id} rows={2} placeholder="Service centre, phone number, what to bring" {...detail('claim')} />}</Field>
            <Field label="Notes">{(id) => <textarea id={id} rows={2} {...detail('notes')} />}</Field>
            <div className="field">
              <span className="label">Receipt photo</span>
              <div className="photos">
                {photos.map((p, i) => (
                  <span key={p.id} className="thumb">
                    <img src={p.data} alt={`Receipt photo ${i + 1}`} />
                    <button
                      type="button"
                      aria-label={`Remove photo ${i + 1}`}
                      onClick={() => {
                        setPhotos(photos.filter((x) => x.id !== p.id));
                        onDirty();
                      }}
                    >
                      <X size={18} />
                    </button>
                  </span>
                ))}
                <PhotoButton label="Take photo" camera onFiles={addPhotos} />
                <PhotoButton label="Choose photo" onFiles={addPhotos} />
              </div>
            </div>
            <div className="field">
              <span className="label">Type</span>
              <Chips
                label="Type"
                options={KINDS.map((k) => ({ value: k, label: KIND[k].label }))}
                value={kind ?? guessKind(name)}
                onChange={(k) => {
                  setKind(k);
                  onDirty();
                }}
              />
            </div>
          </>
        )}
        {trouble && (
          <p className="note error" role="alert">
            {trouble}
          </p>
        )}
      </main>
      <button type="submit" className="add" disabled={busy}>
        {busy ? 'Saving' : 'Save'}
      </button>
    </form>
  );
}

/** "29 Nov, 22 Dec and 28 Dec 2027": the year only where it changes. */
function list(days: Day[]): string {
  const words = days.map((d, i) => (days[i + 1]?.slice(0, 4) === d.slice(0, 4) ? showDay(d).slice(0, -5) : showDay(d)));
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

function PhotoButton({ label, camera, onFiles }: { label: string; camera?: boolean; onFiles: (files: FileList | null) => void }) {
  const Icon = camera ? Camera : ImagePlus;
  return (
    <label className="photo-button">
      <Icon size={24} aria-hidden="true" />
      {label}
      <input
        type="file"
        accept="image/*"
        capture={camera ? 'environment' : undefined}
        multiple={!camera}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </label>
  );
}
