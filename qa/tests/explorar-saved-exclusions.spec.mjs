import { randomBytes, randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginWithCredentials } from "./helpers.mjs";

const contaA = "10000000-0000-4000-8000-000000000001";
const contaB = "10000000-0000-4000-8000-000000000002";
const filtros = {
  busca: "História", categoria: "Fantasia", ordenacao: "mais-recentes",
  formato: "HQ", tag: "aventura", notaMinima: "4", statusEditorial: "concluida",
  palavrasMinimas: "20000", palavrasMaximas: "80000",
};
const url = `/explorar?${new URLSearchParams(filtros)}`;
const painel = page => page.getByRole("dialog", { name: "EXPLORAR", exact: true });
const salvas = page => painel(page).getByRole("region", { name: "Exclusões salvas", exact: true });
const aplicar = page => salvas(page).getByRole("button", { name: "Reaplicar exclusões", exact: true });

async function abrirPainel(page) {
  await page.getByRole("button", { name: "Abrir funções do Explorar", exact: true }).click();
  await expect(painel(page)).toBeVisible();
}

async function prepararContas(page, baseURL) {
  expect(baseURL).toMatch(/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
  const apiURL = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
  expect(["127.0.0.1", "localhost"]).toContain(apiURL.hostname);
  const chave = `sb-${apiURL.hostname.split(".")[0]}-auth-token`;
  let sessao = null;

  // Sessão e consulta fictícias para exercitar a aplicação local, inclusive
  // eventos de troca de conta com o painel montado.
  await page.route("**/auth/v1/**", route => route.fulfill(sessao ? {
    json: sessao.user,
  } : {
    status: 401, json: { code: "session_not_found", message: "Sem sessão na fixture" },
  }));
  await page.route("**/rest/v1/**", route => route.fulfill({ json: [] }));

  return async id => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const base64url = value => Buffer.from(JSON.stringify(value)).toString("base64url");
    sessao = id ? {
      user: { id, aud: "authenticated", role: "authenticated", email: `${id}@example.invalid`, app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" },
      access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: id, exp })}.local-inert-signature`,
      refresh_token: "local-inert-refresh",
      expires_at: exp,
      expires_in: 3600,
      token_type: "bearer",
    } : null;

    await page.context().clearCookies({ name: chave });
    if (sessao) await page.context().addCookies([{
      name: chave, value: `base64-${base64url(sessao)}`, url: baseURL,
    }]);
    await page.evaluate(({ chave, sessao }) => {
      const canal = new BroadcastChannel(chave);
      canal.postMessage({ event: sessao ? "SIGNED_IN" : "SIGNED_OUT", session: sessao });
      canal.close();
    }, { chave, sessao });
  };
}

async function conferirUrl(page, esperados) {
  await expect.poll(() => Object.fromEntries(new URL(page.url()).searchParams)).toEqual(esperados);
}

const testeComContas = test.extend({
  contas: async ({ baseURL }, executar) => {
    expect(baseURL).toMatch(/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
    const api = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    expect(api.protocol).toBe("http:");
    expect(["127.0.0.1", "localhost"]).toContain(api.hostname);
    const chaveAdmin = process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(Boolean(chaveAdmin)).toBe(true);
    const admin = createClient(api.href, chaveAdmin, { auth: { persistSession: false, autoRefreshToken: false } });
    const contas = [];
    try {
      for (const nome of ["Conta A", "Conta B"]) {
        const id = randomUUID();
        const email = "qa-exclusoes-" + id + "@historietas.test";
        const senha = randomBytes(24).toString("base64url");
        const { error } = await admin.auth.admin.createUser({ id, email, password: senha, email_confirm: true });
        expect(error).toBeNull();
        contas.push({ id, email, senha, nome });
      }
      await executar(contas);
    } finally {
      const resultados = await Promise.all(contas.map(({ id }) => admin.auth.admin.deleteUser(id)));
      for (const { error } of resultados) expect(error).toBeNull();
    }
  },
});

for (const [dispositivo, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["mobile", { width: 390, height: 844 }],
]) {
  test.describe(dispositivo, () => {
    test.use({ viewport, hasTouch: dispositivo === "mobile" });

    test("exclusões salvas persistem, reaplicam juntas e ficam isoladas por conta", async ({ page, baseURL }) => {
      const trocarConta = await prepararContas(page, baseURL);
      const textoVazio = "Nenhuma exclusão salva neste navegador.";
      const genero = painel(page).getByRole("combobox", { name: "Excluir gênero", exact: true });
      const tag = painel(page).getByRole("textbox", { name: "Excluir tag", exact: true });
      const salvar = salvas(page).getByRole("button", { name: "Salvar exclusões", exact: true });
      const apagar = salvas(page).getByRole("button", { name: "Apagar exclusões salvas", exact: true });

      await page.goto(url);
      await abrirPainel(page);
      await expect(salvas(page)).toHaveCount(0);
      await trocarConta(contaA);
      await expect(salvas(page)).toContainText(textoVazio);
      await expect(salvar).toBeDisabled();

      await genero.selectOption("terror");
      await tag.fill("gore");
      await salvar.click();
      await expect(salvas(page)).toContainText("Excluir gênero: Terror");
      await expect(salvas(page)).toContainText("Excluir tag: gore");

      await trocarConta(null);
      await expect(salvas(page)).toHaveCount(0);
      await page.goto(url);
      await abrirPainel(page);
      await trocarConta(contaA);
      await expect(aplicar(page)).toBeVisible();
      await expect(genero).toHaveValue("");
      await expect(tag).toHaveValue("");
      await conferirUrl(page, filtros);

      const resposta = page.waitForResponse(r => {
        const req = r.request();
        if (!new URL(r.url()).pathname.endsWith("/rpc/listar_obras_catalogo")) return false;
        const args = req.postDataJSON();
        return args?.p_genero_excluido === "terror" && args?.p_tag_excluida === "gore";
      });
      if (dispositivo === "desktop") await aplicar(page).press("Enter");
      else await aplicar(page).tap();
      const catalogo = await resposta;
      expect(catalogo.ok()).toBe(true);
      expect(catalogo.request().postDataJSON()).toMatchObject({
        p_busca: "História", p_genero: "Fantasia", p_formato: "HQ", p_tag: "aventura",
        p_nota_minima: 4, p_status_editorial: "concluida", p_palavras_minimas: 20000, p_palavras_maximas: 80000,
      });
      const filtrosComExclusoes = { ...filtros, generoExcluido: "terror", tagExcluida: "gore" };
      await conferirUrl(page, filtrosComExclusoes);
      await expect(genero).toHaveValue("terror");
      await expect(tag).toHaveValue("gore");
      await page.goBack();
      await conferirUrl(page, filtros);
      await expect(genero).toHaveValue("");
      await expect(tag).toHaveValue("");
      await page.goForward();
      await conferirUrl(page, filtrosComExclusoes);

      const axe = await new AxeBuilder({ page }).include('section[aria-labelledby="explorar-exclusoes-salvas-titulo"]').analyze();
      expect(axe.violations.filter(v => ["critical", "serious"].includes(v.impact))).toEqual([]);

      await trocarConta(contaB);
      await expect(salvas(page)).toContainText(textoVazio);
      await expect(aplicar(page)).toHaveCount(0);
      await expect(apagar).toHaveCount(0);
      // A URL da busca é compartilhável. As preferências de B começam vazias.
      await conferirUrl(page, filtrosComExclusoes);
      await genero.selectOption("romance");
      await tag.fill("");
      await salvar.click();
      await expect(salvas(page)).toContainText("Excluir gênero: Romance");
      await expect(salvas(page)).not.toContainText("gore");

      await trocarConta(contaA);
      await expect(salvas(page)).toContainText("Excluir tag: gore");
      await aplicar(page).click();
      await conferirUrl(page, filtrosComExclusoes);
      await apagar.click();
      await expect(salvas(page)).toContainText(textoVazio);
      await expect(salvas(page)).toBeFocused();
      await expect(aplicar(page)).toHaveCount(0);
      await expect(genero).toHaveValue("terror");
      await expect(tag).toHaveValue("gore");
      await conferirUrl(page, filtrosComExclusoes);

      await trocarConta(contaB);
      await expect(salvas(page)).toContainText("Excluir gênero: Romance");
      await aplicar(page).click();
      await conferirUrl(page, { ...filtros, generoExcluido: "romance" });
      await expect(tag).toHaveValue("");
      await trocarConta(contaA);
      await expect(salvas(page)).toContainText(textoVazio);
    });

    testeComContas("aplica na próxima abertura por conta, preserva links e respeita as remoções", async ({ page, contas }) => {
      const [primeiraConta, segundaConta] = contas;
      const chave = "historietas-explorar-exclusoes-salvas:" + primeiraConta.id;
      const opcao = salvas(page).getByRole("checkbox", { name: "Aplicar ao abrir o Explorar", exact: true });
      const grupo = page.getByRole("group", { name: "Filtros selecionados", exact: true });
      const removerGenero = grupo.getByRole("button", { name: "Remover filtro: Excluir gênero: Terror", exact: true });
      const removerTag = grupo.getByRole("button", { name: "Remover filtro: Excluir tag: gore", exact: true });
      const exclusoesA = { generoExcluido: "terror", tagExcluida: "gore" };

      async function visitar(destino) {
        // Encerra a visita anterior antes de observar a primeira consulta da próxima.
        await page.goto("/termos-de-uso", { waitUntil: "domcontentloaded" });
        const consulta = page.waitForResponse(r => r.request().method() === "POST" &&
          new URL(r.url()).pathname.endsWith("/rpc/listar_obras_catalogo"));
        await page.goto(destino);
        const resposta = await consulta;
        expect(resposta.ok()).toBe(true);
        return resposta.request().postDataJSON();
      }

      await loginWithCredentials(page, primeiraConta.email, primeiraConta.senha, primeiraConta.nome);
      await page.goto("/explorar");
      await abrirPainel(page);
      await expect(salvas(page)).toBeVisible();
      await painel(page).getByRole("combobox", { name: "Excluir gênero", exact: true }).selectOption("terror");
      await painel(page).getByRole("textbox", { name: "Excluir tag", exact: true }).fill("gore");
      await salvas(page).getByRole("button", { name: "Salvar exclusões", exact: true }).click();
      await expect(salvas(page)).toContainText("Excluir tag: gore");
      // Formato salvo antes da opção de aplicação automática.
      await page.evaluate((chave) => {
        localStorage.setItem(chave, JSON.stringify({ genero: "terror", tag: "gore" }));
      }, chave);
      const semAplicacao = await visitar("/explorar");
      expect(semAplicacao.p_genero_excluido || "").toBe("");
      expect(semAplicacao.p_tag_excluida || "").toBe("");
      await conferirUrl(page, {});
      await abrirPainel(page);
      await expect(opcao).toBeEnabled();
      await expect(opcao).not.toBeChecked();
      if (dispositivo === "desktop") await opcao.press("Space");
      else await opcao.tap();
      await expect(opcao).toBeChecked();
      await conferirUrl(page, {});

      const automatica = await visitar("/explorar");
      expect(automatica).toMatchObject({ p_genero_excluido: "terror", p_tag_excluida: "gore" });
      await conferirUrl(page, exclusoesA);
      await expect(removerGenero).toBeVisible();
      await expect(removerTag).toBeVisible();

      await removerGenero.click();
      await conferirUrl(page, { tagExcluida: "gore" });
      await expect(removerGenero).toHaveCount(0);
      await removerTag.click();
      await conferirUrl(page, {});
      await abrirPainel(page);
      await expect(opcao).toBeChecked();
      await expect(painel(page).getByRole("combobox", { name: "Excluir gênero", exact: true })).toHaveValue("");
      await expect(painel(page).getByRole("textbox", { name: "Excluir tag", exact: true })).toHaveValue("");
      await conferirUrl(page, {});

      await visitar("/explorar");
      await conferirUrl(page, exclusoesA);
      const comFiltro = await visitar(url + "&tagExcluida=spoiler");
      expect(comFiltro.p_genero_excluido || "").toBe("");
      expect(comFiltro.p_tag_excluida).toBe("spoiler");
      await conferirUrl(page, { ...filtros, tagExcluida: "spoiler" });
      await expect(removerGenero).toHaveCount(0);
      await expect(removerTag).toHaveCount(0);

      await page.goto("/configuracoes");
      await page.getByRole("button", { name: /Sair da conta/ }).click();
      await expect(page).toHaveURL(/\/login/);
      await loginWithCredentials(page, segundaConta.email, segundaConta.senha, segundaConta.nome);
      await visitar("/explorar");
      await abrirPainel(page);
      await expect(opcao).toBeDisabled();
      await expect(opcao).not.toBeChecked();
      await painel(page).getByRole("combobox", { name: "Excluir gênero", exact: true }).selectOption("romance");
      await painel(page).getByRole("textbox", { name: "Excluir tag", exact: true }).fill("violencia");
      await salvas(page).getByRole("button", { name: "Salvar exclusões", exact: true }).click();
      await expect(opcao).not.toBeChecked();
      await opcao.check();
      const contaBNaAbertura = await visitar("/explorar");
      expect(contaBNaAbertura).toMatchObject({ p_genero_excluido: "romance", p_tag_excluida: "violencia" });
      await conferirUrl(page, { generoExcluido: "romance", tagExcluida: "violencia" });
      await abrirPainel(page);
      await opcao.uncheck();
      await conferirUrl(page, { generoExcluido: "romance", tagExcluida: "violencia" });
      await visitar("/explorar");
      await conferirUrl(page, {});
      await page.goto("/configuracoes");
      await page.getByRole("button", { name: /Sair da conta/ }).click();
      await expect(page).toHaveURL(/\/login/);
      await loginWithCredentials(page, primeiraConta.email, primeiraConta.senha, primeiraConta.nome);
      await visitar("/explorar");
      await conferirUrl(page, exclusoesA);
    });
  });
}
