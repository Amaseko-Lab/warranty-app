import { useEffect, useId, useRef, type ReactNode } from 'react';

export function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  );
}

/** A labelled field with its problem, if any, read out with it. */
export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (id: string, describedBy: string | undefined) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id, note ? `${id}-note` : undefined)}
      {note && (
        <p id={`${id}-note`} className={error ? 'note error' : 'note'}>
          {note}
        </p>
      )}
    </div>
  );
}

export function Chips<T extends string | number>({ label, options, value, grid, onChange }: { label: string; grid?: boolean; options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className={grid ? 'chips grid4' : 'chips'} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="chip" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

/** A question from the bottom of the screen. The safe answer has the focus. */
export function Ask({ title, body, yes, no, danger, onYes, onNo }: { title: string; body: string; yes: string; no: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    safe.current?.focus();
    return () => before?.focus?.();
  }, []);
  return (
    <div
      className="scrim"
      onClick={(e) => e.target === e.currentTarget && onNo()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onNo();
        if (e.key !== 'Tab') return;
        const buttons = [...(box.current?.querySelectorAll('button') ?? [])];
        const next = buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length];
        e.preventDefault();
        next?.focus();
      }}
    >
      <div className="sheet" role="alertdialog" aria-modal="true" aria-labelledby={id} aria-describedby={`${id}-b`} ref={box}>
        <h2 id={id}>{title}</h2>
        <p id={`${id}-b`}>{body}</p>
        <button type="button" className={danger ? 'button danger' : 'button'} onClick={onYes}>
          {yes}
        </button>
        <button type="button" className="button quiet" ref={safe} onClick={onNo}>
          {no}
        </button>
      </div>
    </div>
  );
}
