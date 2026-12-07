import { useState } from "react";
import { Pencil, Plus, UserPlus } from "lucide-react";
import { userOf, users, type Project, type Task } from "../lib/data";
import { useStore } from "../lib/store";
import { Chip, Field, Modal, PageHead, Seg } from "../components/ui";

const Avatars = ({ ids }: { ids: string[] }) => (ids.length === 0 ? <span className="small muted">Nobody yet</span> : (
  <span className="avatars" style={{ justifyContent: "flex-end" }}>{ids.map((id) => <span key={id} className="avatar sm" title={userOf(id).name}>{userOf(id).initials}</span>)}</span>
));

function Check({ on, label, note, onChange }: { on: boolean; label: string; note?: string; onChange: (v: boolean) => void }) {
  return (
    <label className={`check${on ? " on" : ""}`}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />{label}{note && <span className="small muted"> · {note}</span>}
    </label>
  );
}

// An FMS has no tasks, so people are assigned to the FMS itself.
function FmsModal({ company, fms, onClose }: { company: Project; fms: Task; onClose: () => void }) {
  const { setAssignees, toast } = useStore();
  const [who, setWho] = useState(fms.assignees);
  return (
    <Modal title={`Assign · ${fms.name}`} onClose={onClose}>
      <div className="checks">
        {users.map((u) => <Check key={u.id} on={who.includes(u.id)} label={u.name} onChange={(v) => setWho((w) => (v ? [...w, u.id] : w.filter((x) => x !== u.id)))} />)}
      </div>
      <button className="btn btn--red btn--block" onClick={() => { setAssignees(company.id, fms.id, who); toast("Assignment saved"); onClose(); }}>Save</button>
    </Modal>
  );
}

// One person at a time: the whole project, or selected tasks only.
function AssignModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const { setAccess, toast } = useStore();
  const team = project.team ?? [];
  const people = [...users].sort((a, b) => Number(team.includes(b.id)) - Number(team.includes(a.id)));
  const tasksOf = (id: string) => project.tasks.filter((t) => t.assignees.includes(id)).map((t) => t.id);
  const [userId, setUserId] = useState(people[0].id);
  const [mode, setMode] = useState<"whole" | "some">(project.members.includes(people[0].id) ? "whole" : "some");
  const [picked, setPicked] = useState(tasksOf(people[0].id));
  const choose = (id: string) => { setUserId(id); setMode(project.members.includes(id) ? "whole" : "some"); setPicked(tasksOf(id)); };
  return (
    <Modal title={`Assign · ${project.name}`} onClose={onClose}>
      <Field label="Person">
        <select className="select" value={userId} onChange={(e) => choose(e.target.value)}>
          {people.map((u) => <option key={u.id} value={u.id}>{u.name}{team.includes(u.id) ? " (team)" : ""}</option>)}
        </select>
      </Field>
      <Seg value={mode} onChange={setMode} options={[["whole", "Whole project"], ["some", "Selected tasks"]]} />
      {mode === "whole" ? <p className="small muted">Sees every task in this project, including tasks added later.</p> : (
        <>
          <div className="checks">
            {project.tasks.map((t) => <Check key={t.id} on={picked.includes(t.id)} label={t.name} onChange={(v) => setPicked((p) => (v ? [...p, t.id] : p.filter((x) => x !== t.id)))} />)}
          </div>
          <p className="small muted">Sees only the ticked tasks. Untick all to remove this person from the project.</p>
        </>
      )}
      <button className="btn btn--red btn--block" onClick={() => { setAccess(project.id, userId, mode === "whole", picked); toast(`Saved for ${userOf(userId).name}`); onClose(); }}>Save</button>
    </Modal>
  );
}

