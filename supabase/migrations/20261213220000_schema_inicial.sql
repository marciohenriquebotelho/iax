-- Migração inicial: cópia fiel de docs/schema-rascunho.sql (nada removido;
-- o único item que o Supabase já cria é pgcrypto, e o create é idempotente).
-- Não edite esta migração depois de aplicada: crie uma nova.

-- =====================================================================
-- Rascunho do esquema - Sistema de empréstimos e cobrança
-- Status: RASCUNHO para discussão da equipe. Não aplicar em produção.
-- Pontos em aberto marcados com "PENDENTE:".
--
-- Convenções
--   * Dinheiro: numeric(14,2). Taxas: numeric(9,6), em fração (0.05 = 5%).
--   * Datas de negócio (vencimento, pagamento): date, no fuso da operação (public.hoje()).
--   * Momentos (criado_em, registrada_em): timestamptz, hora do servidor.
--   * Funções SECURITY DEFINER: search_path = '' e nomes sempre qualificados (public.x).
--   * Princípio: o Postgres é a fronteira de confiança; o navegador nunca é confiável.
-- =====================================================================

create extension if not exists pgcrypto;  -- gen_random_uuid() (já presente no Supabase)

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.papel_usuario   as enum ('dono', 'motoboy');
create type public.status_cliente  as enum ('prospecto', 'ativo', 'inativo');
create type public.tipo_visita     as enum ('captacao', 'analise', 'cobranca');
create type public.status_contrato as enum ('ativo', 'quitado', 'renegociado', 'cancelado');
create type public.origem_contrato as enum ('novo', 'em_andamento');
create type public.tipo_lancamento as enum ('liberacao', 'pagamento', 'multa', 'juros_mora', 'desconto', 'estorno');
create type public.forma_pagamento as enum ('pix', 'especie', 'transferencia', 'outro');

-- ---------------------------------------------------------------------
-- Fuso da operação: definido num único lugar.
-- current_date no Supabase usa UTC; às 21h no Brasil já seria "amanhã".
-- PENDENTE: confirmar o fuso da operação do cliente.
-- ---------------------------------------------------------------------
create or replace function public.hoje()
returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- ---------------------------------------------------------------------
-- Perfis (1:1 com auth.users)
-- ---------------------------------------------------------------------
create table public.perfis (
  id         uuid primary key references auth.users (id) on delete restrict,
  nome       text not null,
  papel      public.papel_usuario not null,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

create or replace function public.eh_dono()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = auth.uid() and p.papel = 'dono' and p.ativo
  )
$$;

create or replace function public.eh_motoboy()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = auth.uid() and p.papel = 'motoboy' and p.ativo
  )
$$;

-- ---------------------------------------------------------------------
-- Clientes (os comerciantes)
-- ---------------------------------------------------------------------
create table public.clientes (
  id                   uuid primary key default gen_random_uuid(),
  nome_fantasia        text not null,
  razao_social         text,
  documento            text,                     -- CPF ou CNPJ, só dígitos
  telefone             text,
  endereco             text,
  latitude             numeric(9,6),
  longitude            numeric(9,6),
  motoboy_id           uuid references public.perfis (id),  -- dono da carteira
  status               public.status_cliente not null default 'prospecto',
  observacoes_internas text,                     -- só o dono vê
  criado_por           uuid not null default auth.uid() references public.perfis (id),
  criado_em            timestamptz not null default now(),
  constraint documento_so_digitos
    check (documento is null or documento ~ '^([0-9]{11}|[0-9]{14})$')
);

-- Usado em políticas: o motoboy não lê "clientes", então um EXISTS comum
-- dentro da política voltaria sempre falso (a RLS também vale na subconsulta).
create or replace function public.cliente_do_motoboy(p_cliente_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clientes c
    where c.id = p_cliente_id and c.motoboy_id = auth.uid()
  )
$$;

