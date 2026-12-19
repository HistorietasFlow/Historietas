import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  decodificarSlugSeguro,
  obterNumeroCapituloSeguro,
} from "@/app/obra/[slug]/capitulo/[numero]/lib/obra-chapter-canonical-route-utils";
import {
  criarSupabasePublicClient,
  supabasePublicoConfigurado,
} from "@/lib/supabase/public";
import {
  erroExigeLimpezaSessaoLocal,
  obterChaveSessaoSupabase,
  obterNomesCookiesSessaoSupabase,
} from "@/lib/supabase/session-recovery.mjs";
import { reconhecerRotaPrevia } from "@/lib/rota-previa-abertura";
import { downloadsAtivos } from "@/lib/downloads-piloto";
import { recusarFonteLocalDinamica } from "@/lib/server/capas/proteger-otimizador";

const rotasProtegidas = [
  "/aceitar-termos",
  "/adicionar-capitulo",
  "/admin",
  "/configuracoes",
  "/editar-capitulo",
  "/editar-obra",
  "/notificacoes",
  "/painel-autor",
  "/publicar",
  "/seguindo",
  "/ver-arquivo",
] as const;

type CookieParaSalvar = {
  name: string;
  value: string;
  options: CookieOptions;
};

function normalizarPathname(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }

  return pathname || "/";
}

function rotaEstaProtegida(pathname: string) {
  const caminho = normalizarPathname(pathname);

  return rotasProtegidas.some(
    (rota) => caminho === rota || caminho.startsWith(`${rota}/`),
  );
}

function urlSupabaseValida(url: string) {
  if (!url) {
    return false;
  }

  try {
    const urlValidada = new URL(url);

    return (
      ["https:", "http:"].includes(urlValidada.protocol) &&
      Boolean(urlValidada.hostname)
    );
  } catch {
    return false;
  }
}

function obterRedirectToSeguro(valor: string | null, fallback: string) {
  const destino = typeof valor === "string" ? valor.trim() : "";

  if (
    !destino ||
    !destino.startsWith("/") ||
    destino.startsWith("//") ||
    destino.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(destino)
  ) {
    return fallback;
  }

  try {
    const origemInterna = "https://historietas.local";
    const urlDestino = new URL(destino, origemInterna);
    const caminho = normalizarPathname(urlDestino.pathname);

    if (urlDestino.origin !== origemInterna) {
      return fallback;
    }

    if (caminho === "/login" || caminho.startsWith("/login/")) {
      return fallback;
    }

    return `${urlDestino.pathname}${urlDestino.search}${urlDestino.hash}`;
  } catch {
    return fallback;
  }
}

function obterPathComBusca(request: NextRequest) {
  return `${request.nextUrl.pathname}${request.nextUrl.search}`;
}

function obterAlvoCapituloCanonico(pathname: string) {
  const correspondencia = pathname.match(
    /^\/obra\/([^/]+)\/capitulo\/([^/]+)$/,
  );

  if (!correspondencia) {
    return null;
  }

  const slug = decodificarSlugSeguro(correspondencia[1] || "");
  const numero = obterNumeroCapituloSeguro(correspondencia[2] || "");

  return { slug, numero };
}

async function capituloCanonicoPublicoInexistente(pathname: string) {
  const alvo = obterAlvoCapituloCanonico(pathname);

  if (!alvo) {
    return false;
  }

  if (!alvo.slug || alvo.numero === null) {
    return true;
  }

  if (!supabasePublicoConfigurado) {
    return false;
  }

  try {
    const supabase = criarSupabasePublicClient({ fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) });
    const { data, error } = await supabase
      .rpc("existe_capitulo_projecao_publica", { p_slug: alvo.slug, p_numero: alvo.numero });

    if (error) {
      return false;
    }

    return data === false;
  } catch {
    return false;
  }
}

function aplicarCookiesNaResposta(
  resposta: NextResponse,
  cookiesParaSalvar: CookieParaSalvar[],
) {
  cookiesParaSalvar.forEach(({ name, value, options }) => {
    resposta.cookies.set(name, value, options);
  });

  return resposta;
}

function criarRespostaContinuar(
  request: NextRequest,
  cookiesParaSalvar: CookieParaSalvar[] = [],
) {
  return aplicarCookiesNaResposta(
    NextResponse.next({
      request: {
        headers: request.headers,
      },
    }),
    cookiesParaSalvar,
  );
}

function criarRespostaNaoEncontrado(request: NextRequest) {
  const destino = request.nextUrl.clone();

  destino.pathname = "/_not-found";
  destino.search = "";
  destino.hash = "";

  return NextResponse.rewrite(destino, { status: 404 });
}

function criarRedirectSeguro(
  request: NextRequest,
  destino: string,
  cookiesParaSalvar: CookieParaSalvar[] = [],
) {
  const destinoSeguro = obterRedirectToSeguro(destino, "/");
  const destinoUrl = new URL(destinoSeguro, request.url);
  const redirectUrl = request.nextUrl.clone();

  redirectUrl.pathname = destinoUrl.pathname;
  redirectUrl.search = destinoUrl.search;
  redirectUrl.hash = destinoUrl.hash;

  return aplicarCookiesNaResposta(
    NextResponse.redirect(redirectUrl),
    cookiesParaSalvar,
  );
}

