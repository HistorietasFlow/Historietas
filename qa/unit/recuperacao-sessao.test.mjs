import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server.js";
import { loadApplicationModule } from "../helpers/load-application-module.mjs";
import {
  erroExigeLimpezaSessaoLocal,
  obterChaveSessaoSupabase,
  obterNomesCookiesSessaoSupabase,
} from "../../lib/supabase/session-recovery.mjs";

test("reconhece refresh token removido pelo código oficial", () => {
  assert.equal(
    erroExigeLimpezaSessaoLocal({ code: "refresh_token_not_found" }),
    true,
  );
});

test("mantém compatibilidade com a mensagem do AuthApiError", () => {
  assert.equal(
    erroExigeLimpezaSessaoLocal({
      message: "Invalid Refresh Token: Refresh Token Not Found",
    }),
    true,
  );
});

test("reconhece sessão revogada e refresh token já utilizado", () => {
  assert.equal(
    erroExigeLimpezaSessaoLocal({ code: "session_not_found" }),
    true,
  );
  assert.equal(
    erroExigeLimpezaSessaoLocal({ code: "refresh_token_already_used" }),
    true,
  );
  assert.equal(erroExigeLimpezaSessaoLocal({ code: "session_expired" }), true);
  assert.equal(erroExigeLimpezaSessaoLocal({ code: "bad_jwt" }), true);
  assert.equal(erroExigeLimpezaSessaoLocal({ code: "user_banned" }), true);
  assert.equal(erroExigeLimpezaSessaoLocal({ code: "user_not_found" }), true);
});

test("não encerra a sessão em erros temporários ou de credenciais", () => {
  assert.equal(erroExigeLimpezaSessaoLocal(new Error("fetch failed")), false);
  assert.equal(
    erroExigeLimpezaSessaoLocal({ code: "over_request_rate_limit", status: 429 }),
    false,
  );
  assert.equal(
    erroExigeLimpezaSessaoLocal({ code: "invalid_credentials", status: 400 }),
    false,
  );
  assert.equal(
    erroExigeLimpezaSessaoLocal({ message: "Internal Server Error", status: 500 }),
    false,
  );
});

test("deriva a chave Auth do projeto Supabase", () => {
  assert.equal(
    obterChaveSessaoSupabase("https://drqqgfxrchnymetmpabd.supabase.co"),
    "sb-drqqgfxrchnymetmpabd-auth-token",
  );
  assert.equal(obterChaveSessaoSupabase("não-é-url"), "");
});

test("seleciona apenas os cookies Auth do projeto atual", () => {
  const url = "https://drqqgfxrchnymetmpabd.supabase.co";
  const chave = "sb-drqqgfxrchnymetmpabd-auth-token";

  assert.deepEqual(
    obterNomesCookiesSessaoSupabase(
      [
        chave,
        `${chave}.0`,
        `${chave}.1`,
        `${chave}-code-verifier`,
        "historietas-configuracoes-conta",
        "sb-outroprojeto-auth-token",
        chave,
      ],
      url,
    ),
    [chave, `${chave}.0`, `${chave}.1`, `${chave}-code-verifier`],
  );
});

