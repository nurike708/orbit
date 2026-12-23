"use client";
import { useEffect, useState } from "react";
import {
  PanelLeft,
  Plus,
  Search,
  Bell,
  LayoutGrid,
  SquareCheckBig,
  Inbox,
  FolderKanban,
  CalendarDays,
  ChartNoAxesCombined,
  Users,
  Settings,
  ChevronsUpDown,
  ChevronRight,
  Ellipsis,
  Boxes,
  FlaskConical,
} from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import { go, pages, Provider, set, useApp, projectForm } from "../lib/store";
import { Avatar, Logo, Mark } from "./ui";
import { Activity, Overview } from "./overview";
import { Work } from "./work";
import { Manage, Modal } from "./forms";
const nav = [
  LayoutGrid,
  SquareCheckBig,
  Inbox,
  FolderKanban,
  CalendarDays,
  ChartNoAxesCombined,
  Users,
  Settings,
];
function Shell() {
  const a = useApp(),
    { page, small, menu, tr, space, projects, user, real, pref, prefs } = a;
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    sync();
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  const unread = pref.notify
    ? space.logs.filter(
        (l) => l.at > (pref.read[space.id] || "") && l.by !== a.me,
      ).length
    : 0;
  const search = () => set({ modal: "Search" });
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (a.modal) return;
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        search();
        return;
      }
      if (e.key === "Escape") set({ menu: false });
      if (
        a.modal ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)
      )
        return;
      if (e.key === "c") a.newTask();
      if (e.key === "/") {
        e.preventDefault();
        search();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [a]);
  return (
    <MotionConfig reducedMotion="user">
      <div className={"app " + (small ? "small " : "") + (menu ? "show" : "")}>
        {offline && (
          <div className="offline" role="status">
            {tr("Offline")}
          </div>
        )}
        {menu && (
          <button
            className="scrim"
            onClick={() => set({ menu: false })}
            aria-label="Close menu"
          />
        )}
        <aside>
          <Logo />
          <button
            className="workspace"
            title={space.name}
            onClick={() => set({ modal: "Workspace" })}
          >
            <i>{space.logo || <Boxes size={19} />}</i>
            <b className="truncate">{space.name}</b>
            <ChevronsUpDown size={15} />
          </button>
          <nav>
            <label>{tr("Workspace")}</label>
            {pages.map((p, i) => {
              const I = nav[i];
              return (
                <button
                  title={tr(p)}
                  key={p}
                  className={p === page && !a.pid ? "selected" : ""}
                  onClick={() => go(p)}
                >
                  <I />
                  <span>{tr(p)}</span>
                  {i === 2 && !!unread && <em>{unread}</em>}
                </button>
              );
            })}
            <label>
              {tr("Projects")}
              {a.write && (
                <button
                  aria-label={tr("New Project")}
                  onClick={() => projectForm()}
                >
                  <Plus size={15} />
                </button>
              )}
            </label>
            {projects.map((p) => (
              <button
                className={a.pid === p.id ? "selected" : ""}
                title={p.name}
                key={p.id}
                onClick={() => go("Projects", p.id)}
              >
                <Mark p={p} />
                <span className="truncate">{p.name}</span>
              </button>
            ))}
          </nav>
          {!real && (
            <button
              className="demo"
              onClick={() => set({ modal: "Demo mode" })}
            >
              <FlaskConical size={16} />
              <span>{tr("Demo mode")}</span>
              <ChevronRight size={14} />
            </button>
          )}
          <button className="profile" onClick={() => set({ modal: "Profile" })}>
            <Avatar id={user.id} />
            <span className="truncate">
              {user.name}
              <small>{tr(user.role)}</small>
            </span>
            <Ellipsis size={18} />
          </button>
        </aside>
        <main>
          <div className="top">
            <button
              title="Menu"
              onClick={() =>
                innerWidth <= 850
                  ? set({ menu: !menu })
                  : set({ small: !small })
              }
            >
              <PanelLeft size={19} />
            </button>
            <span className="divider" />
            <b className="truncate">{tr(page)}</b>
            <button className="search" onClick={search}>
              <Search size={16} />
              <span>{tr("Search...")}</span>
              <kbd>⌘ K</kbd>
            </button>
            <button
              className="bell"
              title={tr("Inbox")}
              onClick={() => go("Inbox")}
            >
              <Bell size={19} />
              {!!unread && <i />}
            </button>
            {a.write && (
              <button
                className="primary"
                aria-label={tr("New Task")}
                onClick={() => a.newTask()}
              >
                <Plus size={17} />
                <span>{tr("New Task")}</span>
              </button>
            )}
          </div>
          <motion.div
            key={page + a.pid + space.id}
            initial={{ opacity: 0.7, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="content"
          >
            {page === "Overview" || page === "Analytics" ? (
              <Overview analytics={page === "Analytics"} />
            ) : page === "Team" || page === "Settings" ? (
              <Manage />
            ) : page === "Inbox" ? (
              <section className="panel">
                <header>
                  <h3>{tr("Recent Activity")}</h3>
                  <button
                    className="btn"
                    onClick={() =>
                      prefs({
                        read: {
                          ...pref.read,
                          [space.id]: new Date().toISOString(),
                        },
                      })
                    }
                  >
                    {tr("Mark all read")}
                  </button>
                </header>
                <Activity />
              </section>
            ) : (
              <Work />
            )}
          </motion.div>
        </main>
        {a.modal && <Modal key={a.modal + (a.task?.id || "")} />}
      </div>
    </MotionConfig>
  );
}
export default function App({ real = false }) {
  return (
    <Provider real={real}>
      <Shell />
    </Provider>
  );
}
