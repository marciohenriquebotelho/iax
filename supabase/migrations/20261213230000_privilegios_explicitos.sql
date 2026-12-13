-- Privilégios explícitos.
-- A migração inicial supunha que o Supabase concede tudo a anon/authenticated
-- por padrão e só fazia REVOKE. Na versão atual, tabelas novas nascem SEM
-- privilégio nenhum para authenticated e service_role. Sem estes GRANTs, nem a
-- RLS chega a ser avaliada.
--
-- Regra daqui em diante: toda tabela, view ou função nova precisa de GRANT
-- explícito na mesma migração.

-- authenticated: só o que as políticas RLS já preveem.
grant select on
  public.perfis, public.clientes, public.visitas, public.fotos,
  public.contratos, public.parcelas, public.lancamentos, public.uso_servicos,
  public.v_parcelas_situacao, public.v_lancamentos_efetivos
  to authenticated;
grant insert, update on public.clientes to authenticated;        -- RLS: só o dono
grant insert on public.visitas, public.fotos to authenticated;   -- RLS: motoboy da carteira

-- service_role: seed e testes. Sem DELETE; os triggers já barram UPDATE no livro-razão.
grant select, insert, update on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
