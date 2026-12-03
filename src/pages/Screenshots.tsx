import { useState } from "react";
import { ChevronLeft, ChevronRight, Settings2 } from "lucide-react";
import { TODAY, addDays, clock, hm, isWeekend, pad, shotsFor, userOf, type Shot } from "../lib/data";
import { useStore } from "../lib/store";
import { DateNav, Field, Modal, PageHead, Seg, taskName } from "../components/ui";
import { useMembers, useWorkFilters } from "../components/filters";
import { ScreenThumb } from "../components/ScreenThumb";

const lastWorkday = () => { let d = TODAY; while (isWeekend(d)) d = addDays(d, -1); return d; };

function SettingsModal({ onClose }: { onClose: () => void }) {
  const { rules, setRules, toast } = useStore();
  const [interval, setIntervalMin] = useState(String(rules.intervalMin));
  const [blur, setBlur] = useState<"on" | "off">(rules.blur ? "on" : "off");
  return (
    <Modal title="Screenshot settings" onClose={onClose}>
      <Field label="Take a screenshot every">
        <select className="select" value={interval} onChange={(e) => setIntervalMin(e.target.value)}>
          {[1, 5, 10, 15, 30].map((n) => <option key={n} value={n}>{n} min</option>)}
        </select>
      </Field>
      <div><span className="eyebrow" style={{ display: "block", marginBottom: 8 }}>Blur screenshots</span><Seg value={blur} onChange={setBlur} options={[["off", "No blur"], ["on", "Blur"]]} /></div>
      <p className="small muted">Company default. A project can override blur on the Projects page. In the real product a change applies to new screenshots only; this prototype redraws its samples.</p>
      <button className="btn btn--red btn--block" onClick={() => { setRules({ intervalMin: Number(interval), blur: blur === "on" }); toast("Screenshot settings saved"); onClose(); }}>Save settings</button>
    </Modal>
  );
}

const PAGE = 5; // people per page, so a full team does not load hundreds of images at once

export function Screenshots() {
  const { rules, projects, entries } = useStore();
  const members = useMembers();
  const work = useWorkFilters();
  const [date, setDate] = useState(lastWorkday);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<{ userId: string; i: number } | null>(null);
  const [settings, setSettings] = useState(false);

  const shotsOf = (id: string): Shot[] => shotsFor(id, date, rules, projects).filter(work.matches);
  const minutes = (id: string, kinds: string[]) => entries(id, date).filter((e) => kinds.includes(e.kind) && work.matches(e)).reduce((a, e) => a + e.end - e.start, 0);
  const sum = (kinds: string[]) => members.ids.reduce((a, id) => a + minutes(id, kinds), 0);
  const withShots = members.ids.filter((id) => shotsOf(id).length > 0);
  const pages = Math.max(1, Math.ceil(withShots.length / PAGE));
  const current = Math.min(page, pages - 1);
  const openShots = open ? shotsOf(open.userId) : [];
  const shot = open ? openShots[open.i] : undefined;

  return (
    <main className="page">
      <PageHead title="Screenshots" intro={`One every ${rules.intervalMin} min while the timer runs. ${rules.blur ? "Blurred by default." : "Not blurred by default."} Manual time has no screenshots.`}
        actions={members.all ? <button className="btn" onClick={() => setSettings(true)}><Settings2 /> Settings</button> : undefined} />
      <div className="toolbar">{members.filter}{work.filters}<DateNav date={date} onChange={(d) => { setDate(d); setPage(0); }} /></div>
      <div className="totals">
        <div><span className="eyebrow">Worked</span><b>{hm(sum(["tracked", "manual"]))}</b></div>
        <div><span className="eyebrow">Tracked</span><b>{hm(sum(["tracked"]))}</b></div>
        <div><span className="eyebrow">Manually added</span><b>{hm(sum(["manual"]))}</b></div>
        <div><span className="eyebrow">Screenshots</span><b>{members.ids.reduce((a, id) => a + shotsOf(id).length, 0)}</b></div>
      </div>

      {withShots.length === 0 && <section className="panel"><p className="empty muted">No screenshots match these filters.</p></section>}
      {withShots.slice(current * PAGE, current * PAGE + PAGE).map((id) => {
        const shots = shotsOf(id);
        return (
          <section key={id} style={{ marginBottom: 30 }}>
            {members.all && <h2 className="h2" style={{ fontSize: 18 }}>{userOf(id).name} <span className="small muted mono">{hm(minutes(id, ["tracked", "manual"]))}</span></h2>}
            {[...new Set(shots.map((s) => Math.floor(s.minute / 60)))].map((h) => (
              <div key={h}>
                <div className="hour"><b>{pad(h)}:00 – {pad(h + 1)}:00</b></div>
                <div className="shots">
                  {shots.map((s, i) => Math.floor(s.minute / 60) !== h ? null : (
                    <button key={s.id} className="shot" onClick={() => setOpen({ userId: id, i })}>
                      <ScreenThumb shot={s} />
                      <div className="shot__meta"><b><span style={{ color: "var(--ink)" }}>{clock(s.minute)}</span></b><span>{taskName(projects, s.projectId, s.taskId)}</span></div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>
        );
      })}
      {pages > 1 && (
        <div className="row" style={{ justifyContent: "center" }}>
          <button className="btn btn--sm" disabled={current === 0} onClick={() => { setPage(current - 1); window.scrollTo(0, 0); }}><ChevronLeft /> Previous</button>
          <span className="small muted">People {current * PAGE + 1}–{Math.min(withShots.length, (current + 1) * PAGE)} of {withShots.length}</span>
          <button className="btn btn--sm" disabled={current === pages - 1} onClick={() => { setPage(current + 1); window.scrollTo(0, 0); }}>Next <ChevronRight /></button>
        </div>
      )}

      {open && shot && (
        <Modal title={`${userOf(open.userId).name} · ${clock(shot.minute)}`} onClose={() => setOpen(null)} wide>
          <ScreenThumb shot={shot} large />
          <div className="row">
            <button className="btn btn--sm" disabled={open.i === 0} onClick={() => setOpen({ ...open, i: open.i - 1 })}><ChevronLeft /> Previous</button>
            <span className="small muted">{projects.find((p) => p.id === shot.projectId)?.name} · {taskName(projects, shot.projectId, shot.taskId)} · {shot.app}</span>
            <button className="btn btn--sm" disabled={open.i === openShots.length - 1} onClick={() => setOpen({ ...open, i: open.i + 1 })}>Next <ChevronRight /></button>
          </div>
        </Modal>
      )}
      {settings && <SettingsModal onClose={() => setSettings(false)} />}
    </main>
  );
}
