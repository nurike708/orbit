import { z } from "zod";
export const states = ["Backlog", "To Do", "In Progress", "In Review", "Done"],
  priorities = ["Low", "Medium", "High", "Urgent"],
  roles = ["Owner", "Admin", "Member", "Viewer"];
export const colors = ["#929aad", "#659dff", "#9473ff", "#ffb652", "#37d6a0"],
  pc = ["#9580ff", "#42caa2", "#fa9756", "#579dff", "#ed6597"];
const name = z.string().trim().min(1).max(160),
  date = z.union([z.iso.date(), z.literal("")]),
  id = z.string().min(1).max(80);
export const project = z.object({
  id,
  name,
  description: z.string().max(3000),
  color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  icon: z.number().int().min(0).max(5),
  due: date,
  members: z.array(id),
  archive: z.boolean(),
});
export const task = z
  .object({
    id,
    name,
    description: z.string().max(5000),
    project: id,
    author: id,
    person: id,
    state: z.number().int().min(0).max(4),
    priority: z.number().int().min(0).max(3),
    start: date,
    due: date,
    created: date,
    completed: date,
    labels: z.array(name),
    subs: z.array(z.object({ name, done: z.boolean() })),
    comments: z.array(
      z.object({
        by: id,
        text: z.string().trim().min(1).max(2000),
        at: z.string(),
      }),
    ),
  })
  .refine((t) => !t.start || !t.due || t.start <= t.due, {
    message: "Check start and due dates",
  });
export type Task = z.infer<typeof task>;
export type Project = z.infer<typeof project>;
export type Person = { id: string; name: string; role: string; pic?: number };
export type Log = { by: string; text: string; at: string; target: string };
export type Space = {
  id: string;
  name: string;
  description: string;
  logo: string;
  people: Person[];
  projects: Project[];
  tasks: Task[];
  logs: Log[];
  version: number;
};
export const uid = () => crypto.randomUUID() as string;
export function day(offset = 0, base = new Date()) {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export const parse = (d: string) => new Date(d + "T12:00:00");
export const fmt = (d: string, locale = "en") =>
  d
    ? parse(d).toLocaleDateString(locale, { month: "short", day: "numeric" })
    : "—";
export const late = (t: Task) => t.state != 4 && !!t.due && t.due < day();
export const progress = (ts: Task[]) =>
  Math.round((ts.filter((t) => t.state === 4).length * 100) / (ts.length || 1));
export function move(ts: Task[], id: string, to: string, patch: Partial<Task>) {
  const copy = ts.slice(),
    i = ts.findIndex((t) => t.id === id);
  if (i < 0 || id === to) return ts;
  const [old] = copy.splice(i, 1),
    item = { ...old, ...patch };
  item.completed = item.state === 4 ? old.completed || day() : "";
  const j = ts.findIndex((t) => t.id === to);
  copy.splice(j < 0 ? copy.length : j, 0, item);
  return copy;
}
export function blank(me: string, name: string, user: string): Space {
  return {
    id: uid(),
    name,
    logo: "",
    description: "",
    people: [{ id: me, name: user, role: "Owner" }],
    projects: [],
    tasks: [],
    logs: [],
    version: 0,
  };
}
