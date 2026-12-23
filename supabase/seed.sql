-- Demo data belong to lib/seed.ts only. Never populate an authenticated workspace with sample users.
select count(*) as workspace_count from public.workspaces;
