# Telas do front-end

Relação das telas a construir, por papel. Hoje existem só **esqueletos**: as páginas
chamam o banco certo e mostram os dados crus (`DadosCrus`), sem desenho final.

Legenda da coluna **Situação**:

- **Esqueleto** — a rota existe e já fala com o banco; falta a tela de verdade.
- **Pronta** — já tem desenho e uso real.
- **Nova** — não existe; o banco já tem o que ela precisa.
- **Nova + banco** — precisa de migração antes (ou de decisão `PENDENTE:`).

---

## Público (sem login)

| # | Tela | Rota | Situação | O que faz | Banco |
|---|---|---|---|---|---|
| P1 | Entrar | `/login` | Esqueleto | E-mail e senha; manda para a área do papel. Falta visual e "esqueci a senha". | Supabase Auth |
| P2 | Pedir crédito | `/solicitar` | Pronta | Pré-cadastro: dados do cadastro, renda, motivo, consentimento. | `enviar_solicitacao()` |
| P3 | Recuperar senha | `/recuperar-senha` | Nova | Pede o link por e-mail e define a senha nova. | Supabase Auth (`resetPasswordForEmail`) |

## Dono (navegador, escritório)

| # | Tela | Rota | Situação | O que faz | Banco |
|---|---|---|---|---|---|
| D1 | Painel | `/painel` | Esqueleto | Recebido no período, total na rua, inadimplência; atalhos para o que vence hoje e para os atrasados. | `painel_resumo()`, `v_parcelas_situacao` · `PENDENTE:` as 3 perguntas do dono |
| D2 | Solicitações | `/solicitacoes` | Pronta | Pedidos da página pública; marcar em análise / aprovada / recusada. | `solicitacoes`, `analisar_solicitacao()` |
| D3 | Clientes — lista | `/clientes` | Esqueleto | Busca por nome/documento, filtro por status e por motoboy, saldo e maior atraso por cliente. | `clientes`, `v_parcelas_situacao` |
| D4 | Cliente — ficha | `/clientes/[id]` | Nova | Dados cadastrais, motoboy responsável, contratos, histórico de visitas com fotos, observações internas. | `clientes`, `contratos`, `visitas`, `fotos` (+ URL assinada do Storage) |
| D5 | Cliente — novo / editar | `/clientes/novo`, `/clientes/[id]/editar` | Nova | Cadastro pelo dono, troca de motoboy da carteira, ativar/inativar. | insert/update em `clientes` (RLS: só dono) |
| D6 | Novo contrato | `/contratos/novo?cliente=` | Nova | Valor, total acordado, nº de parcelas, intervalo, 1º vencimento, forma de liberação; **simulação das parcelas antes de confirmar**. | `calcular_parcelas()` (simulação), `criar_contrato()` |
| D7 | Contrato em andamento | `/contratos/em-andamento?cliente=` | Nova | Passar para o sistema um contrato que está no caderno: digitar as parcelas como estão. | `registrar_contrato_em_andamento()` |
| D8 | Contrato — detalhe | `/contratos/[id]` | Esqueleto | Condições, parcelas com saldo e atraso, extrato de lançamentos (com os estornados riscados). Ações abaixo. | `contratos`, `v_parcelas_situacao`, `lancamentos` |
| D9 | Registrar pagamento | modal/rota em D8 | Nova | Parcela, valor, data, forma, observação. Mostra o saldo antes e depois **vindo do banco**. | `registrar_pagamento()` · `PENDENTE:` pagamento acima do saldo |
| D10 | Registrar multa | modal/rota em D8 | Nova | Parcela, valor, observação (valor digitado; sem cálculo automático). | `registrar_multa()` · `PENDENTE:` regra da multa |
| D11 | Estornar lançamento | modal/rota em D8 | Nova | Escolher o lançamento, motivo obrigatório, confirmação explícita. | `estornar_lancamento()` |
| D12 | Cobrança do dia | `/cobranca` | Nova | Parcelas que vencem hoje e atrasadas, agrupadas por motoboy; link de WhatsApp com a mensagem pronta. | `v_parcelas_situacao`, `src/lib/notificacao` |
| D13 | Visitas e fotos | `/visitas` | Nova | Linha do tempo das visitas de todos os motoboys, filtro por motoboy/data/tipo, fotos com hora do servidor e do aparelho e posição. | `visitas`, `fotos`, Storage |
| D14 | Equipe | `/equipe` | Nova + banco | Listar motoboys, convidar, desativar. Criar usuário exige a chave secreta: precisa de uma decisão (Edge Function ou rota de servidor dedicada) antes, porque hoje ela só existe em `scripts/` e `tests/`. | `perfis` + Auth Admin |
| D15 | Converter solicitação em cliente | ação em D2 | Nova + banco | Criar o cliente a partir do pedido aprovado e escolher o motoboy. | `PENDENTE:` em `20261214120000_solicitacoes.sql` |

