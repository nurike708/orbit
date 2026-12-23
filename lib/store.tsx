"use client";
import Link from "next/link";
import { createContext, useContext, useState, useEffect, useRef } from "react";
import { create } from "zustand";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { Space, Task, Project, blank, uid, day } from "./model";
import { seed } from "./seed";
import { db, loadSpaces, rpc } from "./cloud";
import { ru } from "./i18n";
export const pages = [
  "Overview",
  "My Tasks",
  "Inbox",
  "Projects",
  "Calendar",
  "Analytics",
  "Team",
  "Settings",
];
export const views = ["List", "Board", "Calendar", "Timeline"];
type UI = {
  page: string;
  pid: string;
  view: string;
  modal: string;
  task?: Task;
  project?: Project;
  menu: boolean;
  small: boolean;
  query: string;
  person: string;
  priority: string;
  period: number;
};
const initial: UI = {
  page: pages[0],
  pid: "",
  view: "List",
  modal: "",
  menu: false,
  small: false,
  query: "",
  person: "",
  priority: "",
  period: 0,
};
const ui = create<UI>(() => initial);
export const set = ui.setState;
export const go = (page: string, pid = "", view = pid ? "Board" : "List") =>
  set({ ...initial, page, pid, view, small: ui.getState().small });
export const edit = (task: Task) => set({ modal: "Task", task });
export const projectForm = (project?: Project) =>
  set({ modal: "Project", project });