function criarRedirectLogin(
  request: NextRequest,
  cookiesParaSalvar: CookieParaSalvar[] = [],
) {
  const redirectUrl = request.nextUrl.clone();
  const redirectTo = obterRedirectToSeguro(obterPathComBusca(request), "/");

  redirectUrl.pathname = "/login";
  redirectUrl.search = "";
  redirectUrl.hash = "";
  redirectUrl.searchParams.set("redirectTo", redirectTo);

  return aplicarCookiesNaResposta(
    NextResponse.redirect(redirectUrl),
    cookiesParaSalvar,
  );
}

function chaveCookie(cookie: CookieParaSalvar) {
  return [
    cookie.name,
    cookie.options.path || "",
    cookie.options.domain || "",
  ].join(":");
}

function combinarCookiesPendentes(
  cookiesAtuais: CookieParaSalvar[],
  novosCookies: CookieParaSalvar[],
) {
  const cookiesPorChave = new Map(
    cookiesAtuais.map((cookie) => [chaveCookie(cookie), cookie]),
  );

  novosCookies.forEach((cookie) => {
    cookiesPorChave.set(chaveCookie(cookie), cookie);
  });

  return Array.from(cookiesPorChave.values());
}

function criarCookiesAuthExpirados(request: NextRequest, supabaseUrl: string) {
  return obterNomesCookiesSessaoSupabase(
    request.cookies.getAll().map(({ name }) => name),
    supabaseUrl,
  ).map<CookieParaSalvar>((name) => ({
    name,
    value: "",
    options: {
      path: "/",
      sameSite: "lax",
      httpOnly: false,
      maxAge: 0,
    },
  }));
}

export async function proxy(request: NextRequest) {
  const pathname = normalizarPathname(request.nextUrl.pathname);
  if (pathname.startsWith("/downloads-offline/")) {
    return downloadsAtivos ? NextResponse.next() : new NextResponse(null, { status: 404 });
  }
  if (downloadsAtivos && (pathname === "/api/downloads-piloto" ||
    pathname === "/api/downloads-piloto/permissao" || pathname === "/downloads")) {
    return NextResponse.next();
  }

  // Estas rotas validam a credencial original antes de entregar texto ou assinar um arquivo.
  if (pathname === "/api/arquivos-obras/url" || reconhecerRotaPrevia(request.nextUrl.pathname)) {
    return NextResponse.next();
  }
  if (pathname === "/_next/image") {
    return recusarFonteLocalDinamica(request) ?? criarRespostaContinuar(request);
  }
  const estaNoLogin = pathname === "/login";
  const precisaLogin = rotaEstaProtegida(pathname);

  if (await capituloCanonicoPublicoInexistente(pathname)) {
    return criarRespostaNaoEncontrado(request);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const supabasePublicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  if (!urlSupabaseValida(supabaseUrl) || !supabasePublicKey) {
    return precisaLogin
      ? criarRedirectLogin(request)
      : criarRespostaContinuar(request);
  }

  let cookiesPendentes: CookieParaSalvar[] = [];
  let response = criarRespostaContinuar(request);

  const supabase = createServerClient(supabaseUrl, supabasePublicKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieParaSalvar[]) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        cookiesPendentes = combinarCookiesPendentes(
          cookiesPendentes,
          cookiesToSet,
        );
        response = criarRespostaContinuar(request, cookiesPendentes);
      },
    },
  });

  let usuarioAutenticado = false;
  let falhaAoValidarSessao = false;
  let sessaoIrrecuperavel = false;
  let retornoRecuperacaoSemSessao = false;

  try {
    const { data, error } = await supabase.auth.getUser();

    usuarioAutenticado = Boolean(data.user);
    falhaAoValidarSessao = Boolean(error);
    sessaoIrrecuperavel = erroExigeLimpezaSessaoLocal(error);
    retornoRecuperacaoSemSessao =
      error?.name === "AuthSessionMissingError" &&
      pathname === "/auth/callback" &&
      request.nextUrl.searchParams.get("next") === "/redefinir-senha" &&
      request.nextUrl.searchParams.has("code");
  } catch (error) {
    falhaAoValidarSessao = true;
    sessaoIrrecuperavel = erroExigeLimpezaSessaoLocal(error);
  }

  if (sessaoIrrecuperavel) {
    // O callback precisa do verificador ate a troca PKCE pelo SDK.
    const verificador = obterChaveSessaoSupabase(supabaseUrl) + "-code-verifier";
    const cookiesExpirados = criarCookiesAuthExpirados(request, supabaseUrl).filter(
      ({ name }) => !retornoRecuperacaoSemSessao || name !== verificador,
    );

    cookiesExpirados.forEach(({ name }) => {
      request.cookies.set(name, "");
    });

    cookiesPendentes = combinarCookiesPendentes(
      cookiesPendentes,
      cookiesExpirados,
    );
    response = criarRespostaContinuar(request, cookiesPendentes);
  }

  if (precisaLogin && (falhaAoValidarSessao || !usuarioAutenticado)) {
    return criarRedirectLogin(request, cookiesPendentes);
  }

  if (estaNoLogin && usuarioAutenticado) {
    const redirectTo = request.nextUrl.searchParams.get("redirectTo");

    return criarRedirectSeguro(
      request,
      obterRedirectToSeguro(redirectTo, "/"),
      cookiesPendentes,
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/downloads-offline/:path*",
    "/_next/image",
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml|json)$).*)",
  ],
};
