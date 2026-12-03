import { useState } from "react";
import { Check, Lock, Pencil, Plus, Trash2, X } from "lucide-react";
import { TODAY, clock, fmtDate, hm, toMin, userOf, type ReqStatus, type TimeRequest } from "../lib/data";
import { autoApproved, canApprove, canDeleteRequest, canEdit, useStore } from "../lib/store";
import { Chip, Field, Modal, PageHead, Person, taskName } from "../components/ui";
import { ExportMenu } from "../components/export";
import { DaySlots } from "../components/DaySlots";
import { useMembers, useWorkFilters } from "../components/filters";

function RequestForm({ request, onClose }: { request: TimeRequest | null; onClose: () => void }) {
  const { me, projects, saveRequest, rules, toast } = useStore();
  const mine = projects.flatMap((p) => p.tasks.filter((t) => t.assignees.includes(me!.id)).map((t) => ({ p, t })));
  const [task, setTask] = useState(request?.taskId ?? mine[0]?.t.id ?? "");
  const [date, setDate] = useState(request?.date ?? TODAY);
  const [from, setFrom] = useState(request ? clock(request.start) : "");
  const [to, setTo] = useState(request ? clock(request.end) : "");
  const [reason, setReason] = useState(request?.reason ?? "");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = mine.find((x) => x.t.id === task);
    if (!chosen) return setError("Choose a task.");
    const err = saveRequest({ date, start: from ? toMin(from) : NaN, end: to ? toMin(to) : NaN, projectId: chosen.p.id, taskId: task, reason }, request?.id);
    if (err) return setError(err);
    toast(autoApproved(me!) ? "Time added and approved automatically" : request ? "Request updated" : "Request sent for approval");
    onClose();
  };

  return (
    <Modal title={request ? "Edit time request" : "Add time"} onClose={onClose} wide>
      <form onSubmit={submit} noValidate style={{ display: "grid", gap: 14 }}>
        <Field label="Task">
          <select className="select" value={task} onChange={(e) => setTask(e.target.value)}>
            {projects.map((p) => {
              const list = mine.filter((x) => x.p.id === p.id);
              return list.length ? <optgroup key={p.id} label={p.name}>{list.map(({ t }) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup> : null;
            })}
          </select>
        </Field>
        <div className="fields3">
          <Field label="Date"><input className="input" type="date" value={date} max={TODAY} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="From"><input className="input" type="time" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><input className="input" type="time" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        <DaySlots date={date} editingId={request?.id} from={from} to={to} onPick={(a, b) => { setFrom(clock(a)); setTo(clock(b)); setError(""); }} />
        <Field label="Reason"><textarea className="input" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Client call away from the laptop" /></Field>
        {error && <p className="error" role="alert">{error}</p>}
        <p className="small muted">Up to {rules.editDays} days back. {autoApproved(me!) ? "As HR, your time is approved automatically and cannot be changed afterwards." : "You can change the request until HR approves or rejects it."}</p>
        <button className="btn btn--red btn--block" type="submit">{autoApproved(me!) ? "Add time" : request ? "Save changes" : "Send for approval"}</button>
      </form>
    </Modal>
  );
}

export function Requests() {
  const { me, requests, projects, decide, withdraw, deleteRequest, toast } = useStore();
  const members = useMembers();
  const work = useWorkFilters();
  const all = members.all;
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tab, setTab] = useState<ReqStatus>("pending");
  const [form, setForm] = useState<TimeRequest | "new" | null>(null);
  const [rejecting, setRejecting] = useState<TimeRequest | null>(null);
  const [comment, setComment] = useState("");

  const remove = (r: TimeRequest) => {
    if (!window.confirm(`Delete ${userOf(r.userId).name}'s approved time on ${fmtDate(r.date)}, ${clock(r.start)}–${clock(r.end)}? It will no longer count and cannot be restored.`)) return;
    deleteRequest(r.id);
    toast("Approved time deleted");
  };

  // role decides whose requests are visible; the filters only narrow that
  const scoped = requests.filter((r) => members.ids.includes(r.userId) && work.matches(r) && (!from || r.date >= from) && (!to || r.date <= to));
  const rows = scoped.filter((r) => r.status === tab).sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start);

  return (
    <main className="page">
      <PageHead title="Time requests" intro={all ? "Missed time that staff have added. Approve or reject it; approved time counts as tracked." : "Add time the tracker missed and follow its approval status."}
        actions={<>
          <ExportMenu name={`time-requests-${tab}`} title={`Time requests - ${tab}`} rows={() => [["Member", "Project", "Task", "Reason", "Date", "From", "To", "Requested", "Status"], ...rows.map((r) => [userOf(r.userId).name, projects.find((p) => p.id === r.projectId)?.name ?? "", taskName(projects, r.projectId, r.taskId), r.reason, r.date, clock(r.start), clock(r.end), hm(r.end - r.start), r.auto ? "auto-approved" : r.status])]} />
          <button className="btn btn--red" onClick={() => setForm("new")}><Plus /> Add time</button>
        </>} />

      <div className="toolbar">
        {members.filter}
        {work.filters}
        <span className="datenav">
          <input className="input" type="date" aria-label="From date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          <span className="muted">to</span>
          <input className="input" type="date" aria-label="To date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          {(from || to) && <button className="btn btn--sm btn--ghost" onClick={() => { setFrom(""); setTo(""); }}>Any date</button>}
        </span>
      </div>
      <div className="tabs" role="tablist">
        {(["pending", "approved", "rejected"] as ReqStatus[]).map((s) => (
          <button key={s} role="tab" aria-selected={tab === s} className={tab === s ? "on" : ""} onClick={() => setTab(s)}>
            {s[0].toUpperCase() + s.slice(1)} ({scoped.filter((r) => r.status === s).length})
          </button>
        ))}
      </div>

      <section className="panel">
        {rows.length === 0 ? <p className="empty muted">No {tab} requests.</p> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Member</th><th>Project / task</th><th>Reason</th><th className="num">Requested</th><th>Time range</th><th>{tab === "pending" ? "" : "Decision"}</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><Person id={r.userId} /></td>
                    <td><Chip p={projects.find((p) => p.id === r.projectId)} /><div className="small muted">{taskName(projects, r.projectId, r.taskId)}</div></td>
                    <td style={{ maxWidth: 240 }}>{r.reason}</td>
                    <td className="num"><b>{hm(r.end - r.start)}</b></td>
                    <td className="mono small">{clock(r.start)}–{clock(r.end)}<div className="muted">{fmtDate(r.date)}</div></td>
                    <td>
                      {r.status === "pending" ? (
                        <div className="rowbtns">
                          {canEdit(me!, r) && <>
                            <button className="btn btn--sm" onClick={() => setForm(r)}><Pencil /> Edit</button>
                            <button className="btn btn--sm btn--ghost" onClick={() => window.confirm("Withdraw this request?") && withdraw(r.id)}>Withdraw</button>
                          </>}
                          {canApprove(me!, r) && <>
                            <button className="btn btn--sm" onClick={() => { decide(r.id, "approved"); toast(`Approved ${hm(r.end - r.start)} for ${userOf(r.userId).name}`); }}><Check /> Approve</button>
                            <button className="btn btn--sm btn--danger" onClick={() => { setComment(""); setRejecting(r); }}><X /> Reject</button>
                          </>}
                          {all && r.userId === me!.id && <span className="small muted">Another approver decides</span>}
                        </div>
                      ) : (
                        <div>
                          <span className={`badge ${r.status}`}><Lock size={11} style={{ verticalAlign: -1, marginRight: 4 }} />{r.status === "approved" ? "Approved" : "Rejected"}</span>
                          <div className="small muted">{r.auto ? "Auto-approved (HR)" : `by ${r.decidedBy ? userOf(r.decidedBy).name : "—"}`}{r.comment ? ` · ${r.comment}` : ""}</div>
                          {canDeleteRequest(me!, r) && <button className="btn btn--sm btn--danger" style={{ marginTop: 6 }} aria-label={`Delete approved time of ${userOf(r.userId).name} on ${fmtDate(r.date)}`} onClick={() => remove(r)}><Trash2 /> Delete</button>}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {form && <RequestForm request={form === "new" ? null : form} onClose={() => setForm(null)} />}
      {rejecting && (
        <Modal title="Reject request" onClose={() => setRejecting(null)}>
          <p>{userOf(rejecting.userId).name} · {fmtDate(rejecting.date)} · {clock(rejecting.start)}–{clock(rejecting.end)}</p>
          <Field label="Comment for the employee (optional)"><textarea className="input" rows={3} autoFocus value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
          <p className="small muted">The decision is final: the employee cannot change the request afterwards.</p>
          <button className="btn btn--red btn--block" onClick={() => { decide(rejecting.id, "rejected", comment); setRejecting(null); toast("Request rejected"); }}>Reject request</button>
        </Modal>
      )}
    </main>
  );
}
