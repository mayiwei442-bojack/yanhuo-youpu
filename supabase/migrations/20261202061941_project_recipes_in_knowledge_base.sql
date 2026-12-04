alter table public.kb_documents add column project_release_id text;
alter table public.kb_documents add column project_recipe_id text;
create index kb_documents_project_release_idx on public.kb_documents (project_release_id)
  where project_release_id is not null;
create unique index kb_documents_project_recipe_idx on public.kb_documents (project_recipe_id)
  where project_recipe_id is not null;

create function public.publish_kb_project_recipes(
  release_id text, records jsonb, model text
)
returns integer
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  project_source uuid;
  inserted integer;
begin
  if release_id is null or release_id !~ '^[0-9a-f]{64}$'
     or records is null or jsonb_typeof(records) <> 'array' or jsonb_array_length(records) = 0 then
    raise exception 'Invalid project recipe release';
  end if;
  perform pg_advisory_xact_lock(hashtext('yanhuo-project-recipe-publish'));
  insert into public.kb_sources (source_type, name, base_url, active)
    values ('website', '烟火有谱发布版', 'https://yanhuo-youpu.vercel.app/project-recipes', false)
    on conflict do nothing;
  select id into strict project_source from public.kb_sources
    where source_type = 'website' and base_url = 'https://yanhuo-youpu.vercel.app/project-recipes';

  insert into public.kb_recipe_entities (canonical_name, category, cuisine)
    select item->>'name', case when item->>'id' like 'cn-%' then 'chinese' else 'western' end, item->>'cuisine'
    from jsonb_array_elements(records) rows(item)
    on conflict (canonical_name, category) do nothing;

  delete from public.kb_documents
    where source_id = project_source and project_release_id is not null;

  insert into public.kb_documents (
    source_id, recipe_entity_id, source_type, recipe_name, raw_text, normalized_json,
    content_hash, retrieved_at, project_release_id, project_recipe_id
  )
    select project_source, entity.id, 'website', item->>'name', item->>'text', item->'recipe',
      item->>'hash', now(), release_id, item->>'id'
    from jsonb_array_elements(records) rows(item)
    join public.kb_recipe_entities entity on entity.canonical_name = item->>'name'
      and entity.category = case when item->>'id' like 'cn-%' then 'chinese' else 'western' end;
  get diagnostics inserted = row_count;
  if inserted <> jsonb_array_length(records) then raise exception 'Incomplete project recipe release'; end if;

  insert into public.kb_chunks (
    document_id, recipe_entity_id, chunk_type, chunk_index, content, content_hash,
    embedding_model, embedding_version, embedding_dim, embedding, metadata
  )
    select doc.id, doc.recipe_entity_id, 'summary', 0, item->>'text', item->>'hash',
      model, model, 1024, (item->'embedding')::text::extensions.vector(1024),
      jsonb_build_object('projectReleaseId', release_id)
    from jsonb_array_elements(records) rows(item)
    join public.kb_documents doc on doc.project_release_id = release_id and doc.project_recipe_id = item->>'id';
  get diagnostics inserted = row_count;
  if inserted <> jsonb_array_length(records) then raise exception 'Incomplete project recipe vectors'; end if;
  return inserted;
end;
$$;

create function public.match_kb_project_recipes(
  release_id text, query_embedding extensions.vector(1024), match_count integer default 10
)
returns table (document_id uuid, similarity double precision)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select doc.id, 1 - (chunk.embedding <=> query_embedding)
  from public.kb_documents doc join public.kb_chunks chunk on chunk.document_id = doc.id
  where doc.project_release_id = release_id and chunk.embedding is not null
  order by chunk.embedding <=> query_embedding
  limit greatest(1, least(coalesce(match_count, 10), 32));
$$;

revoke all on function public.publish_kb_project_recipes(text, jsonb, text) from public, anon, authenticated;
revoke all on function public.match_kb_project_recipes(text, extensions.vector, integer) from public, anon, authenticated;
grant execute on function public.publish_kb_project_recipes(text, jsonb, text) to service_role;
grant execute on function public.match_kb_project_recipes(text, extensions.vector, integer) to service_role;

create or replace function public.match_kb_chunks(
  query_embedding extensions.vector(1024), match_count integer default 10,
  filter_recipe_entity_id uuid default null, filter_chunk_types text[] default null
)
returns table (
  id uuid, document_id uuid, recipe_entity_id uuid, source_id uuid, recipe_name text,
  chunk_type text, chunk_index integer, content text, metadata jsonb, similarity double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select c.id, c.document_id, c.recipe_entity_id, d.source_id, d.recipe_name,
    c.chunk_type, c.chunk_index, c.content, c.metadata, 1 - (c.embedding <=> query_embedding)
  from public.kb_chunks c join public.kb_documents d on d.id = c.document_id
  where c.embedding is not null and d.project_release_id is null
    and (filter_recipe_entity_id is null or c.recipe_entity_id = filter_recipe_entity_id)
    and (filter_chunk_types is null or c.chunk_type = any(filter_chunk_types))
  order by c.embedding <=> query_embedding
  limit greatest(1, least(coalesce(match_count, 10), 100));
$$;

notify pgrst, 'reload schema';