-- ---------------------------------------------------------------------
-- Visitas e fotos de campo
-- ---------------------------------------------------------------------
create table public.visitas (
  id                        uuid primary key default gen_random_uuid(),
  cliente_id                uuid not null references public.clientes (id),
  motoboy_id                uuid not null default auth.uid() references public.perfis (id),
  tipo                      public.tipo_visita not null,
  resultado                 text,
  checklist                 jsonb,          -- PENDENTE: itens da análise da estrutura física
  latitude                  numeric(9,6),
  longitude                 numeric(9,6),
  capturada_no_aparelho_em  timestamptz,    -- informada pelo celular; pode estar errada
  registrada_em             timestamptz not null default now()  -- hora do servidor: a que vale
);

create table public.fotos (
  id                        uuid primary key default gen_random_uuid(),
  visita_id                 uuid not null references public.visitas (id),
  caminho_storage           text not null unique,  -- fotos-visitas/<motoboy_id>/<visita_id>/<arquivo>
  latitude                  numeric(9,6),
  longitude                 numeric(9,6),
  capturada_no_aparelho_em  timestamptz,
  recebida_em               timestamptz not null default now()
);

-- O cliente pode mandar qualquer valor nessas colunas; o servidor sobrescreve.
create or replace function public.carimbar_visita()
returns trigger language plpgsql set search_path = ''
as $$ begin new.registrada_em := now(); return new; end $$;

create or replace function public.carimbar_foto()
returns trigger language plpgsql set search_path = ''
as $$ begin new.recebida_em := now(); return new; end $$;

create trigger visitas_hora_servidor before insert on public.visitas
  for each row execute function public.carimbar_visita();
create trigger fotos_hora_servidor before insert on public.fotos
  for each row execute function public.carimbar_foto();

-- ---------------------------------------------------------------------
-- Contratos e cronograma de parcelas (ADR-05: gravado na criação)
-- ---------------------------------------------------------------------
-- As condições variam por contrato (acréscimo, prazo, intervalo, 1º vencimento):
-- são DADOS informados pelo dono e gravados aqui, não regra fixa no código.
-- Padrão do negócio: R$ 1.000 em 6 parcelas semanais de R$ 250
--   -> valor_principal 1000, valor_total 1500, qtd_parcelas 6, dias_entre_parcelas 7.
create table public.contratos (
  id                    uuid primary key default gen_random_uuid(),
  cliente_id            uuid not null references public.clientes (id),
  origem                public.origem_contrato not null default 'novo',
  valor_principal       numeric(14,2) check (valor_principal > 0),     -- valor emprestado
  valor_total           numeric(14,2),                                 -- soma das parcelas acordada
  qtd_parcelas          integer not null check (qtd_parcelas between 1 and 360),
  dias_entre_parcelas   integer check (dias_entre_parcelas > 0),       -- 7 = semanal
  data_liberacao        date,
  primeiro_vencimento   date,
  regra_calculo         text not null,   -- versão da regra usada ('acrescimo-fixo-v1', 'caderno', ...)
  status                public.status_contrato not null default 'ativo',
  contrato_anterior_id  uuid references public.contratos (id),  -- renegociação
  criado_por            uuid not null default auth.uid() references public.perfis (id),
  criado_em             timestamptz not null default now(),
  constraint total_nao_menor_que_principal check (valor_total is null or valor_total >= valor_principal),
  -- Contratos novos têm condições completas; os vindos do caderno podem não ter.
  constraint condicoes_completas_em_contrato_novo check (
    origem = 'em_andamento'
    or (valor_principal is not null and valor_total is not null and dias_entre_parcelas is not null
        and data_liberacao is not null and primeiro_vencimento is not null)
  )
);

