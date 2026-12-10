import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  DEFAULT_RULES, NOW_MIN, TODAY, daysBetween, initialProjects, isOffDay, seedRequests, sessionsFor, userOf,
  users, type Project, type Rules, type TimeRequest, type User,
} from "./data";

// Access rules live here so every screen uses the same ones.
export const seesEveryone = (u: User) => u.role === "hr" || u.role === "admin";
// A Project Manager also sees other people's time, but only on the projects whose team they are on.
export const seesOthers = (u: User) => seesEveryone(u) || u.role === "pm";
export const managedIds = (u: User, projects: Project[]) => (u.role === "pm" ? projects.filter((p) => !p.isCompany && p.team?.includes(u.id)).map((p) => p.id) : []);
export const seesWork = (u: User, userId: string, projectId: string, projects: Project[]) => seesEveryone(u) || userId === u.id || managedIds(u, projects).includes(projectId);
export function visiblePeople(u: User, projects: Project[]) {
  if (seesEveryone(u)) return users;
  const mine = projects.filter((p) => managedIds(u, projects).includes(p.id));
  const ids = new Set([u.id, ...mine.flatMap((p) => [...(p.team ?? []), ...p.tasks.flatMap((t) => t.assignees)])]);
  return users.filter((x) => ids.has(x.id));
}
const decidesFor = (u: User, r: TimeRequest, projects: Project[]) => seesEveryone(u) || managedIds(u, projects).includes(r.projectId);
export const canApprove = (u: User, r: TimeRequest, projects: Project[]) => r.status === "pending" && r.userId !== u.id && decidesFor(u, r, projects);
// HR's own manual time needs no approval; deleting screenshots is for HR and Admin
export const autoApproved = (u: User) => u.role === "hr";
export const canDeleteShots = (u: User) => seesEveryone(u);
// HR and Admin can remove approved time (it then stops counting). Rejected requests can be cleared by any approver.
export const canDeleteRequest = (u: User, r: TimeRequest, projects: Project[]) =>
  (r.status === "approved" && seesEveryone(u)) || (r.status === "rejected" && r.userId !== u.id && decidesFor(u, r, projects));
export const canEdit = (u: User, r: TimeRequest) => r.status === "pending" && r.userId === u.id;
// HR, Admin and PMs can delete time entries, among the ones they can see
export const canDeleteEntry = (u: User, userId: string, projectId: string, projects: Project[]) => seesOthers(u) && seesWork(u, userId, projectId, projects);
export const managesSettings = (u: User) => seesEveryone(u);
export const managesTasks = (u: User) => u.role === "pm" || u.role === "hr" || u.role === "admin";

export type Draft = Pick<TimeRequest, "date" | "start" | "end" | "projectId" | "taskId" | "reason">;
export type DayStatus = "full" | "early" | "half" | "short" | "absent" | "weekend" | "progress" | "future";
export const DAY_LABEL: Record<DayStatus, string> = {
  full: "Full day", early: "Early leave", half: "Half day", short: "Below half day", absent: "Absent", weekend: "Weekend", progress: "In progress", future: "—",
};

interface Store {
  me: User | null;
  signIn: (id: string) => void;
  signOut: () => void;
  requests: TimeRequest[];
  validate: (d: Draft, userId: string, ignoreId?: string) => string | null;
  saveRequest: (d: Draft, id?: string) => string | null;
  withdraw: (id: string) => void;
  deleteRequests: (ids: string[]) => void;
  decide: (ids: string[], status: "approved" | "rejected", comment?: string) => void;
  rules: Rules;
  setRules: (r: Partial<Rules>) => void;
  projects: Project[];
  addTask: (projectId: string, name: string, assignees: string[]) => void;
  updateTask: (projectId: string, taskId: string, name: string, assignees: string[]) => void;
  assignAll: (projectId: string, add: string[], remove: string[]) => void;
  visibleEntries: (userId: string, date: string) => Entry[];
  moveEntry: (userId: string, date: string, entry: Entry, projectId: string, taskId: string) => void;
  moves: Moves;
  deleteEntry: (userId: string, date: string, entry: Entry) => void;
  removed: Record<string, string>;
  setBlur: (projectId: string, blur: Project["blur"]) => void;
  entries: (userId: string, date: string) => Entry[];
  totalMin: (userId: string, date: string) => number;
  dayStatus: (userId: string, date: string) => DayStatus;
  deletedShots: Record<string, string>;
  deleteShot: (id: string) => void;
  toasts: { id: number; text: string }[];
  toast: (text: string) => void;
}
export interface Entry { id?: string; start: number; end: number; projectId: string; taskId: string; kind: "tracked" | "manual" | "pending"; movedBy?: string }
// A change of project or task made in the Time editor. The recorded times are never changed.
export type Moves = Record<string, { projectId: string; taskId: string; by: string }>;
export const moveKey = (userId: string, date: string, start: number) => `${userId}|${date}|${start}`;

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

