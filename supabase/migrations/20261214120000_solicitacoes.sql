-- Solicitações de empréstimo vindas da página pública /solicitar.
--
-- Quem preenche NÃO tem login (papel anon). Por isso:
--   * anon não recebe privilégio em tabela nenhuma; só EXECUTE em
--     enviar_solicitacao(), que valida tudo aqui dentro;
--   * a função não devolve nada (nem id, nem "já existe"): quem chama não
--     descobre se um CPF/CNPJ já tem pedido aberto;
--   * só o dono lê (RLS) e só o dono muda o status, por analisar_solicitacao().
--
-- Uma solicitação NÃO é um cliente: vira cliente só quando o dono decidir.
-- PENDENTE: converter solicitação aprovada em cliente (quem cria, com qual motoboy).

create type public.status_solicitacao as enum ('nova', 'em_analise', 'aprovada', 'recusada');

create table public.solicitacoes (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null,
  documento       text not null,                 -- CPF ou CNPJ, só dígitos
  telefone        text not null,                 -- só dígitos, com DDD
  email           text,
  nome_comercio   text not null,
  ramo            text,
  cidade          text not null,
  endereco        text,
  renda_mensal    numeric(14,2) not null,
  valor_desejado  numeric(14,2),
  motivo          text not null,
  motivo_detalhe  text,
  consentimento_em timestamptz not null,         -- aceite LGPD, hora do servidor
  status          public.status_solicitacao not null default 'nova',
  observacao_dono text,
  analisada_por   uuid references public.perfis (id),
  analisada_em    timestamptz,
  recebida_em     timestamptz not null default now(),

  constraint solicitacao_nome_tam      check (char_length(nome) between 3 and 120),
  constraint solicitacao_documento     check (documento ~ '^([0-9]{11}|[0-9]{14})$'),
  constraint solicitacao_telefone      check (telefone ~ '^[0-9]{10,13}$'),
  constraint solicitacao_email         check (email is null or (char_length(email) <= 160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  constraint solicitacao_comercio_tam  check (char_length(nome_comercio) between 2 and 120),
  constraint solicitacao_ramo_tam      check (ramo is null or char_length(ramo) <= 80),
  constraint solicitacao_cidade_tam    check (char_length(cidade) between 2 and 80),
  constraint solicitacao_endereco_tam  check (endereco is null or char_length(endereco) <= 200),
  constraint solicitacao_renda         check (renda_mensal > 0),
  constraint solicitacao_valor         check (valor_desejado is null or valor_desejado > 0),
  -- PENDENTE: confirmar a lista de motivos com o cliente.
  constraint solicitacao_motivo        check (motivo in
    ('capital_de_giro', 'estoque', 'equipamento', 'reforma', 'quitar_dividas', 'outro')),
  constraint solicitacao_detalhe_tam   check (motivo_detalhe is null or char_length(motivo_detalhe) <= 1000),
  constraint solicitacao_obs_tam       check (observacao_dono is null or char_length(observacao_dono) <= 2000)
);

create index solicitacoes_status_idx on public.solicitacoes (status, recebida_em desc);
create index solicitacoes_analisada_por_idx on public.solicitacoes (analisada_por);

-- Um pedido aberto por documento. Reenvio do mesmo CPF/CNPJ é ignorado em silêncio.
create unique index solicitacoes_documento_aberta_uq
  on public.solicitacoes (documento)
  where status in ('nova', 'em_analise');

alter table public.solicitacoes enable row level security;
create policy solicitacoes_dono_le on public.solicitacoes
  for select to authenticated using (public.eh_dono());

-- ---------------------------------------------------------------------
-- Valor em reais digitado por gente: "1.234,56", "1234,56", "1234.56",
-- "R$ 2.500". Converte para numeric sem passar por float. null se inválido.
-- ---------------------------------------------------------------------
create or replace function public.ler_reais(p_texto text)
returns numeric
language plpgsql immutable
set search_path = ''
as $$
declare
  v text := regexp_replace(coalesce(p_texto, ''), '(R\$|\s)', '', 'gi');
begin
  if v = '' then
    return null;
  end if;
  if v ~ ',' then
    -- Vírgula decimal: pontos são de milhar.
    if v !~ '^[0-9]{1,3}(\.[0-9]{3})*,[0-9]{1,2}$' and v !~ '^[0-9]+,[0-9]{1,2}$' then
      return null;
    end if;
    v := replace(replace(v, '.', ''), ',', '.');
  elsif v ~ '^[0-9]{1,3}(\.[0-9]{3})+$' then
    -- "2.500": ponto de milhar, sem centavos.
    v := replace(v, '.', '');
  elsif v !~ '^[0-9]+(\.[0-9]{1,2})?$' then
    return null;
  end if;
  return v::numeric(14,2);
end
$$;

-- ---------------------------------------------------------------------
-- Envio público. Chamado sem login (anon) pela Server Action da página.
-- ---------------------------------------------------------------------
create or replace function public.enviar_solicitacao(
  p_nome           text,
  p_documento      text,
  p_telefone       text,
  p_email          text,
  p_nome_comercio  text,
  p_ramo           text,
  p_cidade         text,
  p_endereco       text,
  p_renda_mensal   text,
  p_valor_desejado text,
  p_motivo         text,
  p_motivo_detalhe text,
  p_consentimento  boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_documento text := regexp_replace(coalesce(p_documento, ''), '[^0-9]', '', 'g');
  v_telefone  text := regexp_replace(coalesce(p_telefone, ''), '[^0-9]', '', 'g');
  v_renda     numeric := public.ler_reais(p_renda_mensal);
  v_valor     numeric := public.ler_reais(p_valor_desejado);
  v_recentes  integer;
begin
  if p_consentimento is not true then
    raise exception 'É preciso autorizar o uso dos dados para enviar o pedido.' using errcode = '22023';
  end if;
  if v_documento !~ '^([0-9]{11}|[0-9]{14})$' then
    raise exception 'CPF ou CNPJ inválido.' using errcode = '22023';
  end if;
  if v_telefone !~ '^[0-9]{10,13}$' then
    raise exception 'Telefone inválido. Informe com DDD.' using errcode = '22023';
  end if;
  if v_renda is null or v_renda <= 0 then
    raise exception 'Renda mensal inválida.' using errcode = '22023';
  end if;
  if nullif(trim(coalesce(p_valor_desejado, '')), '') is not null and (v_valor is null or v_valor <= 0) then
    raise exception 'Valor desejado inválido.' using errcode = '22023';
  end if;

  -- Freio contra robô: teto global por hora.
  -- PENDENTE: confirmar o volume esperado; 100/hora é provisório.
  select count(*) into v_recentes
  from public.solicitacoes
  where recebida_em > now() - interval '1 hour';
  if v_recentes >= 100 then
    raise exception 'Muitos pedidos agora. Tente de novo mais tarde.' using errcode = '54000';
  end if;

  insert into public.solicitacoes (
    nome, documento, telefone, email, nome_comercio, ramo, cidade, endereco,
    renda_mensal, valor_desejado, motivo, motivo_detalhe, consentimento_em)
  values (
    trim(p_nome), v_documento, v_telefone, nullif(lower(trim(p_email)), ''),
    trim(p_nome_comercio), nullif(trim(p_ramo), ''), trim(p_cidade), nullif(trim(p_endereco), ''),
    v_renda, v_valor, p_motivo, nullif(trim(p_motivo_detalhe), ''), now())
  on conflict (documento) where status in ('nova', 'em_analise') do nothing;
end
$$;

-- ---------------------------------------------------------------------
-- Análise pelo dono.
-- ---------------------------------------------------------------------
create or replace function public.analisar_solicitacao(
  p_id         uuid,
  p_status     public.status_solicitacao,
  p_observacao text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.eh_dono() then
    raise exception 'Apenas o dono analisa solicitações.';
  end if;
  if p_status = 'nova' then
    raise exception 'Uma solicitação analisada não volta a ser nova.';
  end if;

  update public.solicitacoes
     set status          = p_status,
         observacao_dono = nullif(trim(p_observacao), ''),
         analisada_por   = auth.uid(),
         analisada_em    = now()
   where id = p_id;

  if not found then
    raise exception 'Solicitação não encontrada.';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- Privilégios (o Postgres dá EXECUTE a PUBLIC em função nova: tirar).
-- ---------------------------------------------------------------------
revoke all on function public.ler_reais(text) from public, anon;
revoke all on function public.enviar_solicitacao(text, text, text, text, text, text, text, text, text, text, text, text, boolean) from public;
revoke all on function public.analisar_solicitacao(uuid, public.status_solicitacao, text) from public, anon;

grant execute on function public.enviar_solicitacao(text, text, text, text, text, text, text, text, text, text, text, text, boolean)
  to anon, authenticated;
grant execute on function public.analisar_solicitacao(uuid, public.status_solicitacao, text) to authenticated;

grant select on public.solicitacoes to authenticated;   -- RLS: só o dono

grant select, insert, update on public.solicitacoes to service_role;
grant execute on function public.ler_reais(text) to service_role;
grant execute on function public.enviar_solicitacao(text, text, text, text, text, text, text, text, text, text, text, text, boolean) to service_role;
grant execute on function public.analisar_solicitacao(uuid, public.status_solicitacao, text) to service_role;
