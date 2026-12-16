-- Ajustes nas funções de contrato (frente A).
--
-- Correções apontadas no Bloco B:
--   1. registrar_pagamento e registrar_multa aceitavam contrato cancelado,
--      renegociado ou quitado. Agora só contrato ativo.
--   2. O segundo estorno do mesmo lançamento devolvia o erro bruto da
--      unique (estorno_de). Agora há conferência explícita, com a linha
--      original travada, e mensagem clara.
-- Mensagens claras em vez de erro de constraint (valor zero, parcela
-- repetida, cliente inexistente), para as telas mostrarem ao dono.
--
-- Apoio às telas, sem regra nova:
--   * simular_contrato(): o mesmo cronograma que criar_contrato() gravaria,
--     já com valor_total por parcela (o front não soma dinheiro).
--   * v_contratos_situacao: totais por contrato, somados no banco.

-- ---------------------------------------------------------------------
-- Validação comum das condições de um contrato novo.
-- ---------------------------------------------------------------------
create or replace function public.validar_condicoes_contrato(
  p_valor               numeric,
  p_valor_total         numeric,
  p_qtd                 integer,
  p_data_liberacao      date,
  p_primeiro_vencimento date,
  p_dias_entre          integer)
returns void
language plpgsql immutable
set search_path = ''
as $$
begin
  if p_valor is null or p_valor <= 0 then
    raise exception 'O valor emprestado deve ser maior que zero.';
  end if;
  if p_valor_total is null or p_valor_total < p_valor then
    raise exception 'O valor total (%) não pode ser menor que o valor emprestado (%).', p_valor_total, p_valor;
  end if;
  if p_qtd is null or p_qtd not between 1 and 360 then
    raise exception 'A quantidade de parcelas deve ficar entre 1 e 360.';
  end if;
  if p_dias_entre is null or p_dias_entre <= 0 then
    raise exception 'O intervalo entre parcelas deve ser de pelo menos 1 dia.';
  end if;
  if p_data_liberacao is null then
    raise exception 'Informe a data de liberação.';
  end if;
  if p_primeiro_vencimento <= p_data_liberacao then
    raise exception 'O primeiro vencimento deve ser depois da liberação.';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- Simulação: exatamente o que criar_contrato() gravaria.
-- ---------------------------------------------------------------------
create or replace function public.simular_contrato(
  p_valor               numeric,
  p_valor_total         numeric,
  p_qtd                 integer,
  p_data_liberacao      date,
  p_primeiro_vencimento date    default null,
  p_dias_entre          integer default 7)
returns table (
  numero          integer,
  vencimento      date,
  valor_principal numeric,
  valor_juros     numeric,
  valor_total     numeric)
language plpgsql immutable
set search_path = ''
as $$
declare
  v_primeiro date := coalesce(p_primeiro_vencimento, p_data_liberacao + p_dias_entre);
begin
  perform public.validar_condicoes_contrato(
    p_valor, p_valor_total, p_qtd, p_data_liberacao, v_primeiro, p_dias_entre);

  return query
  select c.numero, c.vencimento, c.valor_principal, c.valor_juros,
         (c.valor_principal + c.valor_juros)::numeric(14,2)
  from public.calcular_parcelas(p_valor, p_valor_total, p_qtd, v_primeiro, p_dias_entre) c;
end
$$;

