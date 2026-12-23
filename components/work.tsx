import { useState } from "react";
import {
  DndContext,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
  pointerWithin,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  GripVertical,
  MessageSquare,
  Settings,
  Download,
} from "lucide-react";
import {
  day,
  fmt,
  move,
  parse,
  priorities,
  states,
  Task,
  colors,
} from "../lib/model";
import { edit, go, set, useApp, views, projectForm } from "../lib/store";
import { Avatar, Badge, Mark, Pick, Rows, Tabs } from "./ui";
import { Activity } from "./overview";
function Card({ t }: { t: Task }) {
  const { write, pref } = useApp(),
    {
      setNodeRef,
      setActivatorNodeRef,
      attributes,
      listeners,
      transform: v,
    } = useDraggable({ id: t.id, disabled: !write }),
    { isOver, setNodeRef: dropRef } = useDroppable({ id: t.id });
  return (
    <div className={"card " + (isOver ? "over" : "")} ref={dropRef}>
      <div
        ref={setNodeRef}
        style={
          v
            ? {
                transform: "translate(" + v.x + "px," + v.y + "px)",
                zIndex: 20,
              }
            : undefined
        }
      >
        <div>
          <Badge t={t} />
          <button
            className="handle"
            aria-label={"Move " + t.name}
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
          >
            <GripVertical size={17} />
          </button>
        </div>
        <button className="cardtitle" onClick={() => edit(t)}>
          {t.name}
        </button>
        <small>{t.labels.join(" · ")}</small>
        <div>
          <Avatar id={t.person} />
          <CalendarDays size={13} />
          {fmt(t.due, pref.lang)}
          {!!t.comments.length && (
            <>
              <MessageSquare size={13} />
              {t.comments.length}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
function Column({
  label,
  ts,
  i,
  add,
}: {
  label: string;
  ts: Task[];
  i: number;
  add: () => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: "col" + i }),
    { write, tr } = useApp();
  return (
    <div ref={setNodeRef} className={"column " + (isOver ? "over" : "")}>
      <header>
        <i style={{ background: colors[i % 5] }} />
        {tr(label)} <small>{ts.length}</small>
        {write && (
          <button onClick={add} title={tr("Add task")}>
            <Plus size={17} />
          </button>
        )}
      </header>
      {ts.map((t) => (
        <Card key={t.id} t={t} />
      ))}
      {write && (
        <button className="btn" onClick={add}>
          <Plus size={14} />
          {tr("Add task")}
        </button>
      )}
    </div>
  );
}
export function Board({ list }: { list: Task[] }) {
  const { space, save, newTask, tr } = useApp(),
    [group, g] = useState(0),
    sensors = useSensors(
      useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    );
  const labels = [states, priorities, space.people.map((p) => p.name)][group],
    which = (t: Task) =>
      [t.state, t.priority, space.people.findIndex((p) => p.id === t.person)][
        group
      ];
  function end({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const other = list.find((t) => t.id === over.id),
      i = other ? which(other) : +String(over.id).slice(3),
      t = list.find((t) => t.id === active.id)!;
    if (!labels[i]) return;
    save(
      {
        tasks: move(
          space.tasks,
          t.id,
          String(over.id),
          group === 0
            ? { state: i }
            : group === 1
              ? { priority: i }
              : { person: space.people[i].id },
        ),
      },
      "moved " + t.name + " → " + labels[i],
      t.id,
    );
  }
  return (
    <>
      <div>
        {tr("Group by")}{" "}
        <Pick
          label="Group by"
          value={group}
          on={g}
          items={["Status", "Priority", "Assignee"]}
        />
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragEnd={end}
      >
        <div className="board">
          {labels.map((l, i) => (
            <Column
              key={i}
              i={i}
              label={l}
              ts={list.filter((t) => which(t) === i)}
              add={() =>
                newTask(
                  group === 0 ? i : 1,
                  day(),
                  group === 2 ? space.people[i].id : undefined,
                  group === 1 ? i : 1,
                )
              }
            />
          ))}
        </div>
      </DndContext>
    </>
  );
}
function Dates({ list, timeline }: { list: Task[]; timeline: boolean }) {
  const { tr, pref, newTask, write, projects, pid } = useApp(),
    [week, w] = useState(false),
    [date, d] = useState(day()),
    [zoom, z] = useState(34),
    a = parse(date),
    first = week || timeline ? a : new Date(a.getFullYear(), a.getMonth(), 1),
    begin = parse(day(timeline ? -7 : -(first.getDay() + 6) % 7, first)),
    days = Array.from({ length: timeline ? 60 : week ? 7 : 42 }, (_, i) =>
      day(i, begin),
    ),
    step = (n: number) =>
      d(
        week || timeline
          ? day(7 * n, a)
          : day(0, new Date(a.getFullYear(), a.getMonth() + n, 1)),
      );
  return (
    <section className="panel dates">
      <header>
        <button onClick={() => step(-1)}>
          <ChevronLeft />
        </button>
        <b>
          {a.toLocaleDateString(pref.lang, { month: "long", year: "numeric" })}
        </b>
        <button onClick={() => step(1)}>
          <ChevronRight />
        </button>
        <button className="btn" onClick={() => d(day())}>
          {tr("Today")}
        </button>
        {timeline ? (
          <input
            type="range"
            aria-label="Zoom"
            min={24}
            max={90}
            value={zoom}
            onChange={(e) => z(+e.target.value)}
          />
        ) : (
          <Tabs
            items={["Month", "Week"]}
            value={week ? "Week" : "Month"}
            on={(v) => w(v === "Week")}
          />
        )}
      </header>
      <div className="scroll">
        {timeline ? (
          <div style={{ width: 60 * zoom }}>
            <div className="flex">
              {days.map((x) => (
                <small style={{ width: zoom }} key={x} title={x}>
                  {x.slice(-2)}
                </small>
              ))}
            </div>
            {projects
              .filter((p) => !pid || pid === p.id)
              .map((p) => (
                <div key={p.id}>
                  <button
                    className="sticky left-0 btn"
                    onClick={() => projectForm(p)}
                  >
                    <Mark p={p} />
                    {p.name} · {fmt(p.due, pref.lang)}
                  </button>
                  {list
                    .filter(
                      (t) =>
                        t.project === p.id &&
                        t.due >= days[0] &&
                        (t.start || t.due) <= days[59],
                    )
                    .map((t) => {
                      const start = Math.max(0, days.indexOf(t.start || t.due)),
                        end = t.due > days[59] ? 60 : days.indexOf(t.due) + 1;
                      return (
                        <button
                          title={t.name}
                          className="bar truncate"
                          key={t.id}
                          onClick={() => edit(t)}
                          style={{
                            marginLeft: start * zoom,
                            width: zoom * (end - start),
                            background: p.color + "44",
                            borderLeft: "3px solid " + p.color,
                          }}
                        >
                          {t.name}
                        </button>
                      );
                    })}
                </div>
              ))}
          </div>
        ) : (
          <div className="calendar">
            {days.map((x) => (
              <div key={x} className={x === day() ? "over" : ""}>
                <button disabled={!write} onClick={() => newTask(1, x)}>
                  {parse(x).toLocaleDateString(pref.lang, {
                    weekday: "short",
                    day: "numeric",
                  })}{" "}
                  {write && "+"}
                </button>
                {list
                  .filter((t) => t.due === x)
                  .map((t) => (
                    <button
                      key={t.id}
                      style={{ borderLeft: "2px solid " + colors[t.state] }}
                      onClick={() => edit(t)}
                    >
                      {t.name}
                    </button>
                  ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
export function csv(ts: Task[]) {
  const a = document.createElement("a");
  a.download = "orbit.csv";
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          [
            [
              "ID",
              "Task",
              "Status",
              "Priority",
              "Start",
              "Due",
              "Description",
              "Labels",
            ],
            ...ts.map((t) => [
              t.id,
              t.name,
              states[t.state],
              priorities[t.priority],
              t.start,
              t.due,
              t.description,
              t.labels.join(", "),
            ]),
          ]
            .map((row) =>
              row
                .map(
                  (v) =>
                    '"' +
                    v.replace(/^([=+@\-\t\r])/, "'$1").replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
export function Work() {
  const {
    page,
    view,
    pid,
    person,
    priority,
    projects,
    tasks,
    space,
    me,
    tr,
    query,
    write,
  } = useApp();
  const p = projects.find((x) => x.id === pid),
    v = page === "Calendar" ? "Calendar" : view;
  const list = tasks.filter(
    (t) =>
      (page !== "My Tasks" || t.person === me) &&
      (!pid || t.project === pid) &&
      (!person || t.person === person) &&
      (!priority || String(t.priority) === priority) &&
      (query === "#open"
        ? t.state !== 4
        : query === "#done"
          ? t.state === 4
          : query === "#late"
            ? !!t.due && t.due < day() && t.state !== 4
            : (t.name + " " + t.labels.join(" "))
                .toLowerCase()
                .includes(query.toLowerCase())),
  );
  return (
    <div className="stack">
      <div className="tools">
        <h2>
          {p && <Mark p={p} />}
          {p?.name || tr(page)}
        </h2>
        {p && (
          <button className="btn" onClick={() => projectForm(p)}>
            <Settings size={16} />
            {tr("Manage")}
          </button>
        )}
        {page === "Projects" && write && (
          <button className="btn" onClick={() => projectForm()}>
            <Plus size={16} />
            {tr("New Project")}
          </button>
        )}
        <button className="btn" onClick={() => csv(list)}>
          <Download size={15} />
          CSV
        </button>
      </div>
      {page === "Projects" && !p && (
        <div className="tools">
          {space.projects.map((x) => (
            <button
              key={x.id}
              className="btn"
              onClick={() =>
                x.archive ? projectForm(x) : go("Projects", x.id)
              }
            >
              <Mark p={x} />
              {x.name}
              {x.archive && " · " + tr("Archived")}
            </button>
          ))}
        </div>
      )}
      <div className="tools">
        {page !== "Calendar" && (
          <Tabs items={views} value={v} on={(view) => set({ view })} />
        )}
        <input
          type="search"
          placeholder={tr("Search...")}
          value={query}
          onChange={(e) => set({ query: e.target.value })}
        />
        <select
          aria-label="Project"
          value={pid}
          onChange={(e) => set({ pid: e.target.value })}
        >
          <option value="">{tr("All projects")}</option>
          {projects.map((x) => (
            <option value={x.id} key={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Assignee"
          value={person}
          onChange={(e) => set({ person: e.target.value })}
        >
          <option value="">{tr("Assignee")}</option>
          {space.people.map((x) => (
            <option value={x.id} key={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Priority"
          value={priority}
          onChange={(e) => set({ priority: e.target.value })}
        >
          <option value="">{tr("Priority")}</option>
          {priorities.map((x, i) => (
            <option value={i} key={x}>
              {tr(x)}
            </option>
          ))}
        </select>
      </div>
      {v === "Board" ? (
        <Board list={list} />
      ) : v === "List" ? (
        <section className="panel">
          <Rows list={list} />
        </section>
      ) : (
        <Dates list={list} timeline={v === "Timeline"} />
      )}
      {p && (
        <section className="panel">
          <header>
            <h3>{tr("Recent Activity")}</h3>
          </header>
          <Activity target={pid} limit={8} />
        </section>
      )}
    </div>
  );
}
