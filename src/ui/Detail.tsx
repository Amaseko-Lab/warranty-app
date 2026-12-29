import { ArrowLeft, Bell, Pencil, Trash2 } from 'lucide-react';
import { alertDays, type Settings } from '../domain/alerts';
import { daysBetween, showDay, showLongDay, type Day } from '../domain/dates';
import { endsOn, leftText, stateOf, used, type Item, type Photo } from '../domain/item';
import { Glass, IconButton, Tube } from './bits';
import { useLens } from './glass';
import { KindIcon } from './icons';

interface Props {
  item: Item;
  photos: Photo[];
  now: Day;
  settings: Settings;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onPhoto: (photo: Photo) => void;
}

export function Detail({ item, photos, now, settings, onBack, onEdit, onDelete, onPhoto }: Props) {
  const slab = useLens<HTMLElement>(26, 1);
  const end = endsOn(item);
  const state = stateOf(item, now);
  const days = alertDays(item, settings, Date.now());
  const facts = [
    ['Shop', item.shop],
    ['Price', item.price],
    ['Serial number', item.serial],
  ].filter(([, v]) => v);
  const words = [
    ['How to claim', item.claim],
    ['Notes', item.notes],
  ].filter(([, v]) => v);

  return (
    <>
      <header className="top">
        <Glass>
          <IconButton label="Back" onClick={onBack}>
            <ArrowLeft size={24} />
          </IconButton>
        </Glass>
        <h1>Warranty</h1>
        <Glass>
          <IconButton label="Edit" onClick={onEdit}>
            <Pencil size={21} />
          </IconButton>
          <IconButton label="Delete" onClick={onDelete}>
            <Trash2 size={21} />
          </IconButton>
        </Glass>
      </header>
      <main className="page">
        <div className="title">
          <KindIcon kind={item.kind} size={38} />
          <h2>{item.name}</h2>
        </div>

        <section className={`slab time ${state}`} ref={slab}>
          <span className="hero-left">
            {state === 'ended' ? (
              <small>{`Ended ${daysBetween(end!, now)} ${daysBetween(end!, now) === 1 ? 'day' : 'days'} ago`}</small>
            ) : (
              <>
                <span>{leftText(item, now)}</span>
                {end && end > now && <small> left</small>}
              </>
            )}
          </span>
          {end && <span className="hero-date">{`${state === 'ended' ? 'Was covered' : 'Covered'} until ${showLongDay(end)}`}</span>}
          {end && (
            <>
              <Tube left={1 - used(item, now)} big />
              <span className="ends">
                <span>Bought {showDay(item.boughtOn)}</span>
              </span>
            </>
          )}
        </section>

        {days.length > 0 && (
          <section className="surface card">
            <h3>
              <Bell size={18} aria-hidden="true" /> Alerts
            </h3>
            <ul className="alert-days">
              {days.map((d) => (
                <li key={d}>
                  <span>{showDay(d)}</span>
                  <span>{daysBetween(d, end!) === 1 ? '1 day before' : `${daysBetween(d, end!)} days before`}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {photos.length > 0 && (
          <section className="surface card">
            <h3>Receipt</h3>
            <div className="photos">
              {photos.map((p, i) => (
                <button key={p.id} type="button" className="thumb" aria-label={`Open receipt photo ${i + 1}`} onClick={() => onPhoto(p)}>
                  <img src={p.data} alt="" />
                </button>
              ))}
            </div>
          </section>
        )}

        {facts.length > 0 && (
          <dl className="surface card facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {words.map(([k, v]) => (
          <section key={k} className="surface card">
            <h3>{k}</h3>
            <p>{v}</p>
          </section>
        ))}
      </main>
    </>
  );
}
