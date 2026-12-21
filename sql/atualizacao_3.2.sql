-- Meu Financeiro 3.2. Executar no SQL Editor do projeto já configurado.
-- Mantém as tabelas existentes. Não importa nem elimina dados ao executar.
begin;

alter table public.workspaces
  add column if not exists revision bigint not null default 0
  check (revision >= 0 and revision <= 9007199254740991);

-- A aplicação só pode gravar através da função transacional abaixo.
-- SELECT continua restrito pelas políticas RLS existentes.
revoke insert, update, delete, truncate on
  public.accounts, public.categories, public.transactions
from public, anon, authenticated;

-- Uma única consulta consistente, sem contornar RLS.
create or replace function public.finance_load(p_workspace_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'revision', w.revision,
    'data', jsonb_build_object(
      'version', 2,
      'accounts', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', a.id, 'name', a.name, 'opening', a.opening
        ) order by a.id) from public.accounts a
        where a.workspace_id = w.id
      ), '[]'::jsonb),
      'categories', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', c.id, 'name', c.name, 'type', c.type,
          'icon', c.icon, 'parentId', c.parent_id
        ) order by c.id) from public.categories c
        where c.workspace_id = w.id
      ), '[]'::jsonb),
      'transactions', coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'id', t.id, 'type', t.type, 'description', t.description,
          'cents', t.cents, 'date', t.date, 'accountId', t.account_id,
          'categoryId', t.category_id, 'toAccountId', t.to_account_id,
          'notes', t.notes
        )) order by t.date, t.id) from public.transactions t
        where t.workspace_id = w.id
      ), '[]'::jsonb)
    )
  )
  from public.workspaces w where w.id = p_workspace_id
  and exists (
    select 1 from public.workspace_members m
    where m.workspace_id = w.id and m.user_id = (select auth.uid())
  );
$$;

-- SECURITY DEFINER é necessário porque a escrita direta foi revogada.
-- A função verifica a associação autenticada, bloqueia a revisão do
-- espaço e substitui o conjunto em UMA transação (erros revertem tudo).
create or replace function public.finance_save(
  p_workspace_id uuid,
  p_expected_revision bigint,
  p_data jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_revision bigint;
begin
  if auth.uid() is null then
    raise exception 'FINANCE_FORBIDDEN' using errcode = '42501';
  end if;

  -- Bloqueia esta associação durante a gravação.
  perform 1 from public.workspace_members m
  where m.workspace_id = p_workspace_id
    and m.user_id = auth.uid()
    and m.role in ('owner', 'editor')
  for key share;
  if not found then
    raise exception 'FINANCE_FORBIDDEN' using errcode = '42501';
  end if;

  select revision into v_revision from public.workspaces
  where id = p_workspace_id for update;
  if not found then
    raise exception 'FINANCE_FORBIDDEN' using errcode = '42501';
  end if;
  if p_expected_revision is distinct from v_revision then
    raise exception 'FINANCE_CONFLICT' using errcode = '40001';
  end if;

  if p_data is null
    or jsonb_typeof(p_data) is distinct from 'object'
    or (p_data -> 'version') is distinct from '2'::jsonb
    or jsonb_typeof(p_data -> 'accounts') is distinct from 'array'
    or jsonb_typeof(p_data -> 'categories') is distinct from 'array'
    or jsonb_typeof(p_data -> 'transactions') is distinct from 'array'
  then
    raise exception 'FINANCE_INVALID_DATA' using errcode = '22023';
  end if;

  if jsonb_array_length(p_data -> 'accounts') < 1 then
    raise exception 'FINANCE_INVALID_DATA: conta obrigatoria' using errcode = '22023';
  end if;

  -- Identificadores do formato do backup, sem duplicação entre tabelas.
  if exists (
    select 1 from (
      select x ->> 'id' as id from jsonb_array_elements(p_data -> 'accounts') x
      union all
      select x ->> 'id' from jsonb_array_elements(p_data -> 'categories') x
      union all
      select x ->> 'id' from jsonb_array_elements(p_data -> 'transactions') x
    ) ids
    group by ids.id
    having ids.id is null or ids.id !~ '^[a-zA-Z0-9_-]+$'
      or count(*) > 1
  ) then
    raise exception 'FINANCE_INVALID_DATA: identificadores' using errcode = '22023';
  end if;

  -- A interface usa inteiros seguros em centavos.
  if exists (
    select 1 from jsonb_array_elements(p_data -> 'accounts') a
    where jsonb_typeof(a -> 'opening') is distinct from 'number'
      or (a ->> 'opening') !~ '^-?[0-9]+$'
      or abs((a ->> 'opening')::numeric) > 9007199254740991
      or jsonb_typeof(a -> 'name') is distinct from 'string'
      or btrim(a ->> 'name') = ''
  ) or exists (
    select 1 from jsonb_array_elements(p_data -> 'transactions') t
    where jsonb_typeof(t -> 'cents') is distinct from 'number'
      or (t ->> 'cents') !~ '^[0-9]+$'
      or (t ->> 'cents')::numeric > 9007199254740991
      or (t ->> 'cents')::numeric <= 0
      or coalesce(t ->> 'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  ) or exists (
    select 1 from jsonb_array_elements(p_data -> 'categories') c
    where jsonb_typeof(c -> 'name') is distinct from 'string'
      or btrim(c ->> 'name') = ''
  ) then
    raise exception 'FINANCE_INVALID_DATA: campos' using errcode = '22023';
  end if;

  -- Começa a substituição; todas as chaves e relacionamentos são
  -- verificados pelo PostgreSQL. Qualquer erro desfaz a transação.
  delete from public.transactions where workspace_id = p_workspace_id;
  delete from public.categories
    where workspace_id = p_workspace_id and parent_id is not null;
  delete from public.categories where workspace_id = p_workspace_id;
  delete from public.accounts where workspace_id = p_workspace_id;

  insert into public.accounts(workspace_id,id,name,opening)
    select p_workspace_id, a ->> 'id', a ->> 'name', (a ->> 'opening')::bigint
    from jsonb_array_elements(p_data -> 'accounts') a;

  insert into public.categories(workspace_id,id,name,type,icon,parent_id)
    select p_workspace_id, c ->> 'id', c ->> 'name', c ->> 'type',
      coalesce(c ->> 'icon','📌'), null
    from jsonb_array_elements(p_data -> 'categories') c
    where c ->> 'parentId' is null;

  insert into public.categories(workspace_id,id,name,type,icon,parent_id)
    select p_workspace_id, c ->> 'id', c ->> 'name', c ->> 'type',
      coalesce(c ->> 'icon','📌'), c ->> 'parentId'
    from jsonb_array_elements(p_data -> 'categories') c
    where c ->> 'parentId' is not null;

  insert into public.transactions(
    workspace_id,id,type,description,cents,date,account_id,to_account_id,category_id,notes
  )
    select p_workspace_id, t ->> 'id', t ->> 'type',
      coalesce(t ->> 'description',''), (t ->> 'cents')::bigint,
      (t ->> 'date')::date, t ->> 'accountId', t ->> 'toAccountId',
      t ->> 'categoryId', coalesce(t ->> 'notes','')
    from jsonb_array_elements(p_data -> 'transactions') t;

  update public.workspaces set revision = v_revision + 1
  where id = p_workspace_id;
  return v_revision + 1;
end;
$$;

revoke all on function public.finance_load(uuid) from public, anon, authenticated;
revoke all on function public.finance_save(uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.finance_load(uuid) to authenticated;
grant execute on function public.finance_save(uuid,bigint,jsonb) to authenticated;

commit;
