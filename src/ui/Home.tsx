import { BellOff, ChevronDown, Plus, Search, Settings as Gear, ShieldCheck, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { addMonths, monthName, showDay, showLongDay, type Day } from '../domain/dates';
import { byEnd, endsOn, leftText, matches, stateOf, used, type Item } from '../domain/item';
import { Glass, IconButton, Tube } from './bits';
import { useLens } from './glass';
import { KindIcon } from './icons';

interface Props {
  items: Item[];
  now: Day;
  alertsOff: boolean;
  onAdd: () => void;
  onOpen: (id: string) => void;
  onSettings: () => void;
  onAllowAlerts: () => void;
}

export function Home({ items, now, alertsOff, onAdd, onOpen, onSettings, onAllowAlerts }: Props) {
  const [query, setQuery] = useState<string | null>(null);
  const [showEnded, setShowEnded] = useState(false);
  const searchBox = useRef<HTMLInputElement>(null);
  const hero = useLens<HTMLButtonElement>(26, 1);
  const searching = query !== null;
  useEffect(() => void (searching && searchBox.current?.focus()), [searching]);

  const sorted = useMemo(() => [...items].sort(byEnd), [items]);
  const found = query?.trim() ? sorted.filter((i) => matches(i, query)) : null;
  const soon = sorted.filter((i) => stateOf(i, now) === 'soon');
  const covered = sorted.filter((i) => stateOf(i, now) === 'covered');
  const ended = sorted.filter((i) => stateOf(i, now) === 'ended').reverse();
  const next = [...soon, ...covered].find((i) => endsOn(i));
  const rows = (list: Item[]) => (
    <ul className="surface rows">
      {list.map((i) => (
        <Row key={i.id} item={i} now={now} onOpen={onOpen} />
      ))}
    </ul>
  );

  return (
    <>
      <header className={searching ? 'top' : 'top over'}>
        {query === null ? (
          <Glass>
            {items.length > 0 && (
              <IconButton label="Search" onClick={() => setQuery('')}>
                <Search size={22} />
              </IconButton>
            )}
            <IconButton label="Settings" onClick={onSettings}>
              <Gear size={22} />
            </IconButton>
          </Glass>
        ) : (
          <>
            <input ref={searchBox} className="search" type="search" aria-label="Search warranties" placeholder="Name, shop or serial" value={query} onChange={(e) => setQuery(e.target.value)} />
            <Glass>
              <IconButton label="Close search" onClick={() => setQuery(null)}>
                <X size={22} />
              </IconButton>
            </Glass>
          </>
        )}
      </header>

      <main className="page with-add">
        {!searching && <h1>Warranties</h1>}
        {alertsOff && items.length > 0 && !searching && (
          <button type="button" className="warn" onClick={onAllowAlerts}>
            <BellOff size={22} aria-hidden="true" />
            <span>
              <b>Alerts are blocked on this phone.</b> Tap to allow them.
            </span>
          </button>
        )}

        {found ? (
          found.length ? rows(found) : <p className="nothing">Nothing matches “{query}”.</p>
        ) : items.length === 0 ? (
          <section className="empty">
            <span className="mark" aria-hidden="true">
              <ShieldCheck size={44} strokeWidth={1.6} />
            </span>
            <h2>Add your first warranty</h2>
            <p>Type what it is, when you bought it and how long it’s covered. You’ll get an alert before it ends.</p>
          </section>
        ) : (
          <>
            {next ? (
              <section>
                <h2>Next to end</h2>
                <button type="button" className="slab hero" ref={hero} onClick={() => onOpen(next.id)}>
                  <span className="hero-left">
                    <span>{leftText(next, now)}</span>
                    {endsOn(next)! > now && <small> left</small>}
                  </span>
                  <span className="hero-name">{next.name}</span>
                  <span className="hero-date">{showLongDay(endsOn(next)!)}</span>
                  <Year items={sorted} now={now} />
                </button>
              </section>
            ) : (
              <p className="surface calm">Nothing is running out</p>
            )}
            {soon.length > 0 && (
              <section>
                <h2>Ending soon</h2>
                {rows(soon)}
              </section>
            )}
            {covered.length > 0 && (
              <section>
                <h2>Covered</h2>
                {rows(covered)}
              </section>
            )}
            {ended.length > 0 && (
              <section>
                <button type="button" className="fold" aria-expanded={showEnded} onClick={() => setShowEnded(!showEnded)}>
                  <h2>Ended</h2>
                  <span>{ended.length}</span>
                  <ChevronDown size={20} aria-hidden="true" />
                </button>
                {showEnded && rows(ended)}
              </section>
            )}
          </>
        )}
      </main>
      <button type="button" className="add" onClick={onAdd}>
        <Plus size={24} aria-hidden="true" /> Add warranty
      </button>
    </>
  );
}

/** The next twelve months, with a mark for each warranty that ends in one. */
function Year({ items, now }: { items: Item[]; now: Day }) {
  const start = `${now.slice(0, 8)}01`;
  const months = Array.from({ length: 12 }, (_, i) => addMonths(start, i).slice(0, 7));
  const counts = months.map((m) => items.filter((i) => endsOn(i)?.startsWith(m) && endsOn(i)! >= now).length);
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <span className="year" role="img" aria-label={`${total} ${total === 1 ? 'warranty ends' : 'warranties end'} in the next 12 months`}>
      {months.map((m, i) => (
        <span key={m} className={counts[i] ? 'month has' : 'month'}>
          <span className="dot">{counts[i] || ''}</span>
          <span className="initial">{monthName(+m.slice(5) - 1)[0]}</span>
        </span>
      ))}
    </span>
  );
}

function Row({ item, now, onOpen }: { item: Item; now: Day; onOpen: (id: string) => void }) {
  const end = endsOn(item);
  const state = stateOf(item, now);
  return (
    <li>
      <button type="button" className={`row ${state}`} onClick={() => onOpen(item.id)}>
        <KindIcon kind={item.kind} />
        <span className="row-text">
          <span className="row-name">{item.name}</span>
          <span className="row-sub">{end ? `${state === 'ended' ? 'Ended' : 'Until'} ${showDay(end)}` : 'Lifetime cover'}</span>
        </span>
        {state !== 'ended' && (
          <span className="row-left">
            {leftText(item, now)}
            {end && <Tube left={1 - used(item, now)} />}
          </span>
        )}
      </button>
    </li>
  );
}
