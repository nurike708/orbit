import { useState } from "react";
import {
  FolderKanban,
  ListTodo,
  CircleCheck,
  Clock3,
  ArrowRight,
  CalendarDays,
} from "lucide-react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  colors,
  day,
  fmt,
  late,
  priorities,
  progress,
  states,
  Task,
} from "../lib/model";
import { edit, go, set, useApp } from "../lib/store";
import { Avatar, Empty, Mark, Pick, Rows, Tabs } from "./ui";
const accents = ["#9b80ff", "#619fff", "#37d6a0", "#ff787b"];
function Spark({
  values,
  color,
  i,
}: {
  values: number[];
  color: string;
  i: number;
}) {
  const min = Math.min(...values),
    range = Math.max(...values) - min || 1;
  const points = values.map((v, k) => [
    (k * 96) / (values.length - 1) + 2,
    32 - ((v - min) / range) * 27,
  ]);
  let d = "M" + points[0];
  points.slice(1).forEach(([x, y], j) => {
    const [a, b] = points[j];
    d += " C" + (a + 4) + " " + b + " " + (x - 4) + " " + y + " " + x + " " + y;
  });
  return (
    <svg viewBox="0 0 100 42" className="spark">
      <title>
        {
          [
            "Projects with new or completed tasks",
            "Open tasks",
            "Tasks completed",
            "Overdue tasks",
          ][i]
        }{" "}
        · 12 days · {values.join(", ")}
      </title>
      <defs>
        <linearGradient id={"s" + i} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".34" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + " L98 42 H2Z"} fill={"url(#s" + i + ")"} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
function Metrics({ list }: { list: Task[] }) {
  const { projects, tr, pid } = useApp();
  const history = Array.from({ length: 12 }, (_, i) => {
    const d = day(i - 11),
      ts = list.filter((t) => t.created <= d),
      open = ts.filter((t) => !t.completed || t.completed > d);
    return [
      new Set(
        ts
          .filter((t) => t.created === d || t.completed === d)
          .map((t) => t.project),
      ).size,
      open.length,
      ts.filter((t) => t.completed === d).length,
      open.filter((t) => t.due && t.due < d).length,
    ];
  });
  return (
    <div className="metrics">
      {["Active Projects", "Open Tasks", "Completed", "Overdue Tasks"].map(
        (n, i) => {
          const I = [FolderKanban, ListTodo, CircleCheck, Clock3][i],
            c = accents[i],
            amount = [
              pid ? 1 : projects.length,
              list.filter((t) => t.state !== 4).length,
              list.filter((t) => t.state === 4).length,
              list.filter(late).length,
            ][i];
          return (
            <button
              key={n}
              className="panel stat"
              onClick={() => {
                go("Projects", pid, "List");
                set({ query: ["", "#open", "#done", "#late"][i] });
              }}
            >
              <span>
                <i style={{ color: c }}>
                  <I size={18} />
                </i>
                {tr(n)}
              </span>
              <strong>{amount}</strong>
              <Spark i={i} color={c} values={history.map((v) => v[i])} />
            </button>
          );
        },
      )}
    </div>
  );
}
export function Ring({
  list,
  priority = false,
}: {
  list: Task[];
  priority?: boolean;
}) {
  const { tr } = useApp(),
    [period, range] = useState(0);
  const ts = period
    ? list.filter((t) => t.created >= day(period === 1 ? -6 : -29))
    : list;
  let data = (priority ? priorities : states).map((label, i) => ({
    label,
    color: priority
      ? ["#679dff", "#ffb652", "#ff787b", "#f667b0"][i]
      : colors[i],
    value: ts.filter((t) => (priority ? t.priority : t.state) === i).length,
  }));
  if (!priority) data = [data[4], data[2], data[3], data[1], data[0]];

  return (
    <section className="panel ring">
      <header>
        <h3>{tr(priority ? "Priority" : "Task Overview")}</h3>
        <Pick
          items={["All time", "Last 7 days", "Last 30 days"]}
          label="Tasks"
          value={period}
          on={range}
        />
      </header>
      <div className="ringbody">
        <div className="donut">
          <svg viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r="51"
              fill="none"
              stroke="var(--line)"
              strokeWidth={ts.length ? 0 : 12}
            />
            {data.map((d, index) => {
              const len = (100 * d.value) / (ts.length || 1),
                start =
                  (100 *
                    data
                      .slice(0, index)
                      .reduce((sum, part) => sum + part.value, 0)) /
                  (ts.length || 1);
              return (
                <circle
                  key={d.label}
                  cx="60"
                  cy="60"
                  r="51"
                  fill="none"
                  stroke={d.color}
                  strokeWidth="12"
                  pathLength="100"
                  strokeDasharray={Math.max(0, len - 0.78) + " 100"}
                  strokeDashoffset={-start}
                >
                  <title>
                    {tr(d.label)} · {d.value}
                  </title>
                </circle>
              );
            })}
          </svg>
          <div>
            <strong>{ts.length}</strong>
            <small>{tr("Tasks")}</small>
          </div>
        </div>
        <div className="legend">
          {data.map((d) => (
            <div key={d.label}>
              <i style={{ background: d.color }} />
              {tr(d.label)}
              <b>{d.value}</b>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Activity({
  target = "",
  limit = 1000,
}: {
  target?: string;
  limit?: number;
}) {
  const { space, pref } = useApp();
  const [now] = useState(() => Date.now());
  const logs = space.logs
    .filter(
      (x) =>
        !target ||
        x.target === target ||
        space.tasks.some((t) => t.id === x.target && t.project === target),
    )
    .slice(0, limit);
  return logs.length ? (
    logs.map((l, i) => {
      const t = space.tasks.find((t) => t.id === l.target),
        mins = Math.max(0, Math.floor((now - Date.parse(l.at)) / 60000));
      return (
        <button
          key={i}
          className="event"
          disabled={!t}
          onClick={() => t && edit(t)}
        >
          <Avatar id={l.by} />
          <span>
            <b>{space.people.find((p) => p.id === l.by)?.name}</b> {l.text}
            <small>
              {mins < 60
                ? mins + " min"
                : new Date(l.at).toLocaleString(pref.lang, {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
            </small>
          </span>
        </button>
      );
    })
  ) : (
    <Empty />
  );
}
export function Progress({
  team = false,
  list,
}: {
  team?: boolean;
  list: Task[];
}) {
  const { space, projects, tr, pid } = useApp();
  return (
    <section className="panel">
      <header>
        <h3>{tr(team ? "Team Workload" : "Project Progress")}</h3>
        <More page={team ? "Team" : "Projects"} />
      </header>
      {team
        ? space.people.map((p) => {
            const n = list.filter(
              (t) => t.person === p.id && t.state !== 4,
            ).length;
            return (
              <div key={p.id} className="measure">
                <Avatar id={p.id} />
                {p.name}
                <meter min={0} max={Math.max(n, 10)} value={n} />
                {n}
              </div>
            );
          })
        : projects
            .filter((p) => !pid || p.id === pid)
            .map((p) => {
              const ts = list.filter((t) => t.project === p.id),
                value = progress(ts);
              return (
                <button
                  key={p.id}
                  className="measure"
                  onClick={() => go("Projects", p.id)}
                >
                  <Mark p={p} />
                  <span className="truncate">{p.name}</span>
                  <small>
                    {ts.filter((t) => t.state === 4).length}/{ts.length}{" "}
                    {tr("Tasks").toLowerCase()}
                  </small>
                  <div className="track">
                    <div style={{ width: value + "%", background: p.color }} />
                  </div>
                  {value}%
                </button>
              );
            })}
    </section>
  );
}
function More({ page }: { page: string }) {
  const { tr } = useApp();
  return (
    <button className="link" onClick={() => go(page)}>
      {tr("View all")} <ArrowRight size={14} />
    </button>
  );
}
export function Graph({ list }: { list: Task[] }) {
  const { tr, period, pref } = useApp();
  const data = Array.from({ length: period || 14 }, (_, i) => {
    const d = day(i - (period || 14) + 1);
    return {
      d: fmt(d, pref.lang),
      created: list.filter((t) => t.created === d).length,
      done: list.filter((t) => t.completed === d).length,
    };
  });
  return (
    <section className="panel">
      <header>
        <h3>{tr("Task Activity")}</h3>
        <small style={{ color: accents[0] }}>{tr("Created")}</small>
        <small style={{ color: accents[2] }}>{tr("Completed")}</small>
      </header>
      <ResponsiveContainer width="99%" height={255} minWidth={1}>
        <AreaChart
          data={data}
          margin={{ right: 25, left: -16, top: 20, bottom: 10 }}
        >
          <XAxis dataKey="d" fontSize={11} minTickGap={18} />
          <YAxis fontSize={11} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              background: "var(--panel)",
              borderColor: "var(--line)",
            }}
          />
          <Area
            name={tr("Created")}
            dataKey="created"
            stroke={accents[0]}
            fill={accents[0]}
            fillOpacity={0.16}
          />
          <Area
            name={tr("Completed")}
            dataKey="done"
            stroke={accents[2]}
            fill={accents[2]}
            fillOpacity={0.1}
          />
        </AreaChart>
      </ResponsiveContainer>
    </section>
  );
}
export function Overview({ analytics = false }: { analytics?: boolean }) {
  const { tasks, me, user, tr, pref, projects, pid, period } = useApp(),
    [tab, choose] = useState("Today");
  const list = tasks.filter(
      (t) =>
        (!pid || t.project === pid) &&
        (!period || t.created >= day(1 - period)),
    ),
    mine = tasks.filter((t) => t.person === me && t.state !== 4),
    today = mine.filter((t) => t.due === day()),
    over = mine.filter(late),
    future = mine
      .filter((t) => t.due > day())
      .sort((a, b) => a.due.localeCompare(b.due)),
    hour = new Date().getHours();
  return (
    <div className="stack">
      {analytics ? (
        <div className="flex gap-2 flex-wrap">
          <select
            aria-label="Project"
            value={pid}
            onChange={(e) => set({ pid: e.target.value })}
          >
            <option value="">{tr("All projects")}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Pick
            label="Calendar"
            items={["All time", "Last 7 days", "Last 30 days"]}
            value={[0, 7, 30].indexOf(period)}
            on={(i) => set({ period: [0, 7, 30][i] })}
          />
        </div>
      ) : (
        <section className="sky">
          <small>
            <CalendarDays size={15} />
            {new Date().toLocaleDateString(pref.lang, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </small>
          <h1>
            {tr(
              hour < 12
                ? "Good morning"
                : hour < 18
                  ? "Good afternoon"
                  : "Good evening",
            )}
            , {user.name.split(" ")[0]}
          </h1>
          <p>
            {pref.lang === "ru" ? (
              <>
                На сегодня — {today.length}. Просрочено — {over.length}.
              </>
            ) : (
              <>
                You have{" "}
                <b>
                  {today.length} {today.length === 1 ? "task" : "tasks"} due
                  today
                </b>{" "}
                and <b>{over.length} overdue.</b>
              </>
            )}
          </p>
        </section>
      )}
      <Metrics list={list} />
      {analytics ? (
        <div className="halves">
          <Graph list={list} />
          <Ring list={list} />
          <Ring list={list} priority />
          <Progress list={list} />
          <Progress team list={list} />
        </div>
      ) : (
        <div className="dash">
          <section className="panel">
            <header>
              <h3>{tr("My Tasks")}</h3>
              <More page="My Tasks" />
            </header>
            <Tabs
              items={["Today", "Upcoming", "Overdue"]}
              value={tab}
              on={choose}
            />
            <Rows
              mini
              list={(tab === "Today"
                ? today
                : tab === "Upcoming"
                  ? future
                  : over
              ).slice(0, 5)}
            />
          </section>
          <Ring list={list} />
          <Progress list={list} />
          <section className="panel">
            <header>
              <h3>{tr("Recent Activity")}</h3>
              <More page="Inbox" />
            </header>
            <Activity limit={4} />
          </section>
          <Graph list={list} />
          <Progress team list={list} />
          <section className="panel">
            <header>
              <h3>{tr("Due soon")}</h3>
            </header>
            <Rows
              mini
              list={tasks
                .filter((t) => t.state !== 4 && t.due > day())
                .sort((a, b) => a.due.localeCompare(b.due))
                .slice(0, 6)}
            />
          </section>
        </div>
      )}
    </div>
  );
}