function load<T>(key: string, fallback: () => T): T {
  try { const v = localStorage.getItem(key); if (v) return JSON.parse(v) as T; } catch { /* ignore */ }
  return fallback();
}
function keep(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [meId, setMeId] = useState<string>(() => load("ap-me", () => ""));
  const [requests, setRequests] = useState<TimeRequest[]>(() => load("ap-requests-v4", seedRequests));
  const [rules, setRulesS] = useState<Rules>(() => ({ ...DEFAULT_RULES, ...load<Partial<Rules>>("ap-rules", () => ({})) }));
  const [projects, setProjects] = useState<Project[]>(() => load("ap-projects-v3", () => initialProjects));
  const [moves, setMoves] = useState<Moves>(() => load("ap-moves", () => ({})));
  useEffect(() => keep("ap-moves", moves), [moves]);
  const [removed, setRemoved] = useState<Record<string, string>>(() => load("ap-removed-entries", () => ({}))); // entry key -> who deleted it
  useEffect(() => keep("ap-removed-entries", removed), [removed]);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const n = useRef(0);
  const [deletedShots, setDeletedShots] = useState<Record<string, string>>(() => load("ap-deleted-shots", () => ({}))); // shot id -> who deleted it
  useEffect(() => keep("ap-deleted-shots", deletedShots), [deletedShots]);

  useEffect(() => keep("ap-me", meId), [meId]);
  useEffect(() => keep("ap-requests-v4", requests), [requests]);
  useEffect(() => keep("ap-rules", rules), [rules]);
  useEffect(() => keep("ap-projects-v3", projects), [projects]);

  const toast = useCallback((text: string) => {
    const id = ++n.current;
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const value = useMemo<Store>(() => {
    const me = meId ? userOf(meId) : null;

    const validate: Store["validate"] = (d, userId, ignoreId) => {
      if (!d.date || Number.isNaN(d.start) || Number.isNaN(d.end)) return "Choose a date, a start time and an end time.";
      if (d.end <= d.start) return "End time must be after start time.";
      const age = daysBetween(d.date, TODAY);
      if (age < 0 || (age === 0 && d.end > NOW_MIN)) return "You cannot add time in the future.";
      const hits = (a: number, b: number) => d.start < b && d.end > a;
      if (sessionsFor(userId, d.date).some((s) => !removed[moveKey(userId, d.date, s.start)] && hits(s.start, s.end))) return "This overlaps time that was already tracked.";
      if (requests.some((r) => r.id !== ignoreId && r.userId === userId && r.date === d.date && r.status !== "rejected" && hits(r.start, r.end))) return "This overlaps another request.";
      if (!d.reason.trim()) return "Add a reason so it can be reviewed.";
      return null;
    };

    const entries: Store["entries"] = (userId, date) => [
      ...sessionsFor(userId, date).filter((s) => !removed[moveKey(userId, date, s.start)]).map((s) => {
        const m = moves[moveKey(userId, date, s.start)];
        return { ...s, ...(m && { projectId: m.projectId, taskId: m.taskId, movedBy: m.by }), kind: "tracked" as const };
      }),
      ...requests.filter((r) => r.userId === userId && r.date === date && r.status !== "rejected")
        .map((r) => ({ id: r.id, start: r.start, end: r.end, projectId: r.projectId, taskId: r.taskId, kind: r.status === "approved" ? ("manual" as const) : ("pending" as const), movedBy: moves[moveKey(userId, date, r.start)]?.by })),
    ].sort((a, b) => a.start - b.start);

    const visibleEntries: Store["visibleEntries"] = (userId, date) => (me ? entries(userId, date).filter((e) => seesWork(me, userId, e.projectId, projects)) : []);

    // pending time is never counted until it is approved
    const totalMin: Store["totalMin"] = (userId, date) => entries(userId, date).reduce((a, e) => a + (e.kind === "pending" ? 0 : e.end - e.start), 0);

    const dayStatus: Store["dayStatus"] = (userId, date) => {
      const age = daysBetween(date, TODAY);
      if (age < 0) return "future";
      const h = totalMin(userId, date) / 60;
      if (age === 0) return "progress";
      if (h === 0) return isOffDay(userId, date) ? "weekend" : "absent";
      return h >= rules.fullH ? "full" : h >= rules.earlyH ? "early" : h >= rules.halfH ? "half" : "short";
    };

    return {
      me,
      signIn: setMeId,
      signOut: () => setMeId(""),
      requests, validate, entries, visibleEntries, totalMin, dayStatus,
      moves, removed,
      deleteEntry: (userId, date, entry) => {
        if (!me || entry.kind === "pending" || !canDeleteEntry(me, userId, entry.projectId, projects)) return;
        // approved manual time is a request, so the request goes; tracked time is marked with who deleted it
        if (entry.id) setRequests((rs) => rs.filter((r) => r.id !== entry.id));
        else setRemoved((all) => ({ ...all, [moveKey(userId, date, entry.start)]: me.id }));
      },
      // people may change their own time; HR, Admin and PMs also the time of others that they can see
      moveEntry: (userId, date, entry, projectId, taskId) => {
        if (!me || entry.kind === "pending" || !seesWork(me, userId, entry.projectId, projects)) return;
        setMoves((all) => ({ ...all, [moveKey(userId, date, entry.start)]: { projectId, taskId, by: me.id } }));
        // approved manual time is a request of its own, so the request is updated too
        if (entry.id) setRequests((rs) => rs.map((r) => (r.id === entry.id ? { ...r, projectId, taskId } : r)));
      },
      saveRequest: (d, id) => {
        if (!me) return "Sign in first.";
        const existing = requests.find((r) => r.id === id);
        if (id && (!existing || !canEdit(me, existing))) return "This request can no longer be changed.";
        const error = validate(d, me.id, id);
        if (error) return error;
        const decision = autoApproved(me) ? { status: "approved" as const, auto: true } : { status: "pending" as const };
        setRequests((rs) => id
          ? rs.map((r) => (r.id === id ? { ...r, ...d, reason: d.reason.trim(), ...decision } : r))
          : [{ ...d, reason: d.reason.trim(), id: `r${Date.now()}`, userId: me.id, ...decision }, ...rs]);
        return null;
      },
      withdraw: (id) => setRequests((rs) => rs.filter((r) => !(r.id === id && me && canEdit(me, r)))),
      deleteRequests: (ids) => setRequests((rs) => rs.filter((r) => !(ids.includes(r.id) && me && canDeleteRequest(me, r, projects)))),
      decide: (ids, status, comment) => setRequests((rs) => rs.map((r) => (ids.includes(r.id) && me && canApprove(me, r, projects) ? { ...r, status, decidedBy: me.id, comment: comment?.trim() || undefined } : r))),
      rules,
      setRules: (r) => setRulesS((p) => ({ ...p, ...r })),
      projects,
      addTask: (projectId, name, assignees) => setProjects((ps) => ps.map((p) => (p.id === projectId ? { ...p, tasks: [...p.tasks, { id: `t${Date.now()}`, name, assignees }] } : p))),
      updateTask: (projectId, taskId, name, assignees) => setProjects((ps) => ps.map((p) => (p.id === projectId ? { ...p, tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, name, assignees } : t)) } : p))),
      // adds or removes people on every task of one project; anyone in neither list keeps their tasks
      assignAll: (projectId, add, remove) => setProjects((ps) => ps.map((p) => (p.id !== projectId ? p : {
        ...p,
        tasks: p.tasks.map((t) => ({ ...t, assignees: [...t.assignees.filter((x) => !add.includes(x) && !remove.includes(x)), ...add] })),
      }))),
      setBlur: (projectId, blur) => setProjects((ps) => ps.map((p) => (p.id === projectId ? { ...p, blur } : p))),
      deletedShots,
      deleteShot: (id) => { if (me && canDeleteShots(me)) setDeletedShots((d) => ({ ...d, [id]: me.id })); },
      toasts, toast,
    };
  }, [meId, requests, rules, projects, deletedShots, moves, removed, toasts, toast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
