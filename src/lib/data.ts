// Sample data for the admin panel prototype. In the product, people, roles and projects come from the company platform. All times are minutes from midnight; dates are "YYYY-MM-DD".

export type Role = "employee" | "pm" | "hr" | "admin";
export const ROLE_LABEL: Record<Role, string> = { employee: "Employee", pm: "Project Manager", hr: "Human Resources", admin: "Company Admin" };

export interface User { id: string; name: string; title: string; initials: string; role: Role; worksWeekends?: boolean }
export interface Task { id: string; name: string; assignees: string[] }
export interface Project { id: string; name: string; color: string; isCompany?: boolean; team?: string[]; members: string[]; blur: "default" | "on" | "off"; tasks: Task[] }
export interface Session { start: number; end: number; projectId: string; taskId: string }
export type ReqStatus = "pending" | "approved" | "rejected";
export interface TimeRequest {
  id: string; userId: string; date: string; start: number; end: number; projectId: string; taskId: string; reason: string;
  status: ReqStatus; decidedBy?: string; comment?: string; auto?: boolean;
}
export interface Rules { fullH: number; earlyH: number; halfH: number; intervalMin: number; blur: boolean; idleMin: number; workStart: string; workEnd: string }
export interface Shot { id: string; minute: number; projectId: string; taskId: string; app: string; title: string; seed: number; blurred: boolean }

export const NOW_MIN = 15 * 60 + 24; // "now" for today in the sample data
export const DEFAULT_RULES: Rules = { fullH: 8, earlyH: 6.5, halfH: 4, intervalMin: 10, blur: false, idleMin: 5, workStart: "09:00", workEnd: "18:00" };

export const users: User[] = [
  { id: "u1", name: "Aarav Mehta", title: "Frontend Engineer", initials: "AM", role: "employee" },
  { id: "u2", name: "Rohan Desai", title: "Project Manager", initials: "RD", role: "pm" },
  { id: "u3", name: "Neha Kulkarni", title: "HR Manager", initials: "NK", role: "hr" },
  { id: "u4", name: "Arjun Malhotra", title: "Company Admin", initials: "AL", role: "admin" },
  { id: "u5", name: "Priya Nair", title: "Product Designer", initials: "PN", role: "employee" },
  { id: "u6", name: "Kabir Shah", title: "Data Engineer", initials: "KS", role: "employee" },
  { id: "u7", name: "Ishita Rao", title: "QA Analyst", initials: "IR", role: "employee" },
  { id: "u8", name: "Vikram Joshi", title: "DevOps Engineer", initials: "VJ", role: "employee", worksWeekends: true },
];
export const userOf = (id: string) => users.find((u) => u.id === id)!;

export const PROJECT_COLORS = ["#3B3B42", "#2F5D8A", "#1F8A7E", "#85509A", "#C98F10", "#6F8A2E"];

// The company folder holds the FMS (flows with no project management): time is tracked on the FMS itself.
// Every new project starts with these tasks; more can be added.
export const DEFAULT_TASKS = ["Requirement", "Design", "Development", "Testing"];
const projectTasks = (n: number, assignees: string[][], extra: [string, string[]][] = []): Task[] => [
  ...DEFAULT_TASKS.map((name, i) => ({ id: `t${n}${i + 1}`, name, assignees: assignees[i] ?? [] })),
  ...extra.map(([name, who], i) => ({ id: `t${n}${DEFAULT_TASKS.length + i + 1}`, name, assignees: who })),
];
// A person can track a task if they hold the whole project or that task was given to them.
export const canTrack = (p: Project, t: Task, userId: string) => p.members.includes(userId) || t.assignees.includes(userId);

export const initialProjects: Project[] = [
  { id: "pr0", name: "Tech Exactly", color: PROJECT_COLORS[0], isCompany: true, blur: "default", members: [], tasks: [
    { id: "f1", name: "Leave FMS", assignees: users.map((u) => u.id) },
    { id: "f2", name: "Help Slip", assignees: ["u1", "u3", "u5", "u6"] },
    { id: "f3", name: "Technical Help Ticket", assignees: ["u1", "u7", "u8"] } ] },
  { id: "pr1", name: "Client Portal", color: PROJECT_COLORS[1], team: ["u1", "u2", "u5", "u7"], blur: "default", members: ["u1", "u2"],
    tasks: projectTasks(1, [[], ["u5"], [], ["u7"]], [["Client demo support", []]]) },
  { id: "pr2", name: "Mobile App", color: PROJECT_COLORS[2], team: ["u1", "u2", "u7", "u8"], blur: "default", members: ["u8"],
    tasks: projectTasks(2, [["u2"], [], ["u1", "u2"], ["u1", "u7"]]) },
  { id: "pr3", name: "Client Dashboards", color: PROJECT_COLORS[3], team: ["u6", "u8"], blur: "on", members: ["u6"],
    tasks: projectTasks(3, [["u4"], [], ["u8"], []]) },
  { id: "pr4", name: "Brand Refresh", color: PROJECT_COLORS[4], team: ["u5"], blur: "default", members: ["u5"],
    tasks: projectTasks(4, [["u3"]]) },
];

