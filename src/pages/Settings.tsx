import { useEffect, useState } from "react";
import { toMin } from "../lib/data";
import { useStore } from "../lib/store";
import { Field, PageHead, Seg } from "../components/ui";

// Lets the menu ask before leaving with unsaved changes.
export const unsaved = { current: false };
export const mayLeave = () => {
  if (!unsaved.current || window.confirm("Leave without saving your settings changes?")) { unsaved.current = false; return true; }
  return false;
};

const wholeBetween = (v: string, min: number, max: number) => /^\d+$/.test(v.trim()) && Number(v) >= min && Number(v) <= max;

export function Settings() {
  const { rules, setRules, toast } = useStore();
  const saved = { idle: String(rules.idleMin), interval: String(rules.intervalMin), blur: (rules.blur ? "on" : "off") as "on" | "off", start: rules.workStart, end: rules.workEnd, days: String(rules.editDays) };
  const [f, setF] = useState(saved);
  const set = (k: keyof typeof saved, v: string) => setF((p) => ({ ...p, [k]: v }));
  const dirty = (Object.keys(saved) as (keyof typeof saved)[]).some((k) => saved[k] !== f[k]);

  const idleError = wholeBetween(f.idle, 1, 60) ? "" : "Enter a whole number of minutes from 1 to 60.";
  const hoursError = f.start && f.end && toMin(f.end) > toMin(f.start) ? "" : "The end time must be after the start time.";
  const daysError = wholeBetween(f.days, 1, 30) ? "" : "Enter a whole number of days from 1 to 30.";
  const error = idleError || hoursError || daysError;

  useEffect(() => {
    unsaved.current = dirty;
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); unsaved.current = false; };
  }, [dirty]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (error) return;
    setRules({ idleMin: Number(f.idle), intervalMin: Number(f.interval), blur: f.blur === "on", workStart: f.start, workEnd: f.end, editDays: Number(f.days) });
    setF((p) => ({ ...p, idle: String(Number(p.idle)), days: String(Number(p.days)) }));
    toast("Settings saved");
  };

  return (
    <main className="page">
      <PageHead title="Settings" intro="Company rules for the tracker. The desktop app applies them; employees can see them but cannot change them." />
      <form onSubmit={save} noValidate className="settings">
        <section className="panel">
          <div className="panel__head"><h2 className="h2">Idle time</h2></div>
          <div className="panel__body">
            <Field label="Idle limit (minutes)"><input className="input" type="number" min={1} max={60} step={1} value={f.idle} onChange={(e) => set("idle", e.target.value)} /></Field>
            {idleError ? <p className="error" role="alert">{idleError}</p> : <p className="small muted">The timer pauses after {Number(f.idle)} {Number(f.idle) === 1 ? "minute" : "minutes"} without keyboard or mouse input.</p>}
          </div>
        </section>

        <section className="panel">
          <div className="panel__head"><h2 className="h2">Screenshots</h2></div>
          <div className="panel__body">
            <Field label="Take a screenshot every">
              <select className="select" value={f.interval} onChange={(e) => set("interval", e.target.value)}>
                {[1, 5, 10, 15, 30].map((n) => <option key={n} value={n}>{n} min</option>)}
              </select>
            </Field>
            <div><span className="eyebrow" style={{ display: "block", marginBottom: 8 }}>Blur screenshots</span><Seg value={f.blur} onChange={(v) => set("blur", v)} options={[["off", "No blur"], ["on", "Blur"]]} /></div>
            <p className="small muted">Company default. A project can override blur on the Projects &amp; Tasks page. In the product a change applies to new screenshots only; this prototype redraws its samples.</p>
          </div>
        </section>

        <section className="panel">
          <div className="panel__head"><h2 className="h2">Working time</h2></div>
          <div className="panel__body">
            <div className="settings__pair">
              <Field label="Working hours start"><input className="input" type="time" value={f.start} onChange={(e) => set("start", e.target.value)} /></Field>
              <Field label="Working hours end"><input className="input" type="time" value={f.end} onChange={(e) => set("end", e.target.value)} /></Field>
            </div>
            {hoursError ? <p className="error" role="alert">{hoursError}</p> : <p className="small muted">Marked on timelines and used to suggest not tracked slots. Time outside them is still counted.</p>}
            <Field label="Manual time limit (days back)"><input className="input" type="number" min={1} max={30} step={1} value={f.days} onChange={(e) => set("days", e.target.value)} /></Field>
            {daysError ? <p className="error" role="alert">{daysError}</p> : <p className="small muted">Missed time can be added for the last {Number(f.days)} days. Attendance thresholds are set on the Attendance page.</p>}
          </div>
        </section>

        <div className="actions">
          <button className="btn btn--red" type="submit" disabled={!dirty || !!error}>Save settings</button>
          {dirty && <button className="btn" type="button" onClick={() => setF(saved)}>Discard changes</button>}
        </div>
      </form>
    </main>
  );
}