-- ---------------------------------------------------------------------
-- criar_contrato: mesma regra, validação comum e cliente conferido.
-- ---------------------------------------------------------------------
create or replace function public.criar_contrato(
  p_cliente_id           uuid,
  p_valor                numeric,
  p_valor_total          numeric,
  p_qtd                  integer,
  p_data_liberacao       date,
  p_forma                public.forma_pagamento,
  p_primeiro_vencimento  date    default null,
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
  if not exists (select 1 from public.clientes where id = p_cliente_id) then
    raise exception 'Cliente não encontrado.';
  end if;
  perform public.validar_condicoes_contrato(
    p_valor, p_valor_total, p_qtd, p_data_liberacao, v_primeiro, p_dias_entre);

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

-- ---------------------------------------------------------------------
-- Contrato do caderno: mensagens claras para parcela inválida ou repetida.
-- ---------------------------------------------------------------------
create or replace function public.registrar_contrato_em_andamento(
  p_cliente_id uuid,
  p_parcelas   jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_contrato uuid;
  v_item     jsonb;
begin
  if not public.eh_dono() then
    raise exception 'Apenas o dono registra contratos.';
  end if;
  if not exists (select 1 from public.clientes where id = p_cliente_id) then
    raise exception 'Cliente não encontrado.';
  end if;
  if p_parcelas is null or jsonb_typeof(p_parcelas) <> 'array' or jsonb_array_length(p_parcelas) = 0 then
    raise exception 'Informe ao menos uma parcela.';
  end if;

  for v_item in select * from jsonb_array_elements(p_parcelas) loop
    if coalesce(v_item->>'numero', '') !~ '^[0-9]{1,3}$' or (v_item->>'numero')::integer < 1 then
      raise exception 'Número de parcela inválido: %.', coalesce(v_item->>'numero', 'vazio');
    end if;
    if coalesce(v_item->>'vencimento', '') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'Parcela %: vencimento inválido.', v_item->>'numero';
    end if;
    if coalesce(v_item->>'valor', '') !~ '^[0-9]+(\.[0-9]{1,2})?$' or (v_item->>'valor')::numeric <= 0 then
      raise exception 'Parcela %: valor inválido.', v_item->>'numero';
    end if;
  end loop;

  if (select count(distinct (x->>'numero')::integer) from jsonb_array_elements(p_parcelas) x)
     <> jsonb_array_length(p_parcelas) then
    raise exception 'Há parcelas com o mesmo número.';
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

-- ---------------------------------------------------------------------
-- Pagamento: só em contrato ativo; valor maior que zero.
-- ---------------------------------------------------------------------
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
  v_status   public.status_contrato;
  v_saldo    numeric(14,2);
  v_id       uuid;
begin
  -- PENDENTE: se o motoboy receber dinheiro em campo, ele também registra,
  -- e entra prestação de contas (conciliação do que recebeu x o que entregou).
  if not public.eh_dono() then
    raise exception 'Apenas o dono registra pagamentos.';
  end if;
  if p_valor is null or p_valor <= 0 then
    raise exception 'O valor do pagamento deve ser maior que zero.';
  end if;
  if p_data is null then
    raise exception 'Informe a data do pagamento.';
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

  select c.status into v_status from public.contratos c where c.id = v_contrato;
  if v_status <> 'ativo' then
    raise exception 'Contrato %: só contrato ativo recebe pagamento.', v_status;
  end if;

  select s.saldo into v_saldo from public.v_parcelas_situacao s where s.parcela_id = p_parcela_id;

  -- PENDENTE: aceitar valor acima do saldo (adiantamento)? Por ora, recusa.
  if p_valor > v_saldo then
    raise exception 'Valor (%) acima do saldo da parcela (%).', p_valor, v_saldo;
  end if;

  insert into public.lancamentos
    (contrato_id, parcela_id, tipo, valor, data_competencia, forma_pagamento, observacao, criado_por)
  values
    (v_contrato, p_parcela_id, 'pagamento', p_valor, p_data, p_forma, nullif(trim(p_observacao), ''), auth.uid())
  returning id into v_id;

  if not exists (
    select 1 from public.v_parcelas_situacao s where s.contrato_id = v_contrato and s.saldo > 0
  ) then
    update public.contratos set status = 'quitado' where id = v_contrato;
  end if;

  return v_id;
end
$$;

-- ---------------------------------------------------------------------
-- Estorno: conferência explícita do estorno em duplicidade.
-- ---------------------------------------------------------------------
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

  -- FOR UPDATE só trava a linha (o trigger de imutabilidade é BEFORE UPDATE/DELETE):
  -- dois estornos simultâneos do mesmo lançamento esperam um pelo outro.
  select * into o from public.lancamentos where id = p_lancamento_id for update;
  if not found then
    raise exception 'Lançamento não encontrado.';
  end if;
  if o.tipo = 'estorno' then
    raise exception 'Um estorno não se estorna: registre um novo lançamento.';
  end if;
  if exists (select 1 from public.lancamentos e where e.estorno_de = o.id) then
    raise exception 'Este lançamento já foi estornado.';
  end if;

  insert into public.lancamentos
    (contrato_id, parcela_id, tipo, valor, data_competencia, estorno_de, observacao, criado_por)
  values
    (o.contrato_id, o.parcela_id, 'estorno', o.valor, public.hoje(), o.id, trim(p_motivo), auth.uid())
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

-- ---------------------------------------------------------------------
-- Multa: só em contrato ativo; valor maior que zero.
-- ---------------------------------------------------------------------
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
  v_status   public.status_contrato;
  v_atraso   integer;
  v_id       uuid;
begin
  if not public.eh_dono() then
    raise exception 'Apenas o dono lança multa.';
  end if;
  if p_valor is null or p_valor <= 0 then
    raise exception 'O valor da multa deve ser maior que zero.';
  end if;

  select p.contrato_id into v_contrato
  from public.parcelas p where p.id = p_parcela_id
  for update;

  if v_contrato is null then
    raise exception 'Parcela não encontrada.';
  end if;

  select c.status into v_status from public.contratos c where c.id = v_contrato;
  if v_status <> 'ativo' then
    raise exception 'Contrato %: só contrato ativo recebe multa.', v_status;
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
    (v_contrato, p_parcela_id, 'multa', p_valor, public.hoje(), nullif(trim(p_observacao), ''), auth.uid())
  returning id into v_id;

  return v_id;
end
$$;

-- ---------------------------------------------------------------------
-- Totais por contrato (security_invoker: o motoboy não vê nada).
-- ---------------------------------------------------------------------
create view public.v_contratos_situacao with (security_invoker = true) as
select
  s.contrato_id,
  s.cliente_id,
  cl.nome_fantasia                                 as cliente_nome,
  s.status_contrato,
  count(*)                                         as parcelas,
  count(*) filter (where s.saldo <= 0)             as parcelas_pagas,
  count(*) filter (where s.dias_atraso > 0)        as parcelas_em_atraso,
  coalesce(max(s.dias_atraso), 0)                  as maior_atraso_dias,
  min(s.vencimento) filter (where s.saldo > 0)     as proximo_vencimento,
  sum(s.valor_total)                               as valor_parcelas,
  sum(s.encargos)                                  as encargos,
  sum(s.abatido)                                   as abatido,
  sum(s.saldo)                                     as saldo,
  coalesce(sum(s.saldo) filter (where s.dias_atraso > 0), 0) as saldo_em_atraso
from public.v_parcelas_situacao s
join public.clientes cl on cl.id = s.cliente_id
group by s.contrato_id, s.cliente_id, cl.nome_fantasia, s.status_contrato;

-- ---------------------------------------------------------------------
-- Privilégios (funções novas nascem com EXECUTE para PUBLIC: tirar).
-- As funções recriadas com "create or replace" mantêm os grants que tinham.
-- ---------------------------------------------------------------------
revoke all on function public.validar_condicoes_contrato(numeric, numeric, integer, date, date, integer) from public, anon;
revoke all on function public.simular_contrato(numeric, numeric, integer, date, date, integer) from public, anon;

grant execute on function public.validar_condicoes_contrato(numeric, numeric, integer, date, date, integer) to authenticated, service_role;
grant execute on function public.simular_contrato(numeric, numeric, integer, date, date, integer) to authenticated, service_role;

grant select on public.v_contratos_situacao to authenticated, service_role;