test("só atualiza a rota ao recuperar uma sessão local existente", async (t) => {
  const url = "http://127.0.0.1:54321";
  const chave = obterChaveSessaoSupabase(url);
  const urlOriginal = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const documentoOriginal = Object.getOwnPropertyDescriptor(globalThis, "document");
  process.env.NEXT_PUBLIC_SUPABASE_URL = url;
  t.after(() => {
    if (urlOriginal === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = urlOriginal;
    if (documentoOriginal) Object.defineProperty(globalThis, "document", documentoOriginal);
    else delete globalThis.document;
  });

  const chamadas = [];
  let cookies = "tema=foco; sb-outroprojeto-auth-token=fixture";
  globalThis.document = {
    get cookie() { return cookies; },
    set cookie(valor) { chamadas.push(valor.split(";", 1)[0]); },
  };
  const { default: recuperarSessao } = loadApplicationModule("components/SupabaseSessionRecovery.tsx", {
    react: { useEffect: iniciar => iniciar() },
    "next/navigation": { useRouter: () => ({ refresh: () => chamadas.push("refresh") }) },
    "@/lib/supabase/client": { supabase: { auth: {
      getUser: async () => {
        chamadas.push("getUser");
        return { error: { name: "AuthSessionMissingError" } };
      },
      signOut: async ({ scope }) => chamadas.push(scope),
    } } },
    "@/lib/supabase/session-recovery.mjs": { erroExigeLimpezaSessaoLocal, obterNomesCookiesSessaoSupabase },
  });

  recuperarSessao();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(chamadas, []);

  cookies += `; ${chave}.0=fixture`;
  recuperarSessao();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(chamadas, ["getUser", `${chave}.0=`, "local", `${chave}.0=`, "refresh"]);
});

const retornoSenha = "/auth/callback?next=%2Fredefinir-senha&code=fixture";
const semSessao = { name: "AuthSessionMissingError" };

for (const [cenario, rota, erro, preservar] of [
  ["preserva o verificador até a troca PKCE sem sessão", retornoSenha, semSessao, true],
  ["limpa o verificador de sessão revogada", retornoSenha, { code: "bad_jwt" }, false],
  ["limpa o verificador no login comum", "/login", semSessao, false],
  ["limpa o verificador no retorno sem código", "/auth/callback?next=/redefinir-senha", semSessao, false],
  ["limpa o verificador para outro destino", "/auth/callback?next=/&code=fixture", semSessao, false],
]) {
  test(`proxy de recuperação: ${cenario}`, async (t) => {
    const ambiente = process.env;
    const url = "http://127.0.0.1:58131";
    process.env = { ...ambiente, NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" };
    t.after(() => { process.env = ambiente; });

    const getUser = t.mock.fn(async () => ({ data: { user: null }, error: erro }));
    const { proxy } = loadApplicationModule("proxy.ts", {
      "@supabase/ssr": { createServerClient: () => ({ auth: { getUser } }) },
      "@/lib/supabase/session-recovery.mjs": {
        erroExigeLimpezaSessaoLocal, obterChaveSessaoSupabase, obterNomesCookiesSessaoSupabase,
      },
      "@/app/obra/[slug]/capitulo/[numero]/lib/obra-chapter-canonical-route-utils": {},
      "@/lib/supabase/public": {},
      "@/lib/rota-previa-abertura": { reconhecerRotaPrevia: () => false },
      "@/lib/downloads-piloto": { downloadsAtivos: false },
      "@/lib/server/capas/proteger-otimizador": {},
    });

    const pedido = new NextRequest(new URL(rota, "http://localhost"));
    const chave = obterChaveSessaoSupabase(url);
    const verificador = chave + "-code-verifier";
    pedido.cookies.set(verificador, "fixture");
    pedido.cookies.set(chave + ".0", "fragmento");
    pedido.cookies.set("preferencias", "pt");

    const resposta = await proxy(pedido);
    assert.equal(getUser.mock.callCount(), 1);
    assert.equal(pedido.cookies.get(verificador)?.value, preservar ? "fixture" : "");
    assert.equal(resposta.cookies.get(verificador)?.maxAge, preservar ? undefined : 0);
    assert.equal(pedido.cookies.get(chave + ".0")?.value, "");
    assert.equal(resposta.cookies.get(chave + ".0")?.maxAge, 0);
    assert.equal(pedido.cookies.get("preferencias")?.value, "pt");
    assert.equal(resposta.cookies.has("preferencias"), false);
  });
}

// Executar as regressões de redefinição no gate de sessão já existente da CI.
import "./redefinir-senha-recovery-validation.test.mjs";
import "./use-redefinir-senha-save-action.test.mjs";
import "./redefinir-senha-static-modules.test.mjs";
import "./redefinir-senha-sessao-segura.test.mjs";
import "./redefinir-senha-session-mutation.test.mjs";
import "./redefinir-senha-page-accessibility.test.mjs";
