create table profiles(id uuid primary key references auth.users on delete cascade,name text not null check(length(trim(name)) between 1 and 160));
create table workspaces(id uuid primary key,name text not null check(length(trim(name)) between 1 and 160),description text not null default '' check(length(description)<=3000),logo text not null default '' check(length(logo)<=4),version int not null default 0);
create table workspace_members(ws uuid references workspaces on delete cascade,person uuid references profiles,role text not null check(role in ('Owner','Admin','Member','Viewer')),primary key(ws,person));
create unique index one_owner on workspace_members(ws) where role='Owner';
create index joined on workspace_members(person,ws);
create table projects(ws uuid references workspaces on delete cascade,id uuid,name text not null check(length(trim(name)) between 1 and 160),description text not null check(length(description)<=3000),color text not null check(color~'^#[A-Fa-f0-9]{6}$'),icon int not null check(icon between 0 and 5),due date,archive boolean not null,pos int,primary key(ws,id));
create table project_members(ws uuid,project uuid,person uuid,primary key(ws,project,person),foreign key(ws,project) references projects on delete cascade,foreign key(ws,person) references workspace_members);
create table tasks(ws uuid,id uuid,project uuid not null,name text not null check(length(trim(name)) between 1 and 160),description text not null check(length(description)<=5000),author uuid not null,person uuid not null,state int not null check(state between 0 and 4),priority int not null check(priority between 0 and 3),start_date date,due date,created date not null,completed date,pos int not null,check(start_date<=due),check((state=4)=(completed is not null)),primary key(ws,id),foreign key(ws,project) references projects on delete cascade,foreign key(ws,person) references workspace_members,foreign key(ws,author) references workspace_members);
create index tasks_project on tasks(ws,project,pos);
create index tasks_person on tasks(ws,person,due);
create table subtasks(ws uuid,task uuid,pos int,name text not null check(length(trim(name)) between 1 and 160),done boolean not null,primary key(ws,task,pos),foreign key(ws,task) references tasks on delete cascade);
create table labels(ws uuid references workspaces on delete cascade,name text check(length(trim(name)) between 1 and 160),primary key(ws,name));
create table task_labels(ws uuid,task uuid,label text,primary key(ws,task,label),foreign key(ws,label) references labels on delete cascade,foreign key(ws,task) references tasks on delete cascade);
create table comments(ws uuid,task uuid,pos int,author uuid not null,body text not null check(length(trim(body)) between 1 and 2000),at timestamptz not null,primary key(ws,task,pos),foreign key(ws,task) references tasks on delete cascade,foreign key(ws,author) references workspace_members);
create table activity_logs(id bigint generated always as identity primary key,ws uuid not null references workspaces on delete cascade,actor uuid not null,target text not null check(length(target)<=80),body text not null check(length(body)<=450),at timestamptz default now(),foreign key(ws,actor) references workspace_members);
create index recent on activity_logs(ws,id desc);
create table notifications(ws uuid,person uuid,event bigint references activity_logs on delete cascade,primary key(ws,person,event),foreign key(ws,person) references workspace_members);
create table invitations(code uuid primary key default gen_random_uuid(),ws uuid not null references workspaces on delete cascade,email text not null check(length(email)<=254 and email like '_%@_%._%'),role text not null check(role in ('Admin','Member','Viewer')),expires timestamptz default now()+interval '7 days');
create index invites on invitations(ws,email);
create table user_preferences(user_id uuid primary key references auth.users on delete cascade,settings jsonb not null check(jsonb_typeof(settings)='object' and octet_length(settings::text)<4096));
create schema orbit_private;
create table orbit_private.limits(person uuid primary key,started timestamptz,n int);
create function orbit_private.throttle() returns void language plpgsql security definer set search_path='' as $$
declare hits int;
begin
if auth.uid() is null then raise exception 'Sign in required';end if;
insert into orbit_private.limits as l values(auth.uid(),now(),1)
on conflict(person) do update set started=case when l.started<now()-interval '1 minute' then now() else l.started end,n=case when l.started<now()-interval '1 minute' then 1 else l.n+1 end returning n into hits;
if hits>60 then raise exception 'Try again in a minute';end if;
end $$;
create function orbit_private.access(w uuid) returns text language sql stable security definer set search_path='' as $$select role from public.workspace_members where ws=w and person=auth.uid()$$;
grant usage on schema orbit_private to authenticated;
revoke all on all functions in schema orbit_private from public,anon;
grant execute on function orbit_private.access to authenticated;
do $$declare t text;begin
foreach t in array array['profiles','workspaces','workspace_members','projects','project_members','tasks','subtasks','labels','task_labels','comments','notifications','activity_logs','invitations','user_preferences'] loop
execute format('alter table public.%I enable row level security',t);
execute format('revoke all on public.%I from anon,authenticated,public',t);
if t<>'invitations' then execute format('grant select on public.%I to authenticated',t);end if;
if t not in ('profiles','notifications','invitations','user_preferences') then
execute format('create policy member_read on public.%I for select to authenticated using(orbit_private.access(%I) is not null)',t,case when t='workspaces' then 'id' else 'ws' end);
end if;end loop;end$$;
create policy coworkers on profiles for select to authenticated using(id=auth.uid() or exists(select 1 from workspace_members where person=profiles.id));
create policy recipient on notifications for select to authenticated using(person=auth.uid() and orbit_private.access(ws) is not null);
grant insert,update on user_preferences to authenticated;
create policy self on user_preferences to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create function orbit_create(wid uuid,title text,username text) returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
perform orbit_private.throttle();
insert into profiles values(auth.uid(),username) on conflict do nothing;
insert into workspaces(id,name) values(wid,title);
insert into workspace_members values(wid,auth.uid(),'Owner');
end $$;
create function orbit_profile(username text) returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin perform orbit_private.throttle();update profiles set name=username where id=auth.uid();
update workspaces set version=version+1 where orbit_private.access(id) is not null;
end$$;
create function orbit_invite(wid uuid,address text,access_role text) returns uuid language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare token uuid;begin perform orbit_private.throttle();
if coalesce(orbit_private.access(wid),'') not in ('Owner','Admin') then raise exception 'Forbidden';end if;
delete from invitations where ws=wid and email=lower(trim(address));
insert into invitations(ws,email,role) values(wid,lower(trim(address)),access_role) returning code into token;return token;end$$;
create function orbit_accept(code uuid) returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare inv invitations;begin perform orbit_private.throttle();
delete from invitations i where i.code=$1 and expires>now() and email=(select lower(email) from auth.users where id=auth.uid() and email_confirmed_at is not null) returning * into inv;
if not found then raise exception 'Invalid invitation or email';end if;
insert into profiles values(auth.uid(),split_part(inv.email,'@',1)) on conflict do nothing;
insert into workspace_members values(inv.ws,auth.uid(),inv.role) on conflict do nothing;
update workspaces set version=version+1 where id=inv.ws;
end$$;
create function orbit_read() returns jsonb language sql stable security invoker set search_path=pg_catalog,public,pg_temp as $$
select coalesce(jsonb_agg(to_jsonb(w)||jsonb_build_object(
'people',coalesce((select jsonb_agg(jsonb_build_object('id',person,'role',role,'name',p.name) order by p.name) from workspace_members join profiles p on p.id=person where ws=w.id),'[]'),
'projects',coalesce((select jsonb_agg((to_jsonb(p)-'ws'-'pos')||jsonb_build_object('due',coalesce(p.due::text,''),'members',coalesce((select jsonb_agg(person) from project_members where ws=w.id and project=p.id),'[]')) order by p.pos) from projects p where p.ws=w.id),'[]'),
'tasks',coalesce((select jsonb_agg((to_jsonb(t)-'ws'-'pos'-'start_date')||jsonb_build_object('start',coalesce(t.start_date::text,''),'due',coalesce(t.due::text,''),'completed',coalesce(t.completed::text,''),
'subs',coalesce((select jsonb_agg(jsonb_build_object('name',s.name,'done',s.done) order by s.pos) from subtasks s where s.ws=w.id and s.task=t.id),'[]'),
'labels',coalesce((select jsonb_agg(label) from task_labels l where l.ws=w.id and l.task=t.id),'[]'),
'comments',coalesce((select jsonb_agg(jsonb_build_object('by',author,'at',at,'text',body) order by pos) from comments c where c.ws=w.id and c.task=t.id),'[]')) order by t.pos) from tasks t where t.ws=w.id),'[]'),
'logs',coalesce((select jsonb_agg(jsonb_build_object('by',actor,'at',at,'text',body,'target',target) order by id desc) from activity_logs where ws=w.id),'[]')) order by w.name),'[]') from workspaces w$$;

