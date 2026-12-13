// Roda a CLI do Supabase com as variáveis de .env.local carregadas
// (SUPABASE_DB_PASSWORD, SUPABASE_PROJECT_REF), sem imprimir segredos.
// Uso: node scripts/sb.mjs <args da CLI>   — ex.: node scripts/sb.mjs db push
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const args = process.argv.slice(2).map((a) =>
  a === "@REF" ? (process.env.SUPABASE_PROJECT_REF ?? "") : a,
);
// No Windows o npx precisa de shell: aspas protegem argumentos com espaço (ex.: caminhos).
const win = process.platform === "win32";
const finalArgs = win ? args.map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)) : args;
const r = spawnSync("npx", ["supabase", ...finalArgs], { stdio: "inherit", shell: win });
process.exit(r.status ?? 1);
