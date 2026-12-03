import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { userOf, users, type Project, type Task } from "../lib/data";
import { useStore } from "../lib/store";
import { Chip, Field, Modal, PageHead } from "../components/ui";

function TaskModal({ project, task, onClose }: { project: Project; task?: Task; onClose: () => void }) {
  const { addTask, editTask, toast } = useStore();
  const [name, setName] = useState(task?.name ?? "");
  const [who, setWho] = useState<string[]>(task?.assignees ?? []);
  // the platform project's team members are suggested first; anyone active can still be assigned
  const team = project.team ?? [];
  const people = [...users].sort((a, b) => Number(team.includes(b.id)) - Number(team.includes(a.id)));
  return (
    <Modal title={`${task ? "Edit task" : "Assign a task"} · ${project.name}`} onClose={onClose}>
      <Field label="Task name"><input className="input" autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Help with client demo" /></Field>
      <div>
        <span className="eyebrow">Assign to</span>
        <div className="checks" style={{ marginTop: 8 }}>
          {people.map((u) => (
            <label key={u.id} className={`check${who.includes(u.id) ? " on" : ""}`}>
              <input type="checkbox" checked={who.includes(u.id)} onChange={(e) => setWho((w) => (e.target.checked ? [...w, u.id] : w.filter((x) => x !== u.id)))} />{u.name}{team.includes(u.id) && <span className="small muted"> · team</span>}
            </label>
          ))}
        </div>
      </div>
      <button className="btn btn--red btn--block" disabled={!name.trim() || !who.length} onClick={() => {
        if (task) editTask(project.id, task.id, name.trim(), who); else addTask(project.id, name.trim(), who);
        toast(task ? "Task updated" : "Task assigned");
        onClose();
      }}>{task ? "Save task" : "Assign task"}</button>
    </Modal>
  );
}

export function Projects() {
  const { me, projects, setBlur } = useStore();
  const admin = me!.role === "admin";
  const [assign, setAssign] = useState<{ projectId: string; task?: Task } | null>(null);
  const target = projects.find((p) => p.id === assign?.projectId);

  return (
    <main className="page">
      <PageHead title="Projects & Tasks" intro="Projects come from the company platform and cannot be created or edited here. Assign tasks under them; time is tracked against tasks. Work that fits no project goes under the company default project." />
      {projects.map((p) => (
        <section key={p.id} className="panel proj">
          <div className="panel__head">
            <span className="actions" style={{ alignItems: "center" }}><span className="h2"><Chip p={p} /></span>{p.isDefault && <span className="badge progress">Company default</span>}</span>
            <span className="actions" style={{ alignItems: "center" }}>
              {admin && (
                <select className="select" style={{ width: 200, height: 30 }} aria-label={`Screenshot blur for ${p.name}`} value={p.blur} onChange={(e) => setBlur(p.id, e.target.value as Project["blur"])}>
                  <option value="default">Blur: company default</option><option value="on">Blur: on</option><option value="off">Blur: off</option>
                </select>
              )}
              <button className="btn btn--sm" onClick={() => setAssign({ projectId: p.id })}><Plus /> Assign task</button>
            </span>
          </div>
          {p.tasks.length === 0 ? <p className="panel__body muted">No tasks yet.</p> : (
            <table>
              <tbody>
                {p.tasks.map((t) => (
                  <tr key={t.id}>
                    <td>{t.name}</td>
                    <td style={{ textAlign: "right" }}><span className="avatars" style={{ justifyContent: "flex-end" }}>{t.assignees.map((id) => <span key={id} className="avatar sm" title={userOf(id).name}>{userOf(id).initials}</span>)}</span></td>
                    <td style={{ width: 90, textAlign: "right" }}><button className="btn btn--sm btn--ghost" aria-label={`Edit ${t.name}`} onClick={() => setAssign({ projectId: p.id, task: t })}><Pencil /> Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ))}
      {target && <TaskModal project={target} task={assign!.task} onClose={() => setAssign(null)} />}
    </main>
  );
}
