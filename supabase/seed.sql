-- Só dados de desenvolvimento.
-- Usuários, perfis e comerciantes são criados por scripts/seed-usuarios.ts
-- (Admin API do Supabase local), porque inserir direto em auth.users
-- depende de detalhes internos do GoTrue que mudam entre versões.
-- Depois de `supabase db reset`, rode: npm run db:seed
select 1;
