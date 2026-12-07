import { useState } from "react";
import { Check, Lock, Pencil, Plus, Trash2, X } from "lucide-react";
import { TODAY, canTrack, clock, fmtDate, hm, toMin, userOf, type ReqStatus, type TimeRequest } from "../lib/data";
import { autoApproved, canApprove, canDeleteRequest, canEdit, seesWork, useStore } from "../lib/store";
import { Chip, Field, Modal, PageHead, Person, taskName } from "../components/ui";
import { ExportMenu } from "../components/export";
import { DaySlots } from "../components/DaySlots";
import { useMembers, useWorkFilters } from "../components/filters";

function RequestForm({ request, onClose }: { request: TimeRequest | null; onClose: () => void }) {
  const { me, projects, saveRequest, toast } = useStore();
  const mine = projects.flatMap((p) => p.tasks.filter((t) => canTrack(p, t, me!.id)).map((t) => ({ p, t })));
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
              return list.length ? <optgroup key={p.id} label={p.isCompany ? p.name : `Projects › ${p.name}`}>{list.map(({ t }) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup> : null;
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
        <p className="small muted">{autoApproved(me!) ? "As HR, your time is approved automatically and cannot be changed afterwards." : "You can change the request until it is approved or rejected."}</p>
        <button className="btn btn--red btn--block" type="submit">{autoApproved(me!) ? "Add time" : request ? "Save changes" : "Send for approval"}</button>
      </form>
    </Modal>
  );
}

export function Requests() {
  const { me, requests, projects, decide, withdraw, deleteRequests, toast } = useStore();
  const members = useMembers();
  const work = useWorkFilters();
  const all = members.all;
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tab, setTab] = useState<ReqStatus>("pending");
  const [form, setForm] = useState<TimeRequest | "new" | null>(null);
  const [rejecting, setRejecting] = useState<TimeRequest[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [comment, setComment] = useState("");

  const remove = (r: TimeRequest) => {
    const what = r.status === "approved" ? "approved time" : "rejected request";
    const effect = r.status === "approved" ? "It will no longer count and cannot be restored." : "It cannot be restored.";
    if (!window.confirm(`Delete ${userOf(r.userId).name}'s ${what} on ${fmtDate(r.date)}, ${clock(r.start)}–${clock(r.end)}? ${effect}`)) return;
    deleteRequests([r.id]);
    toast(r.status === "approved" ? "Approved time deleted" : "Rejected request deleted");
  };

  // role decides whose requests are visible; the filters only narrow that
  const scoped = requests.filter((r) => members.ids.includes(r.userId) && seesWork(me!, r.userId, r.projectId, projects) && work.matches(r) && (!from || r.date >= from) && (!to || r.date <= to));
  const rows = scoped.filter((r) => r.status === tab).sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start);

  // Select all: on Pending only rows this person may decide can be ticked. A filter or tab change drops hidden ticks.
  const selectable = all ? rows.filter((r) => tab !== "pending" || canApprove(me!, r, projects)) : [];
  const selected = selectable.filter((r) => picked.includes(r.id));
  const deletable = selected.filter((r) => canDeleteRequest(me!, r, projects));
  const allPicked = selectable.length > 0 && selected.length === selectable.length;
  const count = (n: number) => `${n} ${n === 1 ? "request" : "requests"}`;
  const length = (list: TimeRequest[]) => hm(list.reduce((a, r) => a + r.end - r.start, 0));

  const approveSelected = () => {
    if (!window.confirm(`Approve ${count(selected.length)} (${length(selected)} hours)? A decision is final.`)) return;
    decide(selected.map((r) => r.id), "approved");
    setPicked([]);
    toast(`Approved ${count(selected.length)}`);
  };
  const deleteSelected = () => {
    const effect = tab === "approved" ? "That time will no longer count." : "They are removed from the list.";
    if (!window.confirm(`Delete ${count(deletable.length)}? ${effect} This cannot be undone.`)) return;
    deleteRequests(deletable.map((r) => r.id));
    setPicked([]);
    toast(`Deleted ${count(deletable.length)}`);
  };

  return (
    <main className="page">
      <PageHead title="Time requests" intro={all ? `Missed time that staff have added. Approve or reject it; approved time counts as tracked.${me!.role === "pm" ? " You see requests on your projects and your own." : ""}` : "Add time the tracker missed and follow its approval status."}
        actions={<>
          <ExportMenu name={`time-requests-${tab}`} title={`Time requests - ${tab}`} rows={() => [["Member", "Project", "Task", "Reason", "Date", "From", "To", "Requested", "Status"], ...(selected.length ? selected : rows).map((r) => [userOf(r.userId).name, projects.find((p) => p.id === r.projectId)?.name ?? "", taskName(projects, r.projectId, r.taskId), r.reason, r.date, clock(r.start), clock(r.end), hm(r.end - r.start), r.auto ? "auto-approved" : r.status])]} />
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
          <button key={s} role="tab" aria-selected={tab === s} className={tab === s ? "on" : ""} onClick={() => { setTab(s); setPicked([]); }}>
            {s[0].toUpperCase() + s.slice(1)} ({scoped.filter((r) => r.status === s).length})
          </button>
        ))}
      </div>

      {selected.length > 0 && (
        <div className="bulk" role="region" aria-label="Selected requests">
          <b>{count(selected.length)} selected</b><span className="small muted">{length(selected)} hours · Export saves only these</span>
          <span className="bulk__btns">
            {tab === "pending" && <>
              <button className="btn btn--sm" onClick={approveSelected}><Check /> Approve</button>
              <button className="btn btn--sm btn--danger" onClick={() => { setComment(""); setRejecting(selected); }}><X /> Reject</button>
            </>}
            {deletable.length > 0 && <button className="btn btn--sm btn--danger" onClick={deleteSelected}><Trash2 /> Delete</button>}
            <button className="btn btn--sm btn--ghost" onClick={() => setPicked([])}>Clear</button>
          </span>
        </div>
      )}

      <section className="panel">
        {rows.length === 0 ? <p className="empty muted">No {tab} requests.</p> : (
          <div className="scroll">
            <table>
              <thead><tr>{all && <th className="tickcol"><input type="checkbox" aria-label="Select all" title="Select all" checked={allPicked} disabled={selectable.length === 0}
                ref={(el) => { if (el) el.indeterminate = selected.length > 0 && !allPicked; }} onChange={() => setPicked(allPicked ? [] : selectable.map((r) => r.id))} /></th>}<th>Member</th><th>Project / task</th><th>Reason</th><th className="num">Requested</th><th>Time range</th><th>{tab === "pending" ? "" : "Decision"}</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    {all && <td className="tickcol"><input type="checkbox" aria-label={`Select request of ${userOf(r.userId).name} on ${fmtDate(r.date)}`} checked={picked.includes(r.id)} disabled={!selectable.includes(r)}
                      onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} /></td>}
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
                          {canApprove(me!, r, projects) && <>
                            <button className="btn btn--sm" onClick={() => { decide([r.id], "approved"); toast(`Approved ${hm(r.end - r.start)} for ${userOf(r.userId).name}`); }}><Check /> Approve</button>
                            <button className="btn btn--sm btn--danger" onClick={() => { setComment(""); setRejecting([r]); }}><X /> Reject</button>
                          </>}
                          {all && r.userId === me!.id && <span className="small muted">Another approver decides</span>}
                        </div>
                      ) : (
                        <div>
                          <span className={`badge ${r.status}`}><Lock size={11} style={{ verticalAlign: -1, marginRight: 4 }} />{r.status === "approved" ? "Approved" : "Rejected"}</span>
                          <div className="small muted">{r.auto ? "Auto-approved (HR)" : `by ${r.decidedBy ? userOf(r.decidedBy).name : "—"}`}{r.comment ? ` · ${r.comment}` : ""}</div>
                          {canDeleteRequest(me!, r, projects) && <button className="btn btn--sm btn--danger" style={{ marginTop: 6 }} aria-label={`Delete ${r.status} request of ${userOf(r.userId).name} on ${fmtDate(r.date)}`} onClick={() => remove(r)}><Trash2 /> Delete</button>}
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
        <Modal title={rejecting.length === 1 ? "Reject request" : `Reject ${count(rejecting.length)}`} onClose={() => setRejecting(null)}>
          <p>{rejecting.length === 1 ? `${userOf(rejecting[0].userId).name} · ${fmtDate(rejecting[0].date)} · ${clock(rejecting[0].start)}–${clock(rejecting[0].end)}` : `${length(rejecting)} hours. The same comment goes to each employee.`}</p>
          <Field label="Comment for the employee (optional)"><textarea className="input" rows={3} autoFocus value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
          <p className="small muted">The decision is final: the employee cannot change the request afterwards.</p>
          <button className="btn btn--red btn--block" onClick={() => { decide(rejecting.map((r) => r.id), "rejected", comment); setRejecting(null); setPicked([]); toast(`Rejected ${count(rejecting.length)}`); }}>Reject {rejecting.length === 1 ? "request" : count(rejecting.length)}</button>
        </Modal>
      )}
    </main>
  );
}
