import { NOW_MIN, TODAY, clock, hm, toMin } from "../lib/data";
import { useStore } from "../lib/store";
import { Axis, Lane, LaneLegend, taskName } from "./ui";

const MIN_SLOT = 5;

// Shows what is already on the chosen day and the free (not tracked) slots, which can be clicked to fill the form.
export function DaySlots({ date, editingId, from, to, onPick }: { date: string; editingId?: string; from: string; to: string; onPick: (start: number, end: number) => void }) {
  const { me, entries, projects, rules } = useStore();
  if (!date || date > TODAY) return null;
  // the request being edited does not block its own time
  const list = entries(me!.id, date).filter((e) => !editingId || e.id !== editingId);
  const first = Math.min(toMin(rules.workStart), ...list.map((e) => e.start));
  const last = Math.min(Math.max(toMin(rules.workEnd), ...list.map((e) => e.end)), date === TODAY ? NOW_MIN : 24 * 60);
  const free: [number, number][] = [];
  let at = first;
  for (const e of list) {
    if (e.start - at >= MIN_SLOT) free.push([at, Math.min(e.start, last)]);
    at = Math.max(at, e.end);
  }
  if (last - at >= MIN_SLOT) free.push([at, last]);
  const manual = list.filter((e) => e.kind !== "tracked");

  return (
    <div className="slots">
      <Axis />
      <Lane entries={list} />
      <LaneLegend />
      <div>
        <span className="eyebrow">Not tracked slots · click to fill</span>
        <div className="slots__list">
          {free.length === 0 && <span className="small muted">No free slot on this day.</span>}
          {free.map(([a, b]) => (
            <button type="button" key={a} className={`slot${from === clock(a) && to === clock(b) ? " on" : ""}`} onClick={() => onPick(a, b)}>
              {clock(a)}–{clock(b)} <small>{hm(b - a)}</small>
            </button>
          ))}
        </div>
      </div>
      {manual.length > 0 && (
        <div>
          <span className="eyebrow">Manual time on this day</span>
          {manual.map((e) => (
            <div key={e.id} className="slots__manual">
              <span className="mono">{clock(e.start)}–{clock(e.end)}</span>
              <span>{taskName(projects, e.projectId, e.taskId)}</span>
              <span className={`badge ${e.kind === "manual" ? "manual" : "pending"}`}>{e.kind === "manual" ? "Approved" : "Not approved yet"}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
