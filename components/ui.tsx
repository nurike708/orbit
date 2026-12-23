import Image from "next/image";
import {
  Box,
  Layers,
  Globe,
  Smartphone,
  PenTool,
  CodeXml,
  Check,
  Circle,
  CircleDashed,
  CircleDot,
  Clock3,
  CircleCheck,
  ChevronsUp,
  Equal,
  ChevronDown,
  AlertCircle,
  Orbit,
} from "lucide-react";
import { useApp, edit } from "../lib/store";
import {
  colors,
  day,
  fmt,
  late,
  priorities,
  Project,
  states,
  Task,
} from "../lib/model";
export function Logo() {
  return (
    <a className="brand" href="/home">
      <svg
        viewBox="0 0 40 40"
        width="36"
        height="36"
        fill="none"
        stroke="currentColor"
      >
        <circle cx="20" cy="20" r="13" strokeWidth="5" />
        <ellipse
          cx="20"
          cy="20"
          rx="22"
          ry="6"
          transform="rotate(-38 20 20)"
          strokeWidth="2.5"
        />
        <circle cx="32" cy="7" r="3.5" fill="currentColor" stroke="none" />
      </svg>
      <b>Orbit</b>
    </a>
  );
}
export function Avatar({ id }: { id: string }) {
  const { space } = useApp(),
    p = space.people.find((x) => x.id === id);
  return p?.pic != null ? (
    <Image
      width={36}
      height={36}
      unoptimized
      className="avatar"
      alt={p.name}
      title={p.name}
      src={"/" + p.pic + ".jpg"}
    />
  ) : (
    <span className="avatar" title={p?.name}>
      {p?.name.slice(0, 2)}
    </span>
  );
}
export const icons = [Layers, Smartphone, PenTool, CodeXml, Globe, Box];
export function Mark({ p }: { p: Project }) {
  const I = icons[p.icon];
  return (
    <span className="mark" style={{ color: p.color }}>
      <I size={15} />
    </span>
  );
}
export function Badge({ t, status = false }: { t: Task; status?: boolean }) {
  const { tr } = useApp(),
    i = status ? t.state : t.priority,
    I = (
      status
        ? [CircleDashed, Circle, Clock3, CircleDot, CircleCheck]
        : [ChevronDown, Equal, ChevronsUp, AlertCircle]
    )[i];
  return (
    <span
      className="badge"
      style={{
        color: status
          ? colors[i]
          : ["#63acff", "#fabb58", "#ff797e", "#ef609c"][i],
      }}
    >
      <I size={14} />
      {tr((status ? states : priorities)[i])}
    </span>
  );
}
export function Rows({ list, mini = false }: { list: Task[]; mini?: boolean }) {
  const { space, save, tr, pref, write } = useApp();
  return list.length ? (
    list.map((t) => {
      const p = space.projects.find((p) => p.id === t.project)!;
      return (
        <div key={t.id} className={"taskrow " + (mini ? "mini" : "")}>
          <button
            disabled={!write}
            aria-label={tr("Done") + " " + t.name}
            className={"tick " + (t.state === 4 ? "done" : "")}
            onClick={() => {
              const done = t.state !== 4;
              save(
                {
                  tasks: space.tasks.map((x) =>
                    x === t
                      ? {
                          ...x,
                          state: done ? 4 : 1,
                          completed: done ? day() : "",
                        }
                      : x,
                  ),
                },
                (done ? "completed " : "reopened ") + t.name,
                t.id,
              );
            }}
          >
            {t.state === 4 && <Check size={13} />}
          </button>
          <button className="rowbody" onClick={() => edit(t)}>
            <span className="truncate">{t.name}</span>
            <small className="projectname">
              <Mark p={p} />
              <span className="truncate">{p.name}</span>
            </small>
            <Badge t={t} />
            {!mini && (
              <>
                <Badge t={t} status />
                <Avatar id={t.person} />
              </>
            )}
            <small className={late(t) ? "red" : ""}>
              {t.due === day() ? tr("Today") : fmt(t.due, pref.lang)}
            </small>
          </button>
        </div>
      );
    })
  ) : (
    <Empty />
  );
}
export function Empty() {
  const { tr } = useApp();
  return (
    <div className="empty">
      <Orbit />
      {tr("No results")}
    </div>
  );
}
export function Tabs({
  items,
  value,
  on,
}: {
  items: string[];
  value: string;
  on: (v: string) => void;
}) {
  const { tr } = useApp();
  return (
    <div className="tabs">
      {items.map((i) => (
        <button
          key={i}
          className={i === value ? "active" : ""}
          onClick={() => on(i)}
        >
          {tr(i)}
        </button>
      ))}
    </div>
  );
}
export function Pick({
  items,
  value,
  on,
  label,
}: {
  items: string[];
  value: number;
  on: (v: number) => void;
  label: string;
}) {
  const { tr } = useApp();
  return (
    <select
      aria-label={tr(label)}
      value={value}
      onChange={(e) => on(+e.target.value)}
    >
      {items.map((i, k) => (
        <option value={k} key={i}>
          {tr(i)}
        </option>
      ))}
    </select>
  );
}
