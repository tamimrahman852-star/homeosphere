import { inp } from "@/components/Shell";
type C = Record<string, any>;
const L = ({ t, children, wide }: { t: string; children: React.ReactNode; wide?: boolean }) => <label className={`grid gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 ${wide ? "sm:col-span-2" : ""}`}>{t}{children}</label>;
export function CourseFields({ c = {} }: { c?: C }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <L t="Course title *" wide><input name="title" required minLength={3} defaultValue={c.title} className={inp} /></L>
      <L t="Subtitle / tagline" wide><input name="subtitle" defaultValue={c.subtitle ?? ""} className={inp} /></L>
      <L t="Description" wide><textarea name="description" rows={4} defaultValue={c.description ?? ""} className={inp} /></L>
      <L t="Category"><input name="category" defaultValue={c.category ?? ""} placeholder="e.g. DHMS, Repertory, Materia Medica" className={inp} /></L>
      <L t="Level"><select name="level" defaultValue={c.level ?? ""} className={inp}><option value="">—</option>{["beginner", "intermediate", "advanced", "all"].map((x) => <option key={x}>{x}</option>)}</select></L>
      <L t="Mode"><select name="mode" defaultValue={c.mode ?? "online"} className={inp}>{["online", "offline", "hybrid"].map((x) => <option key={x}>{x}</option>)}</select></L>
      <L t="Duration (text)"><input name="duration_text" defaultValue={c.duration_text ?? ""} placeholder="e.g. 3 months" className={inp} /></L>
      <L t="Start date"><input type="date" name="start_date" defaultValue={c.start_date ?? ""} className={inp} /></L>
      <L t="End date"><input type="date" name="end_date" defaultValue={c.end_date ?? ""} className={inp} /></L>
      <L t="Class schedule" wide><input name="schedule_text" defaultValue={c.schedule_text ?? ""} placeholder="e.g. Sat, Mon, Wed - 9:30 PM" className={inp} /></L>
      <L t="Course fee (৳) *"><input type="number" name="fee" min={0} step="1" required defaultValue={c.fee ?? 0} className={inp} /></L>
      <L t="Total seats (empty = unlimited)"><input type="number" name="seats" min={1} defaultValue={c.seats ?? ""} className={inp} /></L>
      <L t="Application deadline"><input type="date" name="application_deadline" defaultValue={c.application_deadline ?? ""} className={inp} /></L>
      <L t="Who can apply (requirements)" wide><textarea name="requirements" rows={2} defaultValue={c.requirements ?? ""} className={inp} /></L>
      <L t="What students will learn" wide><textarea name="outcomes" rows={2} defaultValue={c.outcomes ?? ""} className={inp} /></L>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm sm:col-span-2">
        <label className="flex items-center gap-2"><input type="checkbox" name="is_published" defaultChecked={c.is_published ?? false} /> Published (visible to students)</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="admissions_open" defaultChecked={c.admissions_open ?? true} /> Admissions open</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="auto_approve" defaultChecked={c.auto_approve ?? false} /> Auto-enrol when payment is verified (free courses enrol instantly)</label>
      </div>
    </div>
  );
}