create table public.parcelas (
  id               uuid primary key default gen_random_uuid(),
  contrato_id      uuid not null references public.contratos (id),
  numero           integer not null check (numero > 0),
  vencimento       date not null,
  valor_principal  numeric(14,2) not null check (valor_principal >= 0),
  valor_juros      numeric(14,2) not null check (valor_juros >= 0),
  valor_total      numeric(14,2) generated always as (valor_principal + valor_juros) stored,
  unique (contrato_id, numero)
);

-- ---------------------------------------------------------------------
-- Livro-razão (ADR-04): somente inserção
-- Efeito de cada tipo sobre o saldo da parcela:
--   multa, juros_mora  -> aumentam
--   pagamento, desconto -> reduzem
--   estorno            -> anula o lançamento apontado em estorno_de
--   liberacao          -> saída de caixa do contrato (não pertence a parcela)
-- ---------------------------------------------------------------------
create table public.lancamentos (
  id                uuid primary key default gen_random_uuid(),
  contrato_id       uuid not null references public.contratos (id),
  parcela_id        uuid references public.parcelas (id),
  tipo              public.tipo_lancamento not null,
  valor             numeric(14,2) not null check (valor > 0),
  data_competencia  date not null,     -- dia em que o dinheiro mudou de mãos
  forma_pagamento   public.forma_pagamento,
  estorno_de        uuid unique references public.lancamentos (id),  -- unique: um estorno por lançamento
  observacao        text,
  criado_por        uuid not null default auth.uid() references public.perfis (id),
  criado_em         timestamptz not null default now(),
  constraint estorno_coerente      check ((tipo = 'estorno') = (estorno_de is not null)),
  constraint pagamento_tem_forma   check (tipo <> 'pagamento' or forma_pagamento is not null),
  constraint parcela_coerente      check (tipo = 'estorno' or ((tipo = 'liberacao') = (parcela_id is null)))
);

create or replace function public.bloquear_alteracao()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'A tabela % aceita só inserção. Corrija com estorno ou com um novo registro.', tg_table_name;
end
$$;

-- O trigger vale até para o dono do banco e para a service_role.
create trigger lancamentos_imutaveis before update or delete on public.lancamentos
  for each row execute function public.bloquear_alteracao();
create trigger lancamentos_sem_truncate before truncate on public.lancamentos
  for each statement execute function public.bloquear_alteracao();
create trigger parcelas_imutaveis before update or delete on public.parcelas
  for each row execute function public.bloquear_alteracao();

