import { useState } from "react";
import { Settings2 } from "lucide-react";
import { TODAY, clock, fmtDate, hm, userOf } from "../lib/data";
import { DAY_LABEL, managesSettings, useStore, type DayStatus } from "../lib/store";
import { Field, Modal, PageHead, Person } from "../components/ui";
import { ExportMenu } from "../components/export";
import { DateRange, FilterMenu, preset, rangeDays, useMembers } from "../components/filters";

function RulesModal({ onClose }: { onClose: () => void }) {
  const { rules, setRules, toast } = useStore();
  const [full, setFull] = useState(String(rules.fullH));
  const [early, setEarly] = useState(String(rules.earlyH));
  const [half, setHalf] = useState(String(rules.halfH));
  const f = Number(full), e = Number(early), h = Number(half);
  const error = !(h > 0 && h < e && e <= f && f <= 24) ? "Hours must go up in order: half day, then early leave, then full day (24 at most)." : "";
  const row = (label: string, value: string, set: (v: string) => void) => (
    <Field label={label}><input className="input" type="number" step="0.25" min="0" max="24" value={value} onChange={(ev) => set(ev.target.value)} /></Field>
  );
  return (
    <Modal title="Attendance rules" onClose={onClose}>
      {row("Full day from (hours)", full, setFull)}
      {row("Early leave from (hours)", early, setEarly)}
      {row("Half day from (hours)", half, setHalf)}
      {error ? <p className="error" role="alert">{error}</p> : (
        <p className="small muted">{f}h or more is a full day · {e}h to under {f}h is early leave · {h}h to under {e}h is a half day · less than {h}h is below half day.</p>
      )}
      <button className="btn btn--red btn--block" disabled={!!error} onClick={() => { setRules({ fullH: f, earlyH: e, halfH: h }); toast("Attendance rules saved"); onClose(); }}>Save rules</button>
    </Modal>
  );
}

const STATUSES: DayStatus[] = ["full", "early", "half", "short", "absent", "progress", "weekend"];

export function Attendance() {
  const { me, entries, totalMin, dayStatus, rules } = useStore();
  const members = useMembers();
  // people who see everyone start on today; everyone else starts on their month
  const [range, setRange] = useState(() => preset(members.all ? "Today" : "This month"));
  const [status, setStatus] = useState<string[]>([]);
  const [settings, setSettings] = useState(false);

  const all = rangeDays(range).filter((d) => d <= TODAY).reverse().flatMap((date) => members.ids.map((id) => {
    const counted = entries(id, date).filter((x) => x.kind !== "pending");
    const s = dayStatus(id, date);
    return {
      id, date, status: s,
      start: counted.length ? clock(counted[0].start) : "—",
      end: counted.length && s !== "progress" ? clock(Math.max(...counted.map((x) => x.end))) : "—",
      total: counted.length ? hm(totalMin(id, date)) : "—",
    };
  }));
  const rows = all.filter((r) => !status.length || status.includes(r.status));
  const count = (s: DayStatus) => all.filter((r) => r.status === s).length;

  return (
    <main className="page">
      <PageHead title="Attendance" intro={`Start, end and total worked time. Full day from ${rules.fullH}h, early leave from ${rules.earlyH}h, half day from ${rules.halfH}h. Weekends are skipped according to each person's platform role.`}
        actions={<>
          <ExportMenu name={`attendance-${range.from}-to-${range.to}`} title={`Attendance ${range.from} to ${range.to}`} rows={() => [["Member", "Date", "Start", "End", "Total", "Status"], ...rows.map((r) => [userOf(r.id).name, r.date, r.start, r.end, r.total, DAY_LABEL[r.status]])]} />
          {managesSettings(me!) && <button className="btn" onClick={() => setSettings(true)}><Settings2 /> Rules</button>}
        </>} />
      <div className="toolbar">
        {members.filter}
        <FilterMenu label="Status" options={STATUSES.map((s) => ({ value: s, label: DAY_LABEL[s] }))} selected={status} onChange={setStatus} />
        <DateRange value={range} onChange={setRange} />
      </div>
      <div className="totals">
        <div><span className="eyebrow">Full days</span><b>{count("full")}</b></div>
        <div><span className="eyebrow">Early leave</span><b>{count("early")}</b></div>
        <div><span className="eyebrow">Half days</span><b>{count("half")}</b></div>
        <div><span className="eyebrow">Below half</span><b>{count("short")}</b></div>
        <div><span className="eyebrow">Absent</span><b>{count("absent")}</b></div>
      </div>

      <section className="panel">
        {rows.length === 0 ? <p className="empty muted">No records match these filters.</p> : (
          <div className="scroll">
            <table>
              <thead><tr>{members.all && <th>Member</th>}<th>Date</th><th className="num">Start</th><th className="num">End</th><th className="num">Total time</th><th>Status</th></tr></thead>
              <tbody>
                {rows.slice(0, 300).map((r) => (
                  <tr key={`${r.id}${r.date}`}>
                    {members.all && <td><Person id={r.id} /></td>}
                    <td>{fmtDate(r.date)}</td>
                    <td className="num">{r.start}</td><td className="num">{r.end}</td><td className="num"><b>{r.total}</b></td>
                    <td><span className={`badge ${r.status}`}>{DAY_LABEL[r.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 300 && <p className="panel__body small muted">Showing the latest 300 of {rows.length}. Export has them all.</p>}
          </div>
        )}
      </section>
      {settings && <RulesModal onClose={() => setSettings(false)} />}
    </main>
  );
}
