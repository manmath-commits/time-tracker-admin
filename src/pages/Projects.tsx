import { useState } from "react";
import { Pencil, Plus, Search, Users } from "lucide-react";
import { userOf, users, type Project, type Task } from "../lib/data";
import { useStore } from "../lib/store";
import { Chip, Field, Modal, PageHead } from "../components/ui";

const everyone = users.map((u) => u.id);

function Assigned({ ids }: { ids: string[] }) {
  if (ids.length === 0) return <span className="small muted">Nobody yet</span>;
  if (ids.length === users.length) return <span className="small">Everyone</span>;
  return <span className="avatars" style={{ justifyContent: "flex-end" }}>{ids.map((id) => <span key={id} className="avatar sm" title={userOf(id).name}>{userOf(id).initials}</span>)}</span>;
}

// "some" shows a dash: the person is on some of the project's tasks only.
type Tick = "all" | "some" | "none";
function Check({ state, label, note, onChange }: { state: Tick; label: string; note?: string; onChange: (on: boolean) => void }) {
  return (
    <label className={`check${state === "all" ? " on" : ""}`}>
      <input type="checkbox" checked={state === "all"} ref={(el) => { if (el) el.indeterminate = state === "some"; }} onChange={(e) => onChange(e.target.checked)} />
      {label}{note && <span className="small muted"> · {note}</span>}
    </label>
  );
}

function People({ states, onChange }: { states: Record<string, Tick>; onChange: (next: Record<string, Tick>) => void }) {
  const count = everyone.filter((id) => states[id] === "all").length;
  const all: Tick = count === users.length ? "all" : everyone.every((id) => states[id] === "none") ? "none" : "some";
  return (
    <>
      <div className="checkall">
        <Check state={all} label="Select all" onChange={(on) => onChange(Object.fromEntries(everyone.map((id) => [id, on ? "all" : "none"])))} />
        <span className="small muted">{count} of {users.length} selected</span>
      </div>
      <div className="checks">
        {users.map((u) => <Check key={u.id} state={states[u.id]} label={u.name} note={states[u.id] === "some" ? "some tasks" : undefined} onChange={(on) => onChange({ ...states, [u.id]: on ? "all" : "none" })} />)}
      </div>
    </>
  );
}

// Add a task, or edit one: its name and who can track it. A new task starts with everyone selected.
function TaskModal({ project, task, onClose }: { project: Project; task?: Task; onClose: () => void }) {
  const { addTask, updateTask, toast } = useStore();
  const [name, setName] = useState(task?.name ?? "");
  const [states, setStates] = useState<Record<string, Tick>>(() => Object.fromEntries(everyone.map((id) => [id, !task || task.assignees.includes(id) ? "all" : "none"])));
  const taken = project.tasks.some((t) => t.id !== task?.id && t.name.toLowerCase() === name.trim().toLowerCase());
  return (
    <Modal title={`${task ? "Edit task" : "Add task"} · ${project.name}`} onClose={onClose}>
      <form style={{ display: "grid", gap: 14 }} onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || taken) return;
        const who = everyone.filter((id) => states[id] === "all");
        if (task) updateTask(project.id, task.id, name.trim(), who); else addTask(project.id, name.trim(), who);
        toast(task ? "Task updated" : "Task added");
        onClose();
      }}>
        <Field label="Task name"><input className="input" autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Help with client demo" /></Field>
        {taken && <p className="error" role="alert">There is already a task with that name here.</p>}
        <People states={states} onChange={setStates} />
        <button className="btn btn--red btn--block" type="submit" disabled={!name.trim() || taken}>{task ? "Save changes" : "Add task"}</button>
      </form>
    </Modal>
  );
}

