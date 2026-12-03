import { useEffect, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { TODAY, addDays, clock, fmtDate, toMin, userOf, type Project } from "../lib/data";
import { useStore, type Entry } from "../lib/store";

export function PageHead({ title, intro, actions }: { title: string; intro: string; actions?: ReactNode }) {
  return (
    <header className="page__head">
      <div><h1 className="title" style={{ marginTop: 0 }}>{title}</h1><p>{intro}</p></div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}

export const Person = ({ id }: { id: string }) => {
  const u = userOf(id);
  return <span className="mini-person"><span className="avatar">{u.initials}</span><span><b>{u.name}</b><span className="small muted">{u.title}</span></span></span>;
};

export const Chip = ({ p }: { p?: Project }) => <span className="chip"><i className="swatch" style={{ background: p?.color }} />{p?.name ?? "—"}</span>;
export const taskName = (projects: Project[], projectId: string, taskId: string) => projects.find((p) => p.id === projectId)?.tasks.find((t) => t.id === taskId)?.name ?? "—";

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map(([v, label]) => <button key={v} role="radio" aria-checked={v === value} className={v === value ? "on" : ""} onClick={() => onChange(v)}>{label}</button>)}
    </div>
  );
}

export function DateNav({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  return (
    <div className="datenav">
      <button className="btn btn--sm" aria-label="Previous day" onClick={() => onChange(addDays(date, -1))}><ChevronLeft /></button>
      <input className="input" type="date" value={date} max={TODAY} aria-label="Date" onChange={(e) => e.target.value && onChange(e.target.value)} />
      <button className="btn btn--sm" aria-label="Next day" disabled={date >= TODAY} onClick={() => onChange(addDays(date, 1))}><ChevronRight /></button>
      <span className="small muted">{fmtDate(date, { weekday: "long" })}</span>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="modal" style={wide ? { width: "min(900px,100%)" } : undefined} role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
        <div className="panel__head"><h2 className="h2">{title}</h2><button className="btn btn--ghost btn--sm" aria-label="Close" onClick={onClose}><X /></button></div>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  );
}

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="field"><span className="eyebrow">{label}</span>{children}</label>
);

export function Toasts() {
  const { toasts } = useStore();
  return <div className="toasts" aria-live="polite">{toasts.map((t) => <div className="toast" key={t.id}>{t.text}</div>)}</div>;
}

// Single-lane day timeline: green = tracker, blue = manual (approved), striped = requested, blank = not tracked.
const START = 8 * 60, END = 22 * 60;
const pct = (m: number) => ((Math.min(Math.max(m, START), END) - START) / (END - START)) * 100;
export function Axis() {
  return <div className="axis" aria-hidden>{Array.from({ length: 15 }, (_, i) => <span key={i} style={{ left: `${(i / 14) * 100}%` }}>{String(8 + i).padStart(2, "0")}</span>)}</div>;
}
export function Lane({ entries }: { entries: Entry[] }) {
  const { projects, rules } = useStore();
  const from = toMin(rules.workStart), to = toMin(rules.workEnd);
  return (
    <div className="lane">
      <i className="lane__work" style={{ left: `${pct(from)}%`, width: `${pct(to) - pct(from)}%` }} title={`Working hours ${rules.workStart}–${rules.workEnd}`} />
      {Array.from({ length: 15 }, (_, i) => <i key={i} className="tl__grid" style={{ left: `${(i / 14) * 100}%` }} />)}
      {entries.map((e, i) => (
        <i key={i} className={`lane__block ${e.kind}`} style={{ left: `${pct(e.start)}%`, width: `${pct(e.end) - pct(e.start)}%` }}
          title={`${clock(e.start)}–${clock(e.end)} · ${taskName(projects, e.projectId, e.taskId)}${e.kind === "pending" ? " (requested, not approved)" : e.kind === "manual" ? " (manual, approved)" : " (tracker)"}`} />
      ))}
    </div>
  );
}
export const LaneLegend = () => (
  <div className="legend"><span><i style={{ background: "var(--green)" }} />Tracked</span><span><i className="man" />Manual (approved)</span><span><i className="pend" />Requested (not approved)</span><span><i className="blank" />Not tracked</span></div>
);
