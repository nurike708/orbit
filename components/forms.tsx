import { useEffect, useRef, useState } from "react";
import { X, Check } from "lucide-react";
import { close, edit, go, pages, projectForm, set, useApp } from "../lib/store";
import {
  day,
  pc,
  priorities,
  project,
  roles,
  states,
  task,
  uid,
} from "../lib/model";
import { db, rpc } from "../lib/cloud";
import { Activity } from "./overview";
import { Avatar, icons, Pick } from "./ui";
import { csv } from "./work";
function TaskForm() {
  const {
      task: current,
      space,
      me,
      projects,
      save,
      show,
      tr,
      write,
      saving,
    } = useApp(),
    [t, u] = useState(current!),
    [comment, c] = useState(""),
    [sub, s] = useState(""),
    [labels, l] = useState(t.labels.join(", ")),
    old = space.tasks.find((x) => x.id === t.id);
  const subs = sub.trim()
    ? [...t.subs, { name: sub.trim(), done: false }]
    : t.subs;
  async function submit() {
    const check = task.safeParse({
      ...t,
      labels: Array.from(
        new Set(
          labels
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ),
      subs,
      completed: t.state === 4 ? t.completed || day() : "",
      comments: comment.trim()
        ? [
            ...t.comments,
            { by: me, at: new Date().toISOString(), text: comment.trim() },
          ]
        : t.comments,
    });
    if (!check.success) return show(check.error.issues[0].message);
    const item = check.data;
    if (
      await save(
        {
          tasks: old
            ? space.tasks.map((x) => (x.id === t.id ? item : x))
            : [item, ...space.tasks],
        },
        (comment.trim()
          ? "commented on "
          : !old
            ? "created "
            : old.state !== t.state
              ? "moved to " + states[t.state] + " · "
              : "edited ") +
          item.name +
          (comment.includes("@") ? " · " + comment.slice(0, 130) : ""),
        item.id,
      )
    )
      close();
  }
  return (
    <>
      <small>
        {t.id} · {tr("Author")} ·{" "}
        {space.people.find((p) => p.id === t.author)?.name}
      </small>
      <fieldset disabled={!write}>
        <label>
          {tr("Name")}
          <input
            autoFocus
            value={t.name}
            onChange={(e) => u({ ...t, name: e.target.value })}
          />
        </label>
        <label>
          {tr("Description")}
          <textarea
            value={t.description}
            onChange={(e) => u({ ...t, description: e.target.value })}
          />
        </label>
        <div className="fields">
          <label>
            {tr("Project")}
            <select
              value={t.project}
              onChange={(e) => u({ ...t, project: e.target.value })}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {tr("Assignee")}
            <select
              value={t.person}
              onChange={(e) => u({ ...t, person: e.target.value })}
            >
              {space.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {tr("Status")}
            <Pick
              label="Status"
              items={states}
              value={t.state}
              on={(state) => u({ ...t, state })}
            />
          </label>
          <label>
            {tr("Priority")}
            <Pick
              label="Priority"
              items={priorities}
              value={t.priority}
              on={(priority) => u({ ...t, priority })}
            />
          </label>
          <label>
            {tr("Start")}
            <input
              type="date"
              value={t.start}
              onChange={(e) => u({ ...t, start: e.target.value })}
            />
          </label>
          <label>
            {tr("Deadline")}
            <input
              type="date"
              value={t.due}
              onChange={(e) => u({ ...t, due: e.target.value })}
            />
          </label>
        </div>
        <label>
          {tr("Labels")}
          <input value={labels} onChange={(e) => l(e.target.value)} />
        </label>
        <h4>{tr("Subtasks")}</h4>
        {t.subs.map((j, i) => (
          <div className="line" key={i}>
            <input
              type="checkbox"
              checked={j.done}
              onChange={() =>
                u({
                  ...t,
                  subs: t.subs.map((x) =>
                    j === x ? { ...x, done: !x.done } : x,
                  ),
                })
              }
            />
            {j.name}
            <button
              onClick={() => u({ ...t, subs: t.subs.filter((x) => j !== x) })}
            >
              <X size={15} />
            </button>
          </div>
        ))}
        <div className="line">
          <input
            value={sub}
            placeholder={tr("Subtasks")}
            onChange={(e) => s(e.target.value)}
          />
          <button
            className="btn"
            onClick={() => {
              u({ ...t, subs });
              s("");
            }}
          >
            {tr("Add")}
          </button>
        </div>
        <h4>{tr("Comments")}</h4>
        {t.comments.map((j, i) => (
          <div className="line" key={i}>
            <Avatar id={j.by} />
            {j.text}
          </div>
        ))}
        <input
          list="mentions"
          placeholder={tr("New comment") + " · @"}
          value={comment}
          onChange={(e) => c(e.target.value)}
        />
        <datalist id="mentions">
          {space.people.map((p) => (
            <option key={p.id} value={"@" + p.name + " "} />
          ))}
        </datalist>
        {old && (
          <details>
            <summary>{tr("History")}</summary>
            <Activity target={t.id} />
          </details>
        )}
        <footer>
          {old && (
            <button
              className="red"
              onClick={async () => {
                if (
                  confirm(tr("Are you sure?")) &&
                  (await save(
                    { tasks: space.tasks.filter((x) => x.id !== t.id) },
                    "deleted " + t.name,
                    t.id,
                  ))
                )
                  close();
              }}
            >
              {tr("Delete")}
            </button>
          )}
          <button className="btn" onClick={close}>
            {tr("Cancel")}
          </button>
          <button className="primary" disabled={saving} onClick={submit}>
            {tr("Save")}
          </button>
        </footer>
      </fieldset>
    </>
  );
}
function ProjectForm() {
  const { project: old, space, me, show, tr, save, write } = useApp(),
    [p, u] = useState(
      () =>
        old || {
          id: uid(),
          name: "",
          color: pc[0],
          members: [me],
          description: "",
          icon: 0,
          due: "",
          archive: false,
        },
    );
  async function submit(op = "") {
    const check = project.safeParse(p);
    if (!check.success) return show(check.error.issues[0].message);
    if ((op === "Delete" || op === "Archive") && !confirm(tr("Are you sure?")))
      return;
    const item = { ...check.data, archive: op ? op === "Archive" : p.archive };
    if (
      await save(
        {
          projects: !old
            ? [...space.projects, item]
            : op === "Delete"
              ? space.projects.filter((x) => x.id !== p.id)
              : space.projects.map((x) => (x.id === p.id ? item : x)),
          tasks:
            op === "Delete"
              ? space.tasks.filter((t) => t.project !== p.id)
              : space.tasks,
        },
        (op || "Saved") + " · " + p.name,
        p.id,
      )
    )
      go("Projects", item.archive || op === "Delete" ? "" : p.id);
  }
  return (
    <fieldset disabled={!write}>
      <label>
        {tr("Name")}
        <input
          autoFocus
          value={p.name}
          onChange={(e) => u({ ...p, name: e.target.value })}
        />
      </label>
      <label>
        {tr("Description")}
        <textarea
          value={p.description}
          onChange={(e) => u({ ...p, description: e.target.value })}
        />
      </label>
      <label>
        {tr("Deadline")}
        <input
          type="date"
          value={p.due}
          onChange={(e) => u({ ...p, due: e.target.value })}
        />
      </label>
      <div className="line">
        {tr("Color")}
        <input
          type="color"
          value={p.color}
          onChange={(e) => u({ ...p, color: e.target.value })}
        />
        {icons.map((I, i) => (
          <button
            className="btn"
            style={{ color: p.icon === i ? p.color : undefined }}
            key={i}
            onClick={() => u({ ...p, icon: i })}
          >
            <I size={17} />
          </button>
        ))}
      </div>
      <h4>{tr("Members")}</h4>
      <div className="fields">
        {space.people.map((x) => (
          <button
            key={x.id}
            className="line"
            onClick={() =>
              u({
                ...p,
                members: p.members.includes(x.id)
                  ? p.members.filter((y) => y !== x.id)
                  : [...p.members, x.id],
              })
            }
          >
            <Avatar id={x.id} />
            {x.name}
            {p.members.includes(x.id) && <Check size={15} />}
          </button>
        ))}
      </div>
      <footer>
        {old && (
          <>
            <button className="red" onClick={() => submit("Delete")}>
              {tr("Delete")}
            </button>
            <button
              className="btn"
              onClick={() => submit(p.archive ? "Restore" : "Archive")}
            >
              {tr(p.archive ? "Restore" : "Archive")}
            </button>
          </>
        )}
        <button className="primary" onClick={() => submit()}>
          {tr("Save")}
        </button>
      </footer>
    </fieldset>
  );
}
function Palette() {
  const { newTask, prefs, pref, tr, tasks, projects, space } = useApp(),
    [q, s] = useState("");
  let actions: [string, () => void][] = [
    ["New Task", () => newTask()],
    ["New Project", () => projectForm()],
    [
      "Change theme",
      () => {
        prefs({ theme: pref.theme === "Dark" ? "Light" : "Dark" });
        close();
      },
    ],
    ...pages.map((p): [string, () => void] => [p, () => go(p)]),
  ];
  projects.forEach((p) => actions.push([p.name, () => go("Projects", p.id)]));
  space.people.forEach((p) =>
    actions.push([
      p.name,
      () => {
        go("Projects");
        set({ person: p.id });
      },
    ]),
  );
  tasks.forEach((t) =>
    actions.push([
      t.name + " · " + t.labels.join(", ") + " · " + t.id,
      () => edit(t),
    ]),
  );
  actions = actions.filter(([k]) =>
    tr(k).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <input
        autoFocus
        placeholder={tr("Search...")}
        value={q}
        onChange={(e) => s(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            actions[0]?.[1]();
          }
        }}
      />
      {actions.slice(0, 40).map(([k, fn], i) => (
        <button className="result" key={i} onClick={fn}>
          {tr(k)}
        </button>
      ))}
      {!actions.length && tr("No results")}
    </>
  );
}
function Simple() {
  const {
      modal,
      spaces,
      switchTo,
      addSpace,
      user,
      space,
      save,
      tr,
      reset,
      real,
      me,
      show,
    } = useApp(),
    [name, n] = useState(modal === "Profile" ? user.name : "");
  if (modal === "Demo mode")
    return (
      <>
        <p>
          {tr("Demo mode")} · {space.name}
        </p>
        <p>
          {tr("Demo info") === "Demo info"
            ? "This fictional workspace is saved in this browser only. Use sample data. Reset clears all local demo workspaces."
            : tr("Demo info")}
        </p>
        <button
          className="btn"
          onClick={() => {
            if (confirm(tr("Are you sure?"))) reset();
          }}
        >
          {tr("Reset demo")}
        </button>
        <a className="primary" href="/home">
          {tr("About Orbit")}
        </a>
      </>
    );
  if (modal === "Workspace")
    return (
      <>
        {spaces.map((s) => (
          <button className="btn" key={s.id} onClick={() => switchTo(s.id)}>
            {s.name}
            {s === space && <Check size={15} />}
          </button>
        ))}
        <label>
          {tr("New Workspace")}
          <input value={name} onChange={(e) => n(e.target.value)} />
        </label>
        <button
          className="primary"
          disabled={!name.trim()}
          onClick={() => addSpace(name.trim())}
        >
          {tr("Save")}
        </button>
      </>
    );
  return (
    <>
      <label>
        {tr("Profile")}
        <input value={name} onChange={(e) => n(e.target.value)} />
      </label>
      <button
        disabled={!name.trim()}
        className="primary"
        onClick={async () => {
          if (real) {
            try {
              await rpc("orbit_profile", { username: name.trim() });
              location.reload();
            } catch (e) {
              show(String(e));
            }
          } else if (
            await save(
              {
                people: space.people.map((p) =>
                  p.id === me ? { ...p, name: name.trim() } : p,
                ),
              },
              "updated profile",
            )
          )
            close();
        }}
      >
        {tr("Save")}
      </button>
      <button className="btn" onClick={() => go("Settings")}>
        {tr("Settings")}
      </button>
      {real ? (
        <button className="btn" onClick={() => db!.auth.signOut()}>
          {tr("Sign out")}
        </button>
      ) : (
        <a href="/home">{tr("About Orbit")}</a>
      )}
    </>
  );
}
export function Modal() {
  const { modal, tr, msg } = useApp(),
    ref = useRef<HTMLDialogElement>(null),
    dirty = useRef(false);
  const dismiss = () => {
    if (!dirty.current || confirm(tr("Discard changes?"))) close();
  };
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus();
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onInput={() => {
        if (modal !== "Search") dirty.current = true;
      }}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
    >
      <div className="form">
        <header>
          <h3>{tr(modal)}</h3>
          <button aria-label="Close" onClick={dismiss}>
            <X size={19} />
          </button>
        </header>
        {msg && msg !== tr("Saved") && <div role="alert">{msg}</div>}
        {modal === "Task" ? (
          <TaskForm />
        ) : modal === "Project" ? (
          <ProjectForm />
        ) : modal === "Search" ? (
          <Palette />
        ) : (
          <Simple />
        )}
      </div>
    </dialog>
  );
}
export function Manage() {
  const {
      page,
      pref,
      prefs,
      tr,
      space,
      real,
      save,
      user,
      admin,
      tasks,
      show,
      reset,
    } = useApp(),
    [name, n] = useState(space.name),
    [desc, d] = useState(space.description),
    [logo, l] = useState(space.logo),
    [email, e] = useState(""),
    [role, r] = useState(1),
    [link, url] = useState("");
  const options = roles.slice(1);
  async function invite() {
    if (!email.trim()) return;
    if (real) {
      try {
        const code = await rpc("orbit_invite", {
          wid: space.id,
          address: email.trim(),
          access_role: options[role],
        });
        url(location.origin + "/auth?invite=" + code);
      } catch (err) {
        show(String(err));
      }
    } else
      await save(
        {
          people: [
            ...space.people,
            { name: email.split("@")[0], role: options[role], id: uid() },
          ],
        },
        "invited " + email.split("@")[0],
      );
    e("");
  }
  return page === "Team" ? (
    <section className="panel form">
      <h2>{tr("Team")}</h2>
      {admin && (
        <>
          <div className="line">
            <input
              type="email"
              placeholder={real ? "Email" : tr("Name")}
              value={email}
              onChange={(x) => e(x.target.value)}
            />
            <Pick items={options} label="Role" value={role} on={r} />
            <button className="primary" onClick={invite}>
              {tr("Invite")}
            </button>
          </div>
          {link && (
            <input readOnly value={link} onFocus={(x) => x.target.select()} />
          )}
        </>
      )}
      {space.people.map((p) => (
        <div className="line member" key={p.id}>
          <Avatar id={p.id} />
          {p.name}
          {user.role === "Owner" && p.role !== "Owner" ? (
            <Pick
              items={options}
              label="Role"
              value={options.indexOf(p.role)}
              on={(i) => {
                if (confirm(tr("Are you sure?")))
                  save(
                    {
                      people: space.people.map((x) =>
                        x === p ? { ...x, role: options[i] } : x,
                      ),
                    },
                    "changed role · " + p.name,
                  );
              }}
            />
          ) : (
            <small>{tr(p.role)}</small>
          )}
        </div>
      ))}
    </section>
  ) : (
    <section className="panel form">
      <h2>{tr("Settings")}</h2>
      <button className="btn" onClick={() => set({ modal: "Profile" })}>
        <Avatar id={user.id} />
        {user.name} · {tr("Profile")}
      </button>
      <label>
        {tr("Language")}
        <Pick
          label="Language"
          items={["English", "Русский"]}
          value={pref.lang === "ru" ? 1 : 0}
          on={(i) => prefs({ lang: i ? "ru" : "en" })}
        />
      </label>
      <label>
        {tr("Theme")}
        <Pick
          label="Theme"
          items={["Dark", "Light", "System"]}
          value={["Dark", "Light", "System"].indexOf(pref.theme)}
          on={(i) => prefs({ theme: ["Dark", "Light", "System"][i] })}
        />
      </label>
      <button className="btn" onClick={() => prefs({ notify: !pref.notify })}>
        {tr("Notifications")} {pref.notify ? "✓" : "—"}
      </button>
      <h3>{tr("Workspace")}</h3>
      <fieldset disabled={!admin}>
        <label>
          {tr("Name")}
          <input
            maxLength={80}
            value={name}
            onChange={(x) => n(x.target.value)}
          />
        </label>
        <label>
          {tr("Icon")}
          <input
            maxLength={2}
            value={logo}
            onChange={(x) => l(x.target.value)}
          />
        </label>
        <label>
          {tr("Description")}
          <textarea value={desc} onChange={(x) => d(x.target.value)} />
        </label>
        <button
          className="primary"
          disabled={!name.trim()}
          onClick={() =>
            save(
              { name: name.trim(), description: desc, logo },
              "updated workspace",
            )
          }
        >
          {tr("Save")}
        </button>
      </fieldset>
      <button className="btn" onClick={() => csv(tasks)}>
        {tr("Export CSV")}
      </button>
      {!real && (
        <button
          className="red"
          onClick={() => confirm(tr("Are you sure?")) && reset()}
        >
          {tr("Reset demo")}
        </button>
      )}
    </section>
  );
}