export const close = () => set({ modal: "" });
type Pref = {
  lang: string;
  theme: string;
  notify: boolean;
  read: Record<string, string>;
};
const base: Pref = { lang: "en", theme: "Dark", notify: true, read: {} };
function useController(real: boolean, me: string) {
  const key = "orbit-v3-" + me;
  const u = ui(),
    [spaces, update] = useState<Space[]>([]),
    [sid, select] = useState(() =>
      typeof window === "undefined"
        ? ""
        : localStorage.getItem(key + "id") || "",
    ),
    [pref, preferences] = useState<Pref>(() => {
      try {
        return {
          ...base,
          ...JSON.parse(localStorage.getItem(key + "pref") || "{}"),
        };
      } catch {
        return base;
      }
    }),
    [msg, toast] = useState(""),
    [saving, busy] = useState(false),
    lock = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (text: string) => {
    toast(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => toast(""), 3600);
  };

  const q = useQuery({
    queryKey: [key],
    queryFn: async () => {
      if (real) {
        let data = await loadSpaces();
        if (!data.length) {
          const user = (await db!.auth.getUser()).data.user!;
          await rpc("orbit_create", {
            wid: uid(),
            title: "My workspace",
            username: user.email!.split("@")[0],
          });
          data = await loadSpaces();
        }
        return data;
      }
      return (
        (JSON.parse(localStorage.getItem(key) || "null") as Space[]) || [seed()]
      );
    },
    retry: false,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (q.data && !lock.current) update(q.data);
  }, [q.data]);
  const { refetch } = q;
  useEffect(() => {
    if (!real) return;
    db!
      .from("user_preferences")
      .select("settings")
      .maybeSingle()
      .then((r) => {
        if (r.data) preferences({ ...base, ...r.data.settings });
      });
    const channel = db!
      .channel("ws-" + me)
      .on(
        "postgres_changes",
        { schema: "public", table: "workspaces", event: "*" },
        () => {
          if (!lock.current) refetch();
        },
      )
      .subscribe();
    return () => {
      void db!.removeChannel(channel);
    };
  }, [me, real, refetch]);
  const space = spaces.find((s) => s.id === sid) || spaces[0],
    user = space?.people.find((p) => p.id === me),
    admin = ["Owner", "Admin"].includes(user?.role || ""),
    write = !!user && user.role !== "Viewer";
  const tr = (s: string) => (pref.lang === "ru" ? ru[s] || s : s);
  function switchTo(id: string) {
    select(id);
    localStorage.setItem(key + "id", id);
    go("Overview");
  }
  function prefs(p: Partial<Pref>) {
    const next = { ...pref, ...p };
    preferences(next);
    localStorage.setItem(key + "pref", JSON.stringify(next));
    if (real)
      db!
        .from("user_preferences")
        .upsert({ user_id: me, settings: next })
        .then((r) => {
          if (r.error) show(r.error.message);
        });
  }
  async function save(
    change: Partial<Space>,
    text: string,
    target = "",
    add = false,
  ) {
    if (lock.current || (!add && !write)) {
      show(tr("Read only"));
      return false;
    }
    if (
      !add &&
      !admin &&
      (change.people || change.name || change.logo || change.description)
    ) {
      show(tr("Read only"));
      return false;
    }
    if (
      real &&
      u.modal === "Task" &&
      u.task?.name &&
      JSON.stringify(space.tasks.find((t) => t.id === u.task?.id)) !==
        JSON.stringify(u.task)
    ) {
      show("Task changed. Reopen the task.");
      return false;
    }
    if (
      real &&
      u.modal === "Project" &&
      u.project &&
      JSON.stringify(space.projects.find((p) => p.id === u.project?.id)) !==
        JSON.stringify(u.project)
    ) {
      show("Project changed. Reopen the project.");
      return false;
    }
    const log = { text, by: me, at: new Date().toISOString(), target };
    const next = add
      ? (change as Space)
      : {
          ...space,
          ...change,
          version: space.version + 1,
          logs: [log, ...space.logs],
        };
    const all = add
      ? [...spaces, next]
      : spaces.map((s) => (s.id === space.id ? next : s));
    lock.current = true;
    busy(true);
    update(all);
    try {
      if (real) {
        if (add)
          await rpc("orbit_create", {
            wid: next.id,
            title: next.name,
            username: user!.name,
          });
        else
          await rpc("orbit_save", {
            wid: space.id,
            expected: space.version,
            payload: next,
            event_text: text,
            subject: target,
          });
        update(await loadSpaces());
      } else localStorage.setItem(key, JSON.stringify(all));
      if (add) switchTo(next.id);
      show(tr("Saved"));
      return true;
    } catch (e) {
      update(spaces);
      show(e instanceof Error ? e.message : "Save failed");
      if (real) void q.refetch();
      return false;
    } finally {
      lock.current = false;
      busy(false);
    }
  }
  const projects = space?.projects.filter((p) => !p.archive) || [],
    tasks =
      space?.tasks.filter((t) => projects.some((p) => p.id === t.project)) ||
      [];
  function newTask(
    state = 1,
    due = day(),
    person = me,
    priority = 1,
    pid = u.pid || projects[0]?.id,
  ) {
    if (!write) return show(tr("Read only"));
    if (!pid) return projectForm();
    edit({
      id: uid(),
      name: "",
      description: "",
      author: me,
      person,
      project: pid,
      state,
      due,
      start: due && due < day() ? due : day(),
      created: day(),
      completed: "",
      priority,
      labels: [],
      subs: [],
      comments: [],
    });
  }
  return {
    ...u,
    show,
    spaces,
    space,
    me,
    user: user!,
    pref,
    prefs,
    write,
    admin,
    save,
    saving,
    msg,
    real,
    tr,
    projects,
    tasks,
    newTask,
    switchTo,
    error: q.error,
    reset() {
      localStorage.removeItem(key);
      localStorage.removeItem(key + "id");
      localStorage.removeItem(key + "pref");
      location.reload();
    },
    addSpace: (name: string) => save(blank(me, name, user!.name), "", "", true),
  };
}
const ctx = createContext<ReturnType<typeof useController> | null>(null);
export const useApp = () => useContext(ctx)!;
function Session({
  real,
  me,
  children,
}: {
  real: boolean;
  me: string;
  children: React.ReactNode;
}) {
  const a = useController(real, me);
  useEffect(() => {
    document.documentElement.lang = a.pref.lang;
    document.documentElement.dataset.theme = a.pref.theme;
  }, [a.pref]);
  if (a.error)
    return (
      <center>
        {a.error.message}{" "}
        {real ? (
          <a href="/auth">Sign in</a>
        ) : (
          <button onClick={() => confirm(a.tr("Are you sure?")) && a.reset()}>
            {a.tr("Reset demo")}
          </button>
        )}{" "}
        <Link href="/">Demo</Link>
      </center>
    );
  if (!a.user) return <Loading />;
  return (
    <ctx.Provider value={a}>
      {children}
      {(a.saving || a.msg) && (
        <div role="status" className="toast">
          {a.saving ? a.tr("Saving…") : a.msg}
        </div>
      )}
    </ctx.Provider>
  );
}
function Loading() {
  return <div className="loading animate-pulse" />;
}
export function Provider({
  real = false,
  children,
}: {
  real?: boolean;
  children: React.ReactNode;
}) {
  const [client] = useState(() => new QueryClient()),
    [me, setMe] = useState(real ? "" : "0");
  useEffect(() => {
    if (real) {
      if (!db) {
        location.replace("/auth");
        return;
      }
      db.auth
        .getUser()
        .then(({ data }) =>
          data.user ? setMe(data.user.id) : location.replace("/auth"),
        );
      const { data } = db.auth.onAuthStateChange((e) => {
        if (e === "SIGNED_OUT") location.replace("/auth");
      });
      return () => data.subscription.unsubscribe();
    }
  }, [real]);
  return (
    <QueryClientProvider client={client}>
      {me ? (
        <Session real={real} me={me}>
          {children}
        </Session>
      ) : (
        <Loading />
      )}
    </QueryClientProvider>
  );
}