// People on every task of one project at once. A person left on "some tasks" is not changed.
function ProjectModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const { assignAll, toast } = useStore();
  const [states, setStates] = useState<Record<string, Tick>>(() => Object.fromEntries(everyone.map((id) => {
    const on = project.tasks.filter((t) => t.assignees.includes(id)).length;
    return [id, on === 0 ? "none" : on === project.tasks.length ? "all" : "some"];
  })));
  return (
    <Modal title={`Update people · ${project.name}`} onClose={onClose}>
      <p className="small muted">Ticked people get every task here; unticked people are removed from all of them.</p>
      <People states={states} onChange={setStates} />
      <button className="btn btn--red btn--block" onClick={() => {
        assignAll(project.id, everyone.filter((id) => states[id] === "all"), everyone.filter((id) => states[id] === "none"));
        toast(`Saved for all tasks in ${project.name}`);
        onClose();
      }}>Save</button>
    </Modal>
  );
}

type Open = { kind: "people"; projectId: string } | { kind: "task"; projectId: string; taskId?: string };

export function Projects() {
  const { me, projects, setBlur } = useStore();
  const admin = me!.role === "admin";
  const [open, setOpen] = useState<Open | null>(null);
  const company = projects.find((p) => p.isCompany)!;
  const target = open ? projects.find((p) => p.id === open.projectId) : undefined;

  // A match on the project name shows all its tasks; otherwise only the matching tasks are listed.
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const tasksShown = (p: Project) => (!q || p.name.toLowerCase().includes(q) ? p.tasks : p.tasks.filter((t) => t.name.toLowerCase().includes(q)));
  const shown = (p: Project) => !q || p.name.toLowerCase().includes(q) || tasksShown(p).length > 0;
  const others = projects.filter((p) => !p.isCompany && shown(p));

  const panel = (p: Project) => (
    <section key={p.id} className="panel proj">
      <div className="panel__head">
        <span className="h2"><Chip p={p} /></span>
        <span className="actions" style={{ alignItems: "center" }}>
          {admin && (
            <select className="select" style={{ width: 200, height: 30 }} aria-label={`Screenshot blur for ${p.name}`} value={p.blur} onChange={(e) => setBlur(p.id, e.target.value as Project["blur"])}>
              <option value="default">Blur: company default</option><option value="on">Blur: on</option><option value="off">Blur: off</option>
            </select>
          )}
          <button className="btn btn--sm" onClick={() => setOpen({ kind: "task", projectId: p.id })}><Plus /> Add task</button>
          {p.tasks.length > 0 && <button className="btn btn--sm" onClick={() => setOpen({ kind: "people", projectId: p.id })}><Users /> Update people</button>}
        </span>
      </div>
      {p.tasks.length === 0 ? <p className="small muted empty-row">No tasks yet. Use Add task to create the first one.</p> : (
        <table>
          <thead><tr><th>Task</th><th style={{ textAlign: "right" }}>Assigned to</th><th /></tr></thead>
          <tbody>
            {tasksShown(p).map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td style={{ textAlign: "right" }}><Assigned ids={t.assignees} /></td>
                <td style={{ width: 110, textAlign: "right" }}><button className="btn btn--sm btn--ghost" aria-label={`Edit ${t.name}`} onClick={() => setOpen({ kind: "task", projectId: p.id, taskId: t.id })}><Pencil /> Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );

  return (
    <main className="page">
      <PageHead title="Projects & Tasks" intro="Add a task, choose who can track it, and change that at any time. Projects come from the company platform." />

      <label className="search">
        <Search />
        <input className="input" type="search" aria-label="Search projects and tasks" placeholder="Search projects or tasks" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>

      {shown(company) && (
        <>
          <h2 className="section">{company.name} <span className="small muted">Company folder</span></h2>
          {panel(company)}
        </>
      )}

      {others.length > 0 && (
        <>
          <h2 className="section">Projects <span className="small muted">Each starts with four default tasks</span></h2>
          {others.map(panel)}
        </>
      )}

      {!shown(company) && others.length === 0 && <p className="muted" role="status">No project or task matches "{query.trim()}".</p>}

      {open?.kind === "people" && target && <ProjectModal project={target} onClose={() => setOpen(null)} />}
      {open?.kind === "task" && target && <TaskModal project={target} task={target.tasks.find((t) => t.id === open.taskId)} onClose={() => setOpen(null)} />}
    </main>
  );
}
