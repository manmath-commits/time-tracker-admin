import { useState } from "react";
import { TODAY, canTrack, clock, userOf, type Project, type User } from "../lib/data";
import { canDeleteEntry, seesOthers, useStore, visiblePeople, type Entry } from "../lib/store";
import { Trash2 } from "lucide-react";
import { DateNav, PageHead } from "../components/ui";
import { useWorkFilters } from "../components/filters";

// The projects and tasks an entry can be moved to: only those assigned to the person whose time it is,
// whoever is making the change.
function choicesFor(projects: Project[], owner: User): Project[] {
  return projects
    .map((p) => ({ ...p, tasks: p.tasks.filter((t) => canTrack(t, owner.id)) }))
    .filter((p) => p.tasks.length);
}

// "1h 24m", the way totals are written in the Time editor
const span = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, "0")}m`;

export function TimeEditor() {
  const { me, projects, visibleEntries, moveEntry, deleteEntry, toast } = useStore();
  const people = seesOthers(me!) ? visiblePeople(me!, projects) : [me!];
  const [date, setDate] = useState(TODAY);
  const [picked, setPicked] = useState(me!.id);
  const userId = people.some((u) => u.id === picked) ? picked : people[0].id;

  const work = useWorkFilters(true); // Project, Task and Method
  const day = visibleEntries(userId, date);
  const list = day.filter(work.matches);
  const total = list.reduce((a, e) => a + (e.kind === "pending" ? 0 : e.end - e.start), 0);
  const choices = choicesFor(projects, userOf(userId));

  const move = (e: Entry, projectId: string, taskId: string) => {
    moveEntry(userId, date, e, projectId, taskId);
    toast(`${clock(e.start)}–${clock(e.end)} moved`);
  };

  const remove = (e: Entry) => {
    if (!window.confirm(`Delete the ${clock(e.start)}–${clock(e.end)} entry of ${userOf(userId).name}? Its time will no longer count. This cannot be undone.`)) return;
    deleteEntry(userId, date, e);
    toast("Entry deleted");
  };
  const mayDelete = seesOthers(me!);

  return (
    <main className="page">
      <PageHead title="Time editor" intro="Change the project or task of tracked time. The start and end times cannot be changed." />
      <div className="toolbar">
        {people.length > 1 && (
          <select className="select te-user" aria-label="User" value={userId} onChange={(e) => setPicked(e.target.value)}>
            {people.map((u) => <option key={u.id} value={u.id}>User: {u.name}</option>)}
          </select>
        )}
        {work.filters}
        <DateNav date={date} onChange={setDate} />
      </div>

      <section className="panel">
        <div className="panel__head"><h2 className="h2">{userOf(userId).name}</h2></div>
        {list.length === 0 ? <p className="empty muted">{day.length ? "Nothing matches these filters." : "Nothing recorded on this day."}</p> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Method</th><th>Time</th><th>Project</th><th>Task</th><th className="num">Total</th>{mayDelete && <th aria-label="Delete" />}</tr></thead>
              <tbody>
                {list.map((e) => {
                  const current = projects.find((p) => p.id === e.projectId);
                  // the current project and task stay listed, even when they could not be picked again
                  const options = current && !choices.some((p) => p.id === current.id) ? [current, ...choices] : choices;
                  const offered = options.find((p) => p.id === e.projectId)?.tasks ?? [];
                  const tasks = offered.some((t) => t.id === e.taskId) ? offered : [...(current?.tasks.filter((t) => t.id === e.taskId) ?? []), ...offered];
                  const locked = e.kind === "pending";
                  const when = `${clock(e.start)} to ${clock(e.end)}`;
                  return (
                    <tr key={`${e.kind}-${e.start}`}>
                      <td>{e.kind === "tracked" ? <span className="badge">Tracker</span> : <span className={`badge ${e.kind}`}>{e.kind === "manual" ? "Manual" : "Requested"}</span>}
                        {e.movedBy && <span className="small muted" style={{ display: "block" }}>Changed by {userOf(e.movedBy).name}</span>}</td>
                      <td><span className="timebox">{clock(e.start)}</span> – <span className="timebox">{clock(e.end)}</span></td>
                      <td>
                        <select className="select" aria-label={`Project, ${when}`} value={e.projectId} disabled={locked}
                          onChange={(ev) => { const p = options.find((x) => x.id === ev.target.value)!; move(e, p.id, p.tasks[0].id); }}>
                          {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </td>
                      <td>
                        <select className="select" aria-label={`Task, ${when}`} value={e.taskId} disabled={locked} onChange={(ev) => move(e, e.projectId, ev.target.value)}>
                          {tasks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      </td>
                      <td className="num">{span(e.end - e.start)}</td>
                      {mayDelete && (
                        <td>{!locked && canDeleteEntry(me!, userId, e.projectId, projects) && (
                          <button type="button" className="btn btn--sm" aria-label={`Delete entry, ${when}`} onClick={() => remove(e)}><Trash2 size={14} /></button>
                        )}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="totalbar">Total Time: <b>{span(total)}</b></p>
      </section>
    </main>
  );
}
