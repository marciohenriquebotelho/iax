import { NextResponse, type NextRequest } from "next/server";
import { atualizarSessao } from "@/lib/supabase/proxy";

// Next 16: o antigo middleware.ts agora se chama proxy.ts (ao lado de app/).
// Ele só renova a sessão e manda quem não está logado para /login.
// O papel (dono/motoboy) é checado no servidor, em src/lib/auth.
// /solicitar: pré-cadastro de quem quer crédito (sem login; grava só pela
// RPC enviar_solicitacao, que o papel anon pode executar).
const ROTAS_PUBLICAS = ["/login", "/solicitar"];

export async function proxy(request: NextRequest) {
  const { response, autenticado } = await atualizarSessao(request);
  const { pathname } = request.nextUrl;
  const publica = ROTAS_PUBLICAS.some(
    (rota) => pathname === rota || pathname.startsWith(`${rota}/`),
  );

  // API (ex.: fila de fotos do service worker): 401, nunca redirecionar.
  if (!autenticado && pathname.startsWith("/api/")) {
    return Response.json({ erro: "Sessão expirada." }, { status: 401 });
  }

  if (!autenticado && !publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const redirecionamento = NextResponse.redirect(url);
    response.cookies
      .getAll()
      .forEach((cookie) => redirecionamento.cookies.set(cookie));
    return redirecionamento;
  }

  return response;
}

export const config = {
  matcher: [
    // Tudo, menos arquivos estáticos, imagens, ícones, manifest e service worker.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