-- ---------------------------------------------------------------------
-- Uso de serviços pagos (ADR-12, fase 2)
-- ---------------------------------------------------------------------
create table public.uso_servicos (
  id          uuid primary key default gen_random_uuid(),
  servico     text not null check (servico in ('whatsapp', 'consulta_processos')),
  referencia  text,               -- id da mensagem ou da consulta no fornecedor
  custo       numeric(10,4),
  criado_em   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Índices: o Postgres NÃO indexa chaves estrangeiras sozinho.
-- parcelas(contrato_id) já é coberta pelo unique (contrato_id, numero).
-- ---------------------------------------------------------------------
create index lancamentos_parcela_idx  on public.lancamentos (parcela_id);
create index lancamentos_contrato_idx on public.lancamentos (contrato_id);
create index contratos_cliente_idx    on public.contratos (cliente_id);
create index clientes_motoboy_idx     on public.clientes (motoboy_id);
create index visitas_cliente_idx      on public.visitas (cliente_id);
create index visitas_motoboy_idx      on public.visitas (motoboy_id);
create index fotos_visita_idx         on public.fotos (visita_id);
create index parcelas_vencimento_idx  on public.parcelas (vencimento);

-- ---------------------------------------------------------------------
-- Views de saldo (security_invoker: respeitam a RLS de quem consulta)
-- O livro-razão guarda FATOS (quanto entrou, quando, em qual parcela).
-- Como cada pagamento se divide entre principal, juros e multa é
-- INTERPRETAÇÃO: quando o cliente definir a regra, ela entra como uma
-- view nova, sem migrar nenhum dado.
-- ---------------------------------------------------------------------
create view public.v_lancamentos_efetivos with (security_invoker = true) as
select l.*
from public.lancamentos l
where l.tipo <> 'estorno'
  and not exists (select 1 from public.lancamentos e where e.estorno_de = l.id);

create view public.v_parcelas_situacao with (security_invoker = true) as
select
  b.*,
  b.valor_total + b.encargos - b.abatido as saldo,
  case
    when b.valor_total + b.encargos - b.abatido > 0 and b.vencimento < public.hoje()
      then public.hoje() - b.vencimento
    else 0
  end as dias_atraso
from (
  select
    p.id          as parcela_id,
    p.contrato_id,
    c.cliente_id,
    c.status      as status_contrato,
    p.numero,
    p.vencimento,
    p.valor_total,
    coalesce(sum(l.valor) filter (where l.tipo in ('multa', 'juros_mora')), 0) as encargos,
    coalesce(sum(l.valor) filter (where l.tipo in ('pagamento', 'desconto')), 0) as abatido
  from public.parcelas p
  join public.contratos c on c.id = p.contrato_id
  left join public.v_lancamentos_efetivos l on l.parcela_id = p.id
  group by p.id, c.cliente_id, c.status
) b;

-- ---------------------------------------------------------------------
-- RLS
-- Regra geral: o dono lê tudo; escritas financeiras só por RPC;
-- o motoboy não lê tabelas financeiras nem "clientes" (ADR-07).
-- ---------------------------------------------------------------------
alter table public.perfis       enable row level security;
alter table public.clientes     enable row level security;
alter table public.visitas      enable row level security;
alter table public.fotos        enable row level security;
alter table public.contratos    enable row level security;
alter table public.parcelas     enable row level security;
alter table public.lancamentos  enable row level security;
alter table public.uso_servicos enable row level security;

create policy perfis_dono_le       on public.perfis for select to authenticated using (public.eh_dono());
create policy perfis_proprio_le    on public.perfis for select to authenticated using (id = auth.uid());

create policy clientes_dono_le     on public.clientes for select to authenticated using (public.eh_dono());
create policy clientes_dono_insere on public.clientes for insert to authenticated with check (public.eh_dono());
create policy clientes_dono_altera on public.clientes for update to authenticated
  using (public.eh_dono()) with check (public.eh_dono());

create policy visitas_dono_le        on public.visitas for select to authenticated using (public.eh_dono());
create policy visitas_motoboy_le     on public.visitas for select to authenticated using (motoboy_id = auth.uid());
create policy visitas_motoboy_insere on public.visitas for insert to authenticated
  with check (motoboy_id = auth.uid() and public.eh_motoboy() and public.cliente_do_motoboy(cliente_id));

create policy fotos_dono_le        on public.fotos for select to authenticated using (public.eh_dono());
create policy fotos_motoboy_le     on public.fotos for select to authenticated
  using (exists (select 1 from public.visitas v where v.id = visita_id and v.motoboy_id = auth.uid()));
create policy fotos_motoboy_insere on public.fotos for insert to authenticated
  with check (exists (select 1 from public.visitas v where v.id = visita_id and v.motoboy_id = auth.uid()));

create policy contratos_dono_le    on public.contratos    for select to authenticated using (public.eh_dono());
create policy parcelas_dono_le     on public.parcelas     for select to authenticated using (public.eh_dono());
create policy lancamentos_dono_le  on public.lancamentos  for select to authenticated using (public.eh_dono());
create policy uso_dono_le          on public.uso_servicos for select to authenticated using (public.eh_dono());

-- ---------------------------------------------------------------------
-- Funções de negócio (RPC). Todas conferem o perfil explicitamente.
-- ---------------------------------------------------------------------

-- Regra 'acrescimo-fixo-v1': principal e acréscimo divididos em partes iguais;
-- a última parcela absorve a diferença de arredondamento.
-- Ex.: 1000 / 1500 / 6x -> principal 5 x 166,67 + 166,65; juros 5 x 83,33 + 83,35;
--      todas as parcelas = 250,00.
-- É pura (não lê tabelas): o front pode chamá-la para mostrar a simulação ao
-- dono antes de ele confirmar as datas.
create or replace function public.calcular_parcelas(
  p_principal            numeric,
  p_total                numeric,
  p_qtd                  integer,
  p_primeiro_vencimento  date,
  p_dias_entre           integer)
returns table (numero integer, vencimento date, valor_principal numeric, valor_juros numeric)
language sql immutable
set search_path = ''
as $$
  with base as (
    select round(p_principal / p_qtd, 2)             as pr,
           round((p_total - p_principal) / p_qtd, 2) as ju
  )
  select
    n,
    p_primeiro_vencimento + (n - 1) * p_dias_entre,
    case when n < p_qtd then b.pr else p_principal - b.pr * (p_qtd - 1) end,
    case when n < p_qtd then b.ju else (p_total - p_principal) - b.ju * (p_qtd - 1) end
  from generate_series(1, p_qtd) as n, base b
$$;

create or replace function public.criar_contrato(
  p_cliente_id           uuid,
  p_valor                numeric,               -- valor emprestado
  p_valor_total          numeric,               -- soma das parcelas acordada
  p_qtd                  integer,
  p_data_liberacao       date,
  p_forma                public.forma_pagamento,
  p_primeiro_vencimento  date    default null,  -- null = liberação + intervalo
  p_dias_entre           integer default 7)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_contrato  uuid;
  v_primeiro  date := coalesce(p_primeiro_vencimento, p_data_liberacao + p_dias_entre);
  v_soma_pr   numeric(14,2);
  v_soma_tot  numeric(14,2);
begin
  if not public.eh_dono() then
    raise exception 'Apenas o dono cria contratos.';
  end if;
  if p_valor_total < p_valor then
    raise exception 'O valor total (%) não pode ser menor que o valor emprestado (%).', p_valor_total, p_valor;
  end if;
  if v_primeiro <= p_data_liberacao then
    raise exception 'O primeiro vencimento deve ser depois da liberação.';
  end if;

  insert into public.contratos
    (cliente_id, origem, valor_principal, valor_total, qtd_parcelas, dias_entre_parcelas,
     data_liberacao, primeiro_vencimento, regra_calculo, criado_por)
  values
    (p_cliente_id, 'novo', p_valor, p_valor_total, p_qtd, p_dias_entre,
     p_data_liberacao, v_primeiro, 'acrescimo-fixo-v1', auth.uid())
  returning id into v_contrato;

  insert into public.parcelas (contrato_id, numero, vencimento, valor_principal, valor_juros)
  select v_contrato, c.numero, c.vencimento, c.valor_principal, c.valor_juros
  from public.calcular_parcelas(p_valor, p_valor_total, p_qtd, v_primeiro, p_dias_entre) c;

  select coalesce(sum(p.valor_principal), 0), coalesce(sum(p.valor_total), 0)
    into v_soma_pr, v_soma_tot
  from public.parcelas p where p.contrato_id = v_contrato;

  if v_soma_pr <> p_valor or v_soma_tot <> p_valor_total then
    raise exception 'Cronograma não fecha: principal % / %, total % / %.', v_soma_pr, p_valor, v_soma_tot, p_valor_total;
  end if;

  insert into public.lancamentos (contrato_id, tipo, valor, data_competencia, forma_pagamento, criado_por)
  values (v_contrato, 'liberacao', p_valor, p_data_liberacao, p_forma, auth.uid());

  update public.clientes set status = 'ativo'
  where id = p_cliente_id and status = 'prospecto';

  return v_contrato;
end
$$;

-- Contratos que hoje estão no caderno: sem migração, o dono digita só as
-- parcelas que faltam. Sem isso, o painel mostra uma carteira incompleta.
-- p_parcelas = [{"numero": 4, "vencimento": "2027-01-10", "valor": 350.00}, ...]
-- A divisão entre principal e juros não é conhecida: tudo entra como principal.
create or replace function public.registrar_contrato_em_andamento(
  p_cliente_id uuid,
  p_parcelas   jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_contrato uuid;
begin
  if not public.eh_dono() then
    raise exception 'Apenas o dono registra contratos.';
  end if;
  if jsonb_typeof(p_parcelas) <> 'array' or jsonb_array_length(p_parcelas) = 0 then
    raise exception 'Informe ao menos uma parcela.';
  end if;

  insert into public.contratos (cliente_id, origem, qtd_parcelas, regra_calculo, criado_por)
  values (p_cliente_id, 'em_andamento', jsonb_array_length(p_parcelas), 'caderno', auth.uid())
  returning id into v_contrato;

  insert into public.parcelas (contrato_id, numero, vencimento, valor_principal, valor_juros)
  select v_contrato, (x->>'numero')::integer, (x->>'vencimento')::date, (x->>'valor')::numeric(14,2), 0
  from jsonb_array_elements(p_parcelas) as x;

  update public.clientes set status = 'ativo'
  where id = p_cliente_id and status = 'prospecto';

  return v_contrato;
end
$$;

create or replace function public.registrar_pagamento(
  p_parcela_id uuid,
  p_valor      numeric,
  p_data       date,
  p_forma      public.forma_pagamento,
  p_observacao text default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_contrato uuid;
  v_saldo    numeric(14,2);
  v_id       uuid;
begin
  -- PENDENTE: se o motoboy receber dinheiro em campo, ele também registra,
  -- e entra prestação de contas (conciliação do que recebeu x o que entregou).
  if not public.eh_dono() then
    raise exception 'Apenas o dono registra pagamentos.';
  end if;
  if p_data > public.hoje() then
    raise exception 'Data de pagamento no futuro.';
  end if;

  -- Trava a parcela: dois pagamentos simultâneos não passam juntos pela conferência de saldo.
  select p.contrato_id into v_contrato
  from public.parcelas p where p.id = p_parcela_id
  for update;

  if v_contrato is null then
    raise exception 'Parcela não encontrada.';
  end if;

  select s.saldo into v_saldo from public.v_parcelas_situacao s where s.parcela_id = p_parcela_id;

  -- PENDENTE: aceitar valor acima do saldo (adiantamento)? Por ora, recusa.
  if p_valor > v_saldo then
    raise exception 'Valor (%) acima do saldo da parcela (%).', p_valor, v_saldo;
  end if;

  insert into public.lancamentos
    (contrato_id, parcela_id, tipo, valor, data_competencia, forma_pagamento, observacao, criado_por)
  values
    (v_contrato, p_parcela_id, 'pagamento', p_valor, p_data, p_forma, p_observacao, auth.uid())
  returning id into v_id;

  if not exists (
    select 1 from public.v_parcelas_situacao s where s.contrato_id = v_contrato and s.saldo > 0
  ) then
    update public.contratos set status = 'quitado' where id = v_contrato;
  end if;

  return v_id;
end
$$;

create or replace function public.estornar_lancamento(
  p_lancamento_id uuid,
  p_motivo        text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  o    public.lancamentos%rowtype;
  v_id uuid;
begin
  if not public.eh_dono() then
    raise exception 'Apenas o dono estorna lançamentos.';
  end if;
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'O motivo do estorno é obrigatório.';
  end if;

  select * into o from public.lancamentos where id = p_lancamento_id;
  if not found then
    raise exception 'Lançamento não encontrado.';
  end if;
  if o.tipo = 'estorno' then
    raise exception 'Um estorno não se estorna: registre um novo lançamento.';
  end if;

  insert into public.lancamentos
    (contrato_id, parcela_id, tipo, valor, data_competencia, estorno_de, observacao, criado_por)
  values
    (o.contrato_id, o.parcela_id, 'estorno', o.valor, public.hoje(), o.id, p_motivo, auth.uid())
  returning id into v_id;

  -- Estornar um pagamento pode reabrir um contrato quitado.
  if exists (
    select 1 from public.v_parcelas_situacao s where s.contrato_id = o.contrato_id and s.saldo > 0
  ) then
    update public.contratos set status = 'ativo' where id = o.contrato_id and status = 'quitado';
  end if;

  return v_id;
end
$$;

-- Multa por atraso, lançada pelo dono.
-- PENDENTE: a regra da multa (valor fixo ou %, sobre a parcela ou sobre o
-- saldo, a partir de quantos dias, uma vez ou por dia). Até ela ser definida,
-- o dono informa o valor; depois, a função passa a sugerir/calcular.
-- Premissa: uma multa efetiva por parcela (estornar libera lançar outra).
create or replace function public.registrar_multa(
  p_parcela_id uuid,
  p_valor      numeric,
  p_observacao text default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_contrato uuid;
  v_atraso   integer;
  v_id       uuid;
begin
  if not public.eh_dono() then
    raise exception 'Apenas o dono lança multa.';
  end if;

  select p.contrato_id into v_contrato
  from public.parcelas p where p.id = p_parcela_id
  for update;

  if v_contrato is null then
    raise exception 'Parcela não encontrada.';
  end if;

  select s.dias_atraso into v_atraso from public.v_parcelas_situacao s where s.parcela_id = p_parcela_id;
  if v_atraso = 0 then
    raise exception 'A parcela não está em atraso.';
  end if;

  if exists (
    select 1 from public.v_lancamentos_efetivos l
    where l.parcela_id = p_parcela_id and l.tipo = 'multa'
  ) then
    raise exception 'Esta parcela já tem multa. Estorne a anterior para lançar outra.';
  end if;

  insert into public.lancamentos
    (contrato_id, parcela_id, tipo, valor, data_competencia, observacao, criado_por)
  values
    (v_contrato, p_parcela_id, 'multa', p_valor, public.hoje(), p_observacao, auth.uid())
  returning id into v_id;

  return v_id;
end
$$;

-- Captação pelo motoboy: cria o comerciante como prospecto na carteira dele.
create or replace function public.registrar_captacao(
  p_nome_fantasia text,
  p_telefone      text,
  p_endereco      text,
  p_documento     text,
  p_latitude      numeric,
  p_longitude     numeric)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.eh_motoboy() then
    raise exception 'Apenas motoboys registram captação.';
  end if;

  insert into public.clientes
    (nome_fantasia, telefone, endereco, documento, latitude, longitude, motoboy_id, status, criado_por)
  values
    (p_nome_fantasia, p_telefone, p_endereco, p_documento, p_latitude, p_longitude, auth.uid(), 'prospecto', auth.uid())
  returning id into v_id;

  return v_id;
end
$$;

-- O que o motoboy vê da carteira (ADR-07). Sem taxa, sem valor do contrato,
-- sem observações do dono.
-- PENDENTE: confirmar esses campos com o cliente.
create or replace function public.minha_carteira()
returns table (
  cliente_id          uuid,
  nome_fantasia       text,
  telefone            text,
  endereco            text,
  latitude            numeric,
  longitude           numeric,
  parcelas_em_atraso  bigint,
  valor_a_cobrar      numeric,
  maior_atraso_dias   integer,
  ultima_visita_em    timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select
    c.id,
    c.nome_fantasia,
    c.telefone,
    c.endereco,
    c.latitude,
    c.longitude,
    count(s.parcela_id) filter (where s.dias_atraso > 0),
    coalesce(sum(s.saldo) filter (where s.dias_atraso > 0), 0),
    coalesce(max(s.dias_atraso), 0),
    (select max(v.registrada_em) from public.visitas v where v.cliente_id = c.id)
  from public.clientes c
  left join public.v_parcelas_situacao s
         on s.cliente_id = c.id and s.status_contrato = 'ativo'
  where public.eh_motoboy() and c.motoboy_id = auth.uid()
  group by c.id
$$;

-- Painel do dono.
-- PENDENTE: as 3 perguntas do dono. "Total na rua" aqui = saldo a receber
-- (principal + juros + encargos) dos contratos ativos; se ele quiser só o
-- capital emprestado ainda não devolvido, é preciso definir como cada
-- pagamento se divide entre principal e juros.
create or replace function public.painel_resumo(p_inicio date, p_fim date)
returns table (
  total_na_rua         numeric,
  total_em_atraso      numeric,
  parcelas_em_atraso   bigint,
  recebido_no_periodo  numeric)
language sql stable
set search_path = ''
as $$
  select
    coalesce(sum(s.saldo) filter (where s.saldo > 0 and s.status_contrato = 'ativo'), 0),
    coalesce(sum(s.saldo) filter (where s.dias_atraso > 0 and s.status_contrato = 'ativo'), 0),
    count(*) filter (where s.dias_atraso > 0 and s.status_contrato = 'ativo'),
    (select coalesce(sum(l.valor), 0)
       from public.v_lancamentos_efetivos l
      where l.tipo = 'pagamento' and l.data_competencia between p_inicio and p_fim)
  from public.v_parcelas_situacao s
$$;

-- ---------------------------------------------------------------------
-- Privilégios
-- O Supabase concede tudo a anon e authenticated por padrão; aqui fechamos.
-- ---------------------------------------------------------------------
revoke all on all tables    in schema public from anon;
revoke all on all functions in schema public from public, anon;

revoke insert, update, delete, truncate
  on public.perfis, public.contratos, public.parcelas, public.lancamentos, public.uso_servicos
  from authenticated;
revoke update, delete, truncate on public.visitas, public.fotos from authenticated;
revoke delete, truncate on public.clientes from authenticated;

-- Funções usadas dentro de políticas e views precisam de EXECUTE para quem consulta.
grant execute on function public.hoje()                            to authenticated;
grant execute on function public.eh_dono()                         to authenticated;
grant execute on function public.eh_motoboy()                      to authenticated;
grant execute on function public.cliente_do_motoboy(uuid)          to authenticated;

-- RPCs chamadas pelo app.
grant execute on function public.calcular_parcelas(numeric, numeric, integer, date, integer)                         to authenticated;  -- pura: usada na simulação
grant execute on function public.criar_contrato(uuid, numeric, numeric, integer, date, public.forma_pagamento, date, integer) to authenticated;
grant execute on function public.registrar_multa(uuid, numeric, text)                                                to authenticated;
grant execute on function public.registrar_contrato_em_andamento(uuid, jsonb)                                        to authenticated;
grant execute on function public.registrar_pagamento(uuid, numeric, date, public.forma_pagamento, text)              to authenticated;
grant execute on function public.estornar_lancamento(uuid, text)                                                     to authenticated;
grant execute on function public.registrar_captacao(text, text, text, text, numeric, numeric)                        to authenticated;
grant execute on function public.minha_carteira()                                                                    to authenticated;
grant execute on function public.painel_resumo(date, date)                                                           to authenticated;

-- ---------------------------------------------------------------------
-- Storage: fotos de visita (bucket privado, uma pasta por motoboy)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('fotos-visitas', 'fotos-visitas', false);

create policy fotos_visitas_envio on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos-visitas'
    and public.eh_motoboy()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy fotos_visitas_leitura on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos-visitas'
    and (public.eh_dono() or (storage.foldername(name))[1] = auth.uid()::text)
  );
