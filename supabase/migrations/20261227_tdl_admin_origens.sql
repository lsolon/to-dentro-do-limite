-- Conta de onde vieram os cadastros (link dos anúncios) para o painel do admin.
-- A origem fica em tdl_config.dados -> settings -> origem. Só leitura; não altera tabelas.
create or replace function public.tdl_admin_origens()
returns table (origem text, cadastros bigint, com_lancamento bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.tdl_admins a where a.user_id = auth.uid()) then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  return query
  select c.dados -> 'settings' ->> 'origem',
         count(*),
         count(*) filter (where exists (
           select 1 from public.tdl_recebimentos r
           where r.user_id = c.user_id and not r.exemplo
         ))
  from public.tdl_config c
  where c.dados -> 'settings' ->> 'origem' is not null
  group by 1
  order by 2 desc;
end;
$$;

revoke all on function public.tdl_admin_origens() from public, anon;
grant execute on function public.tdl_admin_origens() to authenticated;