// ---------- dates ----------
export const pad = (n: number) => String(n).padStart(2, "0");
export const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dateOf = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); };
export const TODAY = keyOf(new Date());
export const addDays = (key: string, n: number) => { const d = dateOf(key); d.setDate(d.getDate() + n); return keyOf(d); };
export const daysBetween = (a: string, b: string) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / 86400000);
export const isWeekend = (key: string) => { const d = dateOf(key).getDay(); return d === 0 || d === 6; };
// Weekends are skipped unless the person's platform role works them.
export const isOffDay = (userId: string, key: string) => isWeekend(key) && !userOf(userId).worksWeekends;
export const fmtDate = (key: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) => dateOf(key).toLocaleDateString("en-GB", opts);
export const monthDays = (ym: string) => { const [y, m] = ym.split("-").map(Number); return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${ym}-${pad(i + 1)}`); };
export const addMonths = (ym: string, n: number) => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

export const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(Math.round(m % 60))}`;
export const toMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
export const hm = (min: number) => `${Math.floor(min / 60)}:${pad(Math.round(min % 60))}`;

// ---------- generated sessions (deterministic per user and day) ----------
function rng(text: string) {
  let s = 2166136261;
  for (const c of text) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const cache = new Map<string, Session[]>();
export function sessionsFor(userId: string, date: string): Session[] {
  const id = `${userId}|${date}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const age = daysBetween(date, TODAY);
  const out: Session[] = [];
  const r = rng(id);
  r(); r();
  if (age >= 0 && age <= 100 && !isOffDay(userId, date)) {
    const kind = r();
    const target = kind < 0.04 ? 0 : kind < 0.1 ? 270 : kind < 0.18 ? 410 : 485 + Math.floor(r() * 50);
    const mine = initialProjects.flatMap((p) => p.tasks.filter((t) => canTrack(p, t, userId)).map((t) => ({ p: p.id, t: t.id, main: !p.isCompany })));
    const pool = mine.filter((x) => x.main).length ? mine.filter((x) => x.main) : mine;
    let t = 9 * 60 + 20 + Math.floor(r() * 90);
    let done = 0;
    const limit = age === 0 ? NOW_MIN - 4 : 21 * 60;
    while (done < target && t < limit - 10) {
      const pick = r() < 0.12 ? mine[Math.floor(r() * mine.length)] : pool[Math.floor(r() * pool.length)];
      const len = Math.min(45 + Math.floor(r() * 90), target - done, limit - t);
      if (len < 5) break;
      out.push({ start: t, end: t + len, projectId: pick.p, taskId: pick.t });
      done += len;
      t += len + (done > 200 && done < 330 ? 35 + Math.floor(r() * 20) : 3 + Math.floor(r() * 18));
    }
  }
  cache.set(id, out);
  return out;
}

const APPS: [string, string][] = [["VS Code", "src — workspace"], ["Chrome", "Jira — sprint board"], ["Slack", "#team"], ["Figma", "Design file"], ["Terminal", "npm run dev"], ["Notion", "Project notes"], ["DataGrip", "reporting.sql"]];
export function shotsFor(userId: string, date: string, rules: Rules, projects: Project[]): Shot[] {
  const out: Shot[] = [];
  const r = rng(`shot|${userId}|${date}`);
  for (const s of sessionsFor(userId, date)) {
    const p = projects.find((x) => x.id === s.projectId);
    const blurred = p?.blur === "on" || (p?.blur !== "off" && rules.blur);
    for (let m = s.start + rules.intervalMin / 2; m < s.end; m += rules.intervalMin) {
      const [app, title] = APPS[Math.floor(r() * APPS.length)];
      out.push({ id: `${userId}-${date}-${Math.round(m)}`, minute: Math.round(m), projectId: s.projectId, taskId: s.taskId, app, title, seed: Math.floor(r() * 9999), blurred });
    }
  }
  return out;
}

// A few requests placed in real gaps so they never overlap tracked time.
export function seedRequests(): TimeRequest[] {
  const out: TimeRequest[] = [];
  const reasons = ["Client call away from the laptop", "Tracker stopped", "Laptop restarted during update", "Discussion with the team", "Forgot to start the timer", "Interview round"];
  const owners = ["u1", "u5", "u6", "u7", "u8", "u2", "u3", "u1", "u5", "u7", "u1", "u6"];
  let back = 1;
  owners.forEach((userId, i) => {
    for (let tries = 0; tries < 12; tries++) {
      const date = addDays(TODAY, -back);
      back = back >= 6 ? 1 : back + 1;
      const s = sessionsFor(userId, date);
      const k = s.findIndex((x, n) => n > 0 && x.start - s[n - 1].end >= 12);
      if (k < 0 || out.some((o) => o.userId === userId && o.date === date)) continue;
      const start = s[k - 1].end + 1;
      // HR requests are approved automatically
      const status: ReqStatus = userId === "u3" ? "approved" : i < 8 ? "pending" : i < 11 ? "approved" : "rejected";
      out.push({
        id: `r${i}`, userId, date, start, end: Math.min(s[k].start - 1, start + 40), projectId: s[k].projectId, taskId: s[k].taskId,
        reason: reasons[i % reasons.length], status,
        ...(userId === "u3" ? { auto: true } : status !== "pending" ? { decidedBy: "u3", comment: status === "rejected" ? "No meeting found for this slot." : undefined } : {}),
      });
      break;
    }
  });
  return out;
}
