import { PGlite } from "@electric-sql/pglite";
import { test, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import {
  uid,
  day,
  move,
  project as projectSchema,
  task as taskSchema,
} from "../lib/model";
import { seed } from "../lib/seed";
test("demo projects and tasks pass editor validation", () => {
  const s = seed();
  for (const x of s.projects) projectSchema.parse(x);
  for (const t of s.tasks) taskSchema.parse(t);
});
test("demo data and drag", () => {
  const s = seed();
  expect(s.tasks).toHaveLength(80);
  expect(s.people).toHaveLength(8);
  expect(s.projects).toHaveLength(4);
  const result = move(s.tasks, s.tasks[0].id, s.tasks[1].id, { state: 4 });
  expect(result[1].completed).toBe(day());
  expect(s.tasks[0].state).toBe(2);
});
test("migration, memberships, direct RLS, CRUD, stale writes, invitation and role checks", async () => {
  const db = new PGlite(),
    owner = uid(),
    other = uid(),
    wid = uid();
  await db.exec(
    "create role anon;create role authenticated;create schema auth;grant usage on schema auth to authenticated;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql as $$select current_setting('orbit.me')::uuid$$;insert into auth.users values('" +
      owner +
      "','a@test.org',now()),('" +
      other +
      "','b@test.org',now());",
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/" + readdirSync("supabase/migrations")[0],
      "utf8",
    ),
  );
  const login = (id: string) =>
    db.exec("set role authenticated;set orbit.me='" + id + "'");
  await login(owner);
  await db.query("select orbit_create($1,'Test','Alex')", [wid]);
  async function read() {
    return (
      await db.query<{ s: import("../lib/model").Space[] }>(
        "select orbit_read() s",
      )
    ).rows[0].s[0];
  }
  let s = await read();
  const sample = seed(),
    project = uid();
  s.projects = [{ ...sample.projects[0], id: project, members: [owner] }];
  s.tasks = [
    {
      ...sample.tasks[0],
      project,
      id: uid(),
      author: owner,
      person: owner,
      comments: [{ by: owner, at: "", text: "Hello" }],
    },
  ];
  const save = () =>
    db.query("select orbit_save($1,$2,$3,'saved','task')", [
      wid,
      s.version,
      JSON.stringify(s),
    ]);
  await save();
  await expect(save()).rejects.toThrow(/changed/);
  s = await read();
  expect(s.tasks[0].comments[0].text).toBe("Hello");
  const invite = (
    await db.query<{ code: string }>(
      "select orbit_invite($1,'b@test.org','Viewer') code",
      [wid],
    )
  ).rows[0].code;
  await login(other);
  expect(await read()).toBeUndefined();
  expect((await db.query("select * from tasks")).rows).toHaveLength(0);
  await expect(save()).rejects.toThrow(/Forbidden/);
  await db.query("select orbit_accept($1)", [invite]);
  s = await read();
  expect(s.name).toBe("Test");
  await expect(save()).rejects.toThrow(/Forbidden/);
  await expect(
    db.exec("update workspace_members set role='Admin'"),
  ).rejects.toThrow();
  await login(owner);
  s.people.find((x) => x.id === other)!.role = "Member";
  await save();
  await login(other);
  s = await read();
  s.people.find((x) => x.id === other)!.role = "Admin";
  await expect(save()).rejects.toThrow(/Forbidden/);
  s = await read();
  s.tasks[0].name = "Changed";
  await save();
  s = await read();
  expect(s.tasks[0].name).toBe("Changed");
  s.tasks = [];
  await save();
  expect((await read()).tasks).toHaveLength(0);
  await db.close();
}, 60000);
