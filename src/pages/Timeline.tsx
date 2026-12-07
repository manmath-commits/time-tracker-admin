import { useState } from "react";
import { TODAY, clock, hm, userOf } from "../lib/data";
import { useStore } from "../lib/store";
import { Axis, Chip, DateNav, Lane, LaneLegend, PageHead, Person, taskName } from "../components/ui";
import { useMembers, useWorkFilters } from "../components/filters";
import { ExportMenu } from "../components/export";

export function Timeline() {
  const { me, visibleEntries: entries, projects } = useStore();
  const members = useMembers();
  const work = useWorkFilters(true);
  const [date, setDate] = useState(TODAY);
  const [picked, setPicked] = useState(me!.id);
  const userId = members.ids.includes(picked) ? picked : members.ids[0];

  const filtered = (id: string) => entries(id, date).filter(work.matches);
  const total = (id: string) => filtered(id).reduce((a, e) => a + (e.kind === "pending" ? 0 : e.end - e.start), 0);
  const requested = (id: string) => filtered(id).reduce((a, e) => a + (e.kind === "pending" ? e.end - e.start : 0), 0);
  const list = filtered(userId);
  const method = { tracked: "Tracker", manual: "Manual (approved)", pending: "Requested (not approved)" };
  const exportRows = () => [["Member", "Date", "From", "To", "Project", "Task", "Method", "Total"],
    ...members.ids.flatMap((id) => filtered(id).map((e) => [userOf(id).name, date, clock(e.start), clock(e.end), projects.find((p) => p.id === e.projectId)?.name ?? "", taskName(projects, e.projectId, e.taskId), method[e.kind], hm(e.end - e.start)]))];

  return (
    <main className="page">
      <PageHead title="Timeline" intro={members.all ? `One day at a glance. Select a person to see their entries.${me!.role === "pm" ? " For other people you see time on your projects only." : ""}` : "Your day at a glance. Change the date to see another day."} actions={<ExportMenu name={`timeline-${date}`} title={`Timeline ${date}`} rows={exportRows} />} />
      <div className="toolbar">{members.filter}{work.filters}<DateNav date={date} onChange={setDate} /></div>

      <section className="panel">
        <div className="scroll">
          <div className="tlrow" style={{ borderBottom: "1px solid var(--ink)" }}><span className="eyebrow">Member</span><Axis /><span className="eyebrow">Total</span></div>
          {members.ids.map((id) => (
            <button key={id} className={`tlrow${members.all && id === userId ? " on" : ""}`} onClick={() => setPicked(id)}>
              <Person id={id} />
              <Lane entries={filtered(id)} />
              <span className="mono">{hm(total(id))}{requested(id) > 0 && <span className="requested">+{hm(requested(id))} req.</span>}</span>
            </button>
          ))}
        </div>
        <div style={{ padding: "0 18px 14px" }}><LaneLegend /></div>
      </section>

      <section className="panel">
        <div className="panel__head"><h2 className="h2">Entries · {userOf(userId).name}</h2><span className="mono small">{hm(total(userId))}</span></div>
        {list.length === 0 ? <p className="empty muted">{work.active ? "Nothing matches these filters." : "Nothing recorded on this day."}</p> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Time</th><th>Project</th><th>Task</th><th>Method</th><th className="num">Total</th></tr></thead>
              <tbody>
                {list.map((e) => (
                  <tr key={`${e.kind}-${e.start}`}>
                    <td className="mono">{clock(e.start)}–{clock(e.end)}</td>
                    <td><Chip p={projects.find((p) => p.id === e.projectId)} /></td>
                    <td>{taskName(projects, e.projectId, e.taskId)}</td>
                    <td>{e.kind === "tracked" ? <span className="badge">Tracker</span> : <span className={`badge ${e.kind === "manual" ? "manual" : "pending"}`}>{e.kind === "manual" ? "Manual · approved" : "Requested · not approved"}</span>}</td>
                    <td className="num">{hm(e.end - e.start)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