function TaskModal({ project, task, onClose }: { project: Project; task?: Task; onClose: () => void }) {
  const { addTask, renameTask, toast } = useStore();
  const [name, setName] = useState(task?.name ?? "");
  const taken = project.tasks.some((t) => t.id !== task?.id && t.name.toLowerCase() === name.trim().toLowerCase());
  return (
    <Modal title={`${task ? "Rename task" : "Add task"} · ${project.name}`} onClose={onClose}>
      <form style={{ display: "grid", gap: 14 }} onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || taken) return;
        if (task) renameTask(project.id, task.id, name.trim()); else addTask(project.id, name.trim());
        toast(task ? "Task renamed" : "Task added");
        onClose();
      }}>
        <Field label="Task name"><input className="input" autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Help with client demo" /></Field>
        {taken && <p className="error" role="alert">This project already has a task with that name.</p>}
        <button className="btn btn--red btn--block" type="submit" disabled={!name.trim() || taken}>{task ? "Save name" : "Add task"}</button>
      </form>
    </Modal>
  );
}

type Open = { kind: "fms"; taskId: string } | { kind: "assign"; projectId: string } | { kind: "task"; projectId: string; taskId?: string };

export function Projects() {
  const { me, projects, setBlur } = useStore();
  const admin = me!.role === "admin";
  const [open, setOpen] = useState<Open | null>(null);
  const company = projects.find((p) => p.isCompany)!;
  const target = open && open.kind !== "fms" ? projects.find((p) => p.id === open.projectId) : undefined;
  const fms = open?.kind === "fms" ? company.tasks.find((t) => t.id === open.taskId) : undefined;

  const blur = (p: Project) => admin && (
    <select className="select" style={{ width: 200, height: 30 }} aria-label={`Screenshot blur for ${p.name}`} value={p.blur} onChange={(e) => setBlur(p.id, e.target.value as Project["blur"])}>
      <option value="default">Blur: company default</option><option value="on">Blur: on</option><option value="off">Blur: off</option>
    </select>
  );

  return (
    <main className="page">
      <PageHead title="Projects & Tasks" intro="FMS and projects come from the company platform. Time for an FMS is tracked on the FMS itself; project time is tracked on its tasks." />

      <h2 className="section">{company.name} <span className="small muted">Company folder · FMS</span></h2>
      <section className="panel">
        <div className="panel__head"><span className="h2"><Chip p={company} /></span>{blur(company)}</div>
        <table>
          <tbody>
            {company.tasks.map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td style={{ textAlign: "right" }}><Avatars ids={t.assignees} /></td>
                <td style={{ width: 110, textAlign: "right" }}><button className="btn btn--sm btn--ghost" aria-label={`Assign ${t.name}`} onClick={() => setOpen({ kind: "fms", taskId: t.id })}><UserPlus /> Assign</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <h2 className="section">Projects <span className="small muted">Each starts with four default tasks</span></h2>
      {projects.filter((p) => !p.isCompany).map((p) => (
        <section key={p.id} className="panel proj">
          <div className="panel__head">
            <span className="h2"><Chip p={p} /></span>
            <span className="actions" style={{ alignItems: "center" }}>
              {blur(p)}
              <button className="btn btn--sm" onClick={() => setOpen({ kind: "task", projectId: p.id })}><Plus /> Add task</button>
              <button className="btn btn--sm" onClick={() => setOpen({ kind: "assign", projectId: p.id })}><UserPlus /> Assign</button>
            </span>
          </div>
          <div className="whole"><span className="small muted">Whole project</span><Avatars ids={p.members} /></div>
          <table>
            <thead><tr><th>Task</th><th style={{ textAlign: "right" }}>Given this task only</th><th /></tr></thead>
            <tbody>
              {p.tasks.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td style={{ textAlign: "right" }}>{t.assignees.length ? <Avatars ids={t.assignees} /> : <span className="small muted">—</span>}</td>
                  <td style={{ width: 110, textAlign: "right" }}><button className="btn btn--sm btn--ghost" aria-label={`Rename ${t.name}`} onClick={() => setOpen({ kind: "task", projectId: p.id, taskId: t.id })}><Pencil /> Rename</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      {fms && <FmsModal company={company} fms={fms} onClose={() => setOpen(null)} />}
      {open?.kind === "assign" && target && <AssignModal project={target} onClose={() => setOpen(null)} />}
      {open?.kind === "task" && target && <TaskModal project={target} task={target.tasks.find((t) => t.id === open.taskId)} onClose={() => setOpen(null)} />}
    </main>
  );
}
