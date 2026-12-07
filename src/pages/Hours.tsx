import { useState } from "react";
import { TODAY, dateOf, fmtDate, hm, isWeekend, userOf } from "../lib/data";
import { useStore } from "../lib/store";
import { PageHead, Person } from "../components/ui";
import { ExportMenu } from "../components/export";
import { DateRange, preset, rangeDays, useMembers, useWorkFilters } from "../components/filters";

export function Hours() {
  const { me, visibleEntries: entries } = useStore();
  const members = useMembers();
  const work = useWorkFilters(true);
  const [range, setRange] = useState(() => preset("This month"));
  const [withEmpty, setWithEmpty] = useState(false);
  const days = rangeDays(range);

  // pending manual time is never counted
  const cell = (id: string, d: string) => (d > TODAY ? 0 : entries(id, d).filter((e) => e.kind !== "pending" && work.matches(e)).reduce((a, e) => a + e.end - e.start, 0));
  const sum = (id: string) => days.reduce((a, d) => a + cell(id, d), 0);
  const single = members.ids.length === 1 ? members.ids[0] : null;
  const rows = members.ids.filter((id) => withEmpty || sum(id) > 0);
  const total = members.ids.reduce((a, id) => a + sum(id), 0);
  const worked = single ? days.filter((d) => cell(single, d) > 0).length : 0;

  const exportRows = () => [["Member", ...days, "Total"], ...rows.map((id) => [userOf(id).name, ...days.map((d) => hm(cell(id, d))), hm(sum(id))])];

  return (
    <main className="page">
      <PageHead title="Tracked hours" intro={`Hours per calendar day and the total for the period. Approved manual time is included; pending time is not.${me!.role === "pm" ? " For other people you see time on your projects only." : ""}`}
        actions={<ExportMenu name={`tracked-hours-${range.from}-to-${range.to}`} title={`Tracked hours ${range.from} to ${range.to}`} rows={exportRows} />} />
      <div className="toolbar">
        {members.filter}
        {work.filters}
        <DateRange value={range} onChange={setRange} />
        {!single && <label className="tick"><input type="checkbox" checked={withEmpty} onChange={(e) => setWithEmpty(e.target.checked)} /> Include members with no time</label>}
      </div>

      {single ? (
        <>
          {members.all && <p className="h2" style={{ marginBottom: 14 }}>{userOf(single).name}</p>}
          <div className="totals">
            <div><span className="eyebrow">Period total</span><b>{hm(total)}</b></div>
            <div><span className="eyebrow">Days worked</span><b>{worked}</b></div>
            <div><span className="eyebrow">Average per day</span><b>{hm(worked ? total / worked : 0)}</b></div>
          </div>
          <div className="cal">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="head eyebrow">{d}</div>)}
            {Array.from({ length: days.length ? (dateOf(days[0]).getDay() + 6) % 7 : 0 }, (_, i) => <div key={`l${i}`} className="off" />)}
            {days.map((d) => {
              const t = cell(single, d);
              return (
                <div key={d} className={`${isWeekend(d) ? "off" : ""}${d === TODAY ? " today" : ""}`}>
                  <small>{fmtDate(d, { day: "numeric", month: "short" })}</small>
                  {d <= TODAY && <b style={{ color: t ? undefined : "var(--ink-3)" }}>{t ? hm(t) : "—"}</b>}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <section className="panel">
          {rows.length === 0 ? <p className="empty muted">No time matches these filters.</p> : (
            <div className="scroll">
              <table className="matrix">
                <thead>
                  <tr><th className="who">Member</th>{days.map((d) => <th key={d} className={isWeekend(d) ? "off" : ""}>{fmtDate(d, { weekday: "short" })}<br />{fmtDate(d, { day: "numeric", month: "short" })}</th>)}<th className="sum">Total</th></tr>
                </thead>
                <tbody>
                  {rows.map((id) => (
                    <tr key={id} className="link" onClick={() => members.setSelected([id])}>
                      <td className="who"><Person id={id} /></td>
                      {days.map((d) => { const t = cell(id, d); return <td key={d} className={isWeekend(d) ? "off" : ""}>{t ? hm(t) : "—"}</td>; })}
                      <td className="sum">{hm(sum(id))}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr><td className="who">Total</td>{days.map((d) => <td key={d}>{hm(rows.reduce((a, id) => a + cell(id, d), 0))}</td>)}<td className="sum">{hm(total)}</td></tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