## Motoboy (PWA, Android de entrada)

| # | Tela | Rota | Situação | O que faz | Banco |
|---|---|---|---|---|---|
| M1 | Minha carteira | `/carteira` | Esqueleto | Lista do dia ordenada por prioridade (atraso, vencimento hoje), endereço com link para o mapa, contador da fila de fotos. | `minha_carteira()` · `PENDENTE:` campos que o motoboy vê |
| M2 | Cliente — visita | `/visitas/[clienteId]` | Esqueleto | Dados do cliente da carteira, registrar visita (cobrança / análise), resultado, foto. GPS automático. | `minha_carteira()`, insert em `visitas`/`fotos`, `/api/fotos` |
| M3 | Análise do ponto | dentro de M2 | Nova + banco | Checklist da estrutura física do comércio + fotos. | `visitas.checklist` · `PENDENTE:` itens do checklist |
| M4 | Captação | `/captacao` | Esqueleto | Novo comerciante: nome, telefone, endereço, documento; GPS automático em vez de digitar latitude/longitude; foto da fachada. | `registrar_captacao()` |
| M5 | Fila de envio | `/fila` (ou faixa fixa no topo) | Nova | O que ainda não subiu, falhas, botão "tentar agora". Importante com rede ruim. | IndexedDB (`src/lib/fila-fotos`) |
| M6 | Sem conexão | página offline do SW | Nova | Aviso quando abrir o app sem rede, com acesso ao que já está na fila. | `public/sw.js` |
| M7 | Registrar recebimento em campo | dentro de M2 | Nova + banco | Só se o motoboy puder receber dinheiro. | `PENDENTE:` em `registrar_pagamento()` |

## Comuns às áreas logadas

| # | Tela | Situação | O que faz |
|---|---|---|---|
| C1 | Cabeçalho / navegação | Esqueleto | Menu do dono (desktop) e barra inferior do motoboy (celular, alvos de 44 px). |
| C2 | Erro e não encontrado | Nova | `error.tsx` e `not-found.tsx` com texto em português e caminho de volta. |
| C3 | Carregando | Esqueleto | Hoje é "Carregando…"; trocar por esqueletos leves, sem biblioteca. |

---

## Ordem sugerida

1. **O dinheiro do dia a dia do dono:** D8 → D9 → D11 → D6 → D3/D4 (sem isso o sistema não substitui o caderno).
2. **O motoboy em campo:** M1 → M2 → M4 → M5.
3. **Acompanhamento:** D1 → D12 → D13.
4. **Depois das decisões pendentes:** D7, D10, D14, D15, M3, M7.

## Decisões que travam telas

| Tela | Decisão |
|---|---|
| D1 | Quais são as 3 perguntas do painel; o que é "total na rua". |
| D9, M7 | Aceitar pagamento acima do saldo? O motoboy recebe dinheiro em campo? |
| D10 | Regra da multa (fixa ou %, sobre o quê). |
| D14 | Onde mora a criação de usuário (a chave secreta não pode ir para o app). |
| D15 | Quem converte a solicitação em cliente e com qual motoboy. |
| M1 | Campos que o motoboy vê da carteira (hoje inclui `valor_a_cobrar`). |
| M3 | Itens do checklist da análise do ponto. |
