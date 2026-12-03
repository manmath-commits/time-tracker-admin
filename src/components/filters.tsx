import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { TODAY, addDays, addMonths, dateOf, daysBetween, monthDays, users } from "../lib/data";
import { seesEveryone, useStore, type Entry } from "../lib/store";

export interface Option { value: string; label: string }

// Multi-select filter. Nothing ticked means "all".
export function FilterMenu({ label, options, selected, onChange }: { label: string; options: Option[]; selected: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="filter" ref={box}>
      <button type="button" className={`filter__btn${selected.length ? " on" : ""}`} aria-expanded={open} onClick={() => { setQ(""); setOpen(!open); }}>
        {label}{selected.length > 0 && <span className="count">{selected.length}</span>}<ChevronDown size={14} />
      </button>
      {selected.length > 0 && <button type="button" className="filter__clear" aria-label={`Clear ${label}`} onClick={() => onChange([])}><X size={13} /></button>}
      {open && (
        <div className="filter__pop">
          <input className="input" autoFocus placeholder={`Search ${label.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="filter__list">
            {shown.length === 0 && <p className="small muted">No matches</p>}
            {shown.map((o) => (
              <label key={o.value}>
                <input type="checkbox" checked={selected.includes(o.value)} onChange={(e) => onChange(e.target.checked ? [...selected, o.value] : selected.filter((v) => v !== o.value))} />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Which people the signed-in user may look at, narrowed by the Members filter.
export function useMembers() {
  const { me } = useStore();
  const [selected, setSelected] = useState<string[]>([]);
  const all = seesEveryone(me!);
  const ids = !all ? [me!.id] : selected.length ? users.filter((u) => selected.includes(u.id)).map((u) => u.id) : users.map((u) => u.id);
  const filter = all ? <FilterMenu label="Members" options={users.map((u) => ({ value: u.id, label: u.name }))} selected={selected} onChange={setSelected} /> : null;
  return { all, ids, filter, selected, setSelected };
}

// Projects, Tasks and (optionally) Method filters over time entries.
export function useWorkFilters(withMethod = false) {
  const { projects } = useStore();
  const [proj, setProj] = useState<string[]>([]);
  const [task, setTask] = useState<string[]>([]);
  const [method, setMethod] = useState<string[]>([]);
  const tasks = projects.filter((p) => !proj.length || proj.includes(p.id)).flatMap((p) => p.tasks.map((t) => ({ value: t.id, label: `${t.name} · ${p.name}` })));
  const matches = (e: { projectId: string; taskId: string; kind?: Entry["kind"] }) =>
    (!proj.length || proj.includes(e.projectId)) && (!task.length || task.includes(e.taskId)) &&
    (!method.length || !e.kind || method.includes(e.kind === "tracked" ? "tracker" : "manual"));
  const filters = (
    <>
      <FilterMenu label="Projects" options={projects.map((p) => ({ value: p.id, label: p.name }))} selected={proj} onChange={(v) => { setProj(v); setTask([]); }} />
      <FilterMenu label="Tasks" options={tasks} selected={task} onChange={setTask} />
      {withMethod && <FilterMenu label="Method" options={[{ value: "tracker", label: "Tracker" }, { value: "manual", label: "Manual" }]} selected={method} onChange={setMethod} />}
    </>
  );
  return { matches, filters, active: proj.length + task.length + method.length > 0 };
}

export interface Range { from: string; to: string }
const monday = (d: string) => addDays(d, -((dateOf(d).getDay() + 6) % 7));
const month = (ym: string): Range => { const d = monthDays(ym); return { from: d[0], to: d[d.length - 1] }; };
export const PRESETS: [string, () => Range][] = [
  ["Today", () => ({ from: TODAY, to: TODAY })],
  ["Yesterday", () => ({ from: addDays(TODAY, -1), to: addDays(TODAY, -1) })],
  ["This week", () => ({ from: monday(TODAY), to: addDays(monday(TODAY), 6) })],
  ["Last week", () => ({ from: addDays(monday(TODAY), -7), to: addDays(monday(TODAY), -1) })],
  ["This month", () => month(TODAY.slice(0, 7))],
  ["Last month", () => month(addMonths(TODAY.slice(0, 7), -1))],
];
export const preset = (name: string) => PRESETS.find(([n]) => n === name)![1]();
const MAX_DAYS = 93;
export const rangeDays = (r: Range) => Array.from({ length: Math.min(MAX_DAYS, Math.max(0, daysBetween(r.from, r.to) + 1)) }, (_, i) => addDays(r.from, i));

export function DateRange({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const current = PRESETS.find(([, f]) => { const r = f(); return r.from === value.from && r.to === value.to; })?.[0] ?? "Custom";
  return (
    <div className="datenav">
      <select className="select" style={{ width: 130 }} aria-label="Date range" value={current} onChange={(e) => e.target.value !== "Custom" && onChange(preset(e.target.value))}>
        {PRESETS.map(([n]) => <option key={n}>{n}</option>)}
        <option>Custom</option>
      </select>
      <input className="input" type="date" aria-label="From date" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ from: e.target.value, to: e.target.value > value.to ? e.target.value : value.to })} />
      <span className="muted">to</span>
      <input className="input" type="date" aria-label="To date" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ from: e.target.value < value.from ? e.target.value : value.from, to: e.target.value })} />
    </div>
  );
}

export function downloadCsv(name: string, rows: (string | number)[][]) {
  // quote every cell, and stop spreadsheet apps from reading typed text as a formula
  const cell = (v: string | number) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}
