import { useState } from "react";
import { Plus } from "lucide-react";
import { userOf, users, type Project } from "../lib/data";
import { useStore } from "../lib/store";
import { Chip, Field, Modal, PageHead } from "../components/ui";

function TaskModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const { addTask, toast } = useStore();
  const [name, setName] = useState("");
  const [who, setWho] = useState<string[]>([]);
  return (
    <Modal title={`Assign a task · ${project.name}`} onClose={onClose}>
      <Field label="Task name"><input className="input" autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Help with client demo" /></Field>
      <div>
        <span className="eyebrow">Assign to</span>
        <div className="checks" style={{ marginTop: 8 }}>
          {users.map((u) => (
            <label key={u.id} className={`check${who.includes(u.id) ? " on" : ""}`}>
              <input type="checkbox" checked={who.includes(u.id)} onChange={(e) => setWho((w) => (e.target.checked ? [...w, u.id] : w.filter((x) => x !== u.id)))} />{u.name}
            </label>
          ))}
        </div>
      </div>
      <button className="btn btn--red btn--block" disabled={!name.trim() || !who.length} onClick={() => { addTask(project.id, name.trim(), who); toast("Task assigned"); onClose(); }}>Assign task</button>
    </Modal>
  );
}

export function Projects() {
  const { me, projects, addProject, setBlur, toast } = useStore();
  const admin = me!.role === "admin";
  const [assign, setAssign] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const target = projects.find((p) => p.id === assign);

  return (
    <main className="page">
      <PageHead title="Projects" intro="Work that fits no project goes under the company default project. Time is tracked against tasks."
        actions={admin ? <button className="btn btn--red" onClick={() => { setName(""); setCreating(true); }}><Plus /> New project</button> : undefined} />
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
              <button className="btn btn--sm" onClick={() => setAssign(p.id)}><Plus /> Assign task</button>
            </span>
          </div>
          {p.tasks.length === 0 ? <p className="panel__body muted">No tasks yet.</p> : (
            <table>
              <tbody>
                {p.tasks.map((t) => (
                  <tr key={t.id}>
                    <td>{t.name}</td>
                    <td style={{ textAlign: "right" }}><span className="avatars" style={{ justifyContent: "flex-end" }}>{t.assignees.map((id) => <span key={id} className="avatar sm" title={userOf(id).name}>{userOf(id).initials}</span>)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ))}
      {target && <TaskModal project={target} onClose={() => setAssign(null)} />}
      {creating && (
        <Modal title="New project" onClose={() => setCreating(false)}>
          <Field label="Name"><input className="input" autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <button className="btn btn--red btn--block" disabled={!name.trim()} onClick={() => { addProject(name.trim()); setCreating(false); toast("Project created"); }}>Create project</button>
        </Modal>
      )}
    </main>
  );
}
