@AGENTS.md

# IAX Serviços

Empréstimo para comerciantes com cobrança em campo. Dois papéis:

- **dono** — navegador no escritório: cria e aprova contratos, registra pagamento, multa e estorno, vê o painel.
- **motoboy** — PWA em Android de entrada: captação, análise do ponto, visitas de cobrança. Só vê a própria carteira.

Stack: Next.js 16 (App Router, RSC, `cacheComponents`), TypeScript estrito, Supabase (Postgres + RLS + RPC em plpgsql, Auth, Storage), Vitest. Não troque peças da stack sem perguntar.

## Princípio: o Postgres é a fronteira de confiança. O navegador nunca é confiável.

1. **Nenhuma regra de negócio no cliente.** Cálculo de parcelas, criação de contrato, pagamento, multa e estorno são funções do banco (RPC). O Next só chama essas funções com a sessão do usuário.
2. **Dinheiro é numeric.** Nunca faça conta de dinheiro com number do JavaScript. O front só exibe e formata valores vindos do banco.
3. **Livro-razão imutável.** lancamentos e parcelas só aceitam inserção. Uma correção é um estorno. Nunca escreva código que tente fazer UPDATE ou DELETE nessas tabelas.
4. **O motoboy não lê tabelas.** Ele lê pela RPC minha_carteira() e grava por registrar_captacao() e por insert em visitas/fotos (com RLS). Nunca crie uma tela do motoboy que faça select direto em clientes, contratos, parcelas ou lancamentos.
5. **A service_role key nunca chega ao navegador** nem a nenhum código que rode no cliente. Ela só aparece em scripts de seed e de teste. (Hoje é a `SUPABASE_SECRET_KEY`, `sb_secret_…`; usada só em `scripts/` e `tests/`.)
6. **Hora oficial é a do servidor.** O app pode mandar a hora do aparelho em capturada_no_aparelho_em, mas a que vale é preenchida por trigger.

## Regras de trabalho

- **Esquema só por migração nova** em `supabase/migrations/`. Nunca edite uma migração já aplicada e nunca crie nada pelo painel do Supabase.
- **Toda tabela, view ou função nova leva GRANT explícito na mesma migração.** O Supabase hospedado não dá privilégio padrão a `authenticated`/`service_role` em objetos novos do `public` (ver `20261213230000_privilegios_explicitos.sql`).
- **Toda mudança em função financeira vem com teste de integração** em `tests/integracao/`, rodando com a sessão real de cada papel.
- **Dinheiro nunca passa por aritmética em TypeScript.** Leia como texto (`coluna::text`, também em RPC: `.rpc(...).select("valor::text")`) e formate com `src/lib/formato` (`formatarReais`). Única exceção: os testes convertem texto em centavos `BigInt` (`centavos()` em `tests/integracao/helpers.ts`) para comparar somas exatas.
- **Itens marcados `PENDENTE:` não são implementados sem confirmação explícita.** No SQL ficam como estão; não invente regra para eles.
- Se algo no SQL parecer errado, não corrija em silêncio: mostre o problema e proponha a correção como migração nova.
- Tipos do banco: gere com a CLI em `src/lib/supabase/database.types.ts` e use em todo lugar (`createServerClient<Database>`).

## Como o app está montado

- `src/proxy.ts` (Next 16: substitui `middleware.ts`): renova a sessão; sem sessão → `/login` (em `/api/*` → 401).
- `src/lib/supabase/server.ts`: cliente com a sessão do usuário (Server Components, Server Actions, Route Handlers). Chama `await io()` porque o auth lê `Date.now()`.
- `src/lib/supabase/client.ts`: cliente do navegador, só chave publicável.
- `src/lib/auth/sessao.ts`: `obterPerfil()` e `exigirPapel(papel)`. **Chame `exigirPapel` em toda página e Server Action**, perto do dado: o layout não impede a página de renderizar (docs do Next, "Layouts and auth checks").
- Com `cacheComponents`, quem lê sessão/cookies fica dentro de `<Suspense>`.
- Telas do campo: Server Components por padrão; `"use client"` só em folhas interativas. Sem biblioteca de gráficos.
- Fotos: `src/components/ui/enviar-foto.tsx` comprime no aparelho (lado maior 1600 px, JPEG 0,7), anota latitude/longitude e hora do aparelho e põe na fila do IndexedDB. `public/sw.js` (escrito à mão) envia para `src/app/api/fotos/route.ts` quando há rede. As constantes da fila estão em `src/lib/fila-fotos/contrato.ts` **e** repetidas em `public/sw.js`.
- Notificação: `src/lib/notificacao` — interface `Notificador.enviar(cliente, modelo, dados)`; a única implementação, `whatsappLink`, só monta `https://wa.me/<telefone>?text=<texto>`. Nenhuma API de WhatsApp.
- Visual: `src/styles/tokens.css`. Evite gradientes roxo/índigo, texto em gradiente, todo conteúdo em cartão arredondado com sombra, fileira de 4 indicadores com minigráfico, emoji em título e cara padrão de biblioteca de componentes.

## Comandos

O desenvolvimento usa um **projeto Supabase de dev na nuvem** (o Docker local não coube no disco). A CLI 3 mira o banco **local** por padrão: os scripts `:dev` passam `--remote` (via `scripts/sb.mjs`, que lê `.env.local`).

| O quê | Dev na nuvem | Local (CLI + Docker) |
|---|---|---|
| Subir o Supabase | — | `npm run db:start` / `npm run db:stop` |
| Vincular o projeto | `npm run db:link` | — |
| Aplicar migrações | `npm run db:push` | (o reset aplica) |
| Recriar o banco + seed (**apaga tudo**) | `npm run db:reset:dev` | `npm run db:reset` |
| Só o seed (idempotente) | `npm run db:seed` | `npm run db:seed` |
| Gerar tipos | `npm run db:types:dev` | `npm run db:types` |

- App: `npm run dev` · build: `npm run build` · produção local: `npm run start`
- Testes (integração contra o banco do `.env.local` + unidade): `npm test`
- Checagens: `npm run typecheck` · `npm run lint`
- Docker: ver o cabeçalho do `Dockerfile` (as `NEXT_PUBLIC_*` vão como `--build-arg`; a chave secreta nunca entra na imagem).
- Ícones provisórios: `node scripts/gerar-icones.mjs`

Usuários de teste (só dev): `dono@iax.test`, `motoboy1@iax.test`, `motoboy2@iax.test` — senhas em `scripts/seed-usuarios.ts` e `.env.example`.
