create table public.project_recipe_releases (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  recipes jsonb not null check (jsonb_typeof(recipes) = 'array' and jsonb_array_length(recipes) > 0),
  created_at timestamptz not null default now()
);

alter table public.project_recipe_releases enable row level security;
revoke all on public.project_recipe_releases from public, anon, authenticated, service_role;
grant select, insert on public.project_recipe_releases to service_role;

notify pgrst, 'reload schema';