create function orbit_save(wid uuid,expected int,payload jsonb,event_text text,subject text) returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare w workspaces;rights text;p jsonb;t jsonb;item jsonb;idx int:=0;tid uuid;eid bigint;old_comments int;
begin
perform orbit_private.throttle();
select * into w from workspaces where id=wid for update;
rights:=orbit_private.access(wid);
if coalesce(rights,'') not in ('Owner','Admin','Member') then raise exception 'Forbidden';end if;
if w.version is distinct from expected then raise exception 'Workspace changed. Reload and retry';end if;
if (jsonb_typeof(payload->'projects')='array' and jsonb_typeof(payload->'tasks')='array' and jsonb_typeof(payload->'people')='array' and octet_length(payload::text)<5000000) is not true then raise exception 'Invalid workspace';end if;
if rights='Member' and (w.name<>payload->>'name' or w.description<>payload->>'description' or w.logo<>payload->>'logo') then raise exception 'Forbidden';end if;
for item in select * from jsonb_array_elements(payload->'people') loop
if exists(select from workspace_members where ws=wid and person=(item->>'id')::uuid and role<>item->>'role') then
if rights<>'Owner' or item->>'role'='Owner' or (item->>'id')::uuid=auth.uid() then raise exception 'Forbidden';end if;
update workspace_members set role=item->>'role' where ws=wid and person=(item->>'id')::uuid;
end if;end loop;
update workspaces set name=payload->>'name',description=payload->>'description',logo=payload->>'logo',version=version+1 where id=wid;
delete from projects where ws=wid and id not in (select (v->>'id')::uuid from jsonb_array_elements(payload->'projects') v);
delete from project_members where ws=wid;
for p in select * from jsonb_array_elements(payload->'projects') loop
idx:=idx+1;
insert into projects values(wid,(p->>'id')::uuid,p->>'name',p->>'description',p->>'color',(p->>'icon')::int,nullif(p->>'due','')::date,(p->>'archive')::boolean,idx)
on conflict(ws,id) do update set name=excluded.name,description=excluded.description,color=excluded.color,icon=excluded.icon,due=excluded.due,archive=excluded.archive,pos=excluded.pos;
insert into project_members select wid,(p->>'id')::uuid,m::uuid from jsonb_array_elements_text(p->'members') m;
end loop;
delete from tasks where ws=wid and id not in (select (v->>'id')::uuid from jsonb_array_elements(payload->'tasks') v);
delete from subtasks where ws=wid;
delete from task_labels where ws=wid;
delete from labels where ws=wid;
idx:=0;
for t in select * from jsonb_array_elements(payload->'tasks') loop
idx:=idx+1;tid:=(t->>'id')::uuid;
if (t->>'author')::uuid is distinct from coalesce((select author from tasks where ws=wid and id=tid),auth.uid()) then raise exception 'Invalid author';end if;
insert into tasks values(wid,tid,(t->>'project')::uuid,t->>'name',t->>'description',(t->>'author')::uuid,(t->>'person')::uuid,(t->>'state')::int,(t->>'priority')::int,nullif(t->>'start','')::date,nullif(t->>'due','')::date,(t->>'created')::date,nullif(t->>'completed','')::date,idx)
on conflict(ws,id) do update set project=excluded.project,name=excluded.name,description=excluded.description,person=excluded.person,state=excluded.state,priority=excluded.priority,start_date=excluded.start_date,due=excluded.due,completed=excluded.completed,pos=excluded.pos;
insert into subtasks select wid,tid,i,v->>'name',(v->>'done')::boolean from jsonb_array_elements(t->'subs') with ordinality a(v,i);
insert into labels select wid,v from jsonb_array_elements_text(t->'labels') v on conflict do nothing;
insert into task_labels select wid,tid,v from jsonb_array_elements_text(t->'labels') v;
select count(*) into old_comments from comments where ws=wid and task=tid;
if exists(select from jsonb_array_elements(t->'comments') with ordinality a(v,i) where i>old_comments and (v->>'by')::uuid is distinct from auth.uid()) then raise exception 'Invalid comment';end if;
insert into comments select wid,tid,i,auth.uid(),v->>'text',now() from jsonb_array_elements(t->'comments') with ordinality a(v,i) where i>old_comments;
end loop;
insert into activity_logs(ws,actor,target,body) values(wid,auth.uid(),subject,event_text) returning id into eid;
insert into notifications select wid,person,eid from workspace_members where ws=wid and person<>auth.uid();
end$$;
do $$declare f text;begin
foreach f in array array['orbit_create','orbit_profile','orbit_invite','orbit_accept','orbit_read','orbit_save'] loop
execute format('revoke all on function public.%I from public,anon',f);
execute format('grant execute on function public.%I to authenticated',f);
end loop;
if exists(select 1 from pg_publication where pubname='supabase_realtime') then
alter publication supabase_realtime add table workspaces;end if;
end$$;
