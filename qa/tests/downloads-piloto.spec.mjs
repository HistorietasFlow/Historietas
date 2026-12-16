import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { devices, expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginWithCredentials } from "./helpers.mjs";

const {
  E2E_DOWNLOADS_A_EMAIL: emailA, E2E_DOWNLOADS_A_SENHA: senhaA,
  E2E_DOWNLOADS_B_EMAIL: emailB, E2E_DOWNLOADS_B_SENHA: senhaB,
  E2E_DOWNLOADS_OBRA: obraId,
  E2E_DOWNLOADS_SEM_PERMISSAO: obraSemPermissaoId,
  E2E_DOWNLOADS_PRIVADA: obraPrivadaId,
  E2E_DOWNLOADS_HQ: obraHqId,
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: chavePublica,
} = process.env;
const ativo = process.env.NEXT_PUBLIC_HISTORIETAS_DOWNLOADS_LOCAL === "1" && Boolean(obraId);
const obra = "/obra/farol-piloto";
const api = "/api/downloads-piloto";
const apiPermissao = id => `${api}/permissao?obraId=${id}`;
const tamanho = /\d(?:,\d)? KB · Disponível offline/;
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["Pixel 7"];

function exigirLocal(url) {
  expect(["localhost", "127.0.0.1", "[::1]"]).toContain(new URL(url).hostname);
}

async function entrar(page, conta = "A") {
  await loginWithCredentials(page, conta === "A" ? emailA : emailB, conta === "A" ? senhaA : senhaB, conta);
  await page.evaluate(() => navigator.serviceWorker.ready);
}

async function baixar(page) {
  await page.goto(obra);
  await page.getByRole("link", { name: "Baixar para ler offline" }).click();
  await expect(page.getByText("Download concluído.", { exact: true })).toBeVisible();
  await expect(page.getByText(tamanho)).toBeVisible();
}

async function sair(page) {
  await page.goto("/configuracoes");
  await page.getByRole("button", { name: /^Sair da conta/ }).click();
  await expect(page).toHaveURL(/\/login/);
}

async function lerDoisCapitulos(page) {
  await page.getByRole("button", { name: "Ler offline" }).click();
  await expect(page.getByRole("heading", { name: "Capítulo 1 — Farol" })).toBeFocused();
  await expect(page.getByText(/O farol ilumina a baía/)).toBeVisible();
  const proximo = page.getByRole("button", { name: "Próximo capítulo" });
  await proximo.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await proximo.press("Enter");
  await expect(page.getByRole("heading", { name: "Capítulo 2 — Travessia" })).toBeFocused();
  await expect(page.getByText("A travessia começou antes do amanhecer.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Próximo capítulo" })).toBeDisabled();
}

test.beforeEach(({ baseURL, browserName }) => {
  test.skip(!ativo || browserName !== "chromium", "Requer o piloto descartável com Chromium e duas contas fictícias.");
  exigirLocal(baseURL);
  exigirLocal(supabaseUrl);
});

for (const [dispositivo, emulacao] of [
  ["desktop", {}],
  ["celular emulado", { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }],
]) {
  test.describe(dispositivo, () => {
    test.use(emulacao);

    test("abre os Downloads da própria Biblioteca sem rede e remove a cópia lida", async ({ page, context }) => {
      await entrar(page, "B");
      await baixar(page);
      await page.goto("/perfil-autor");
      await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
      const downloads = page.getByRole("group", { name: "Biblioteca", exact: true })
        .getByRole("link", { name: "Downloads", exact: true });
      await expect(downloads).toHaveAttribute("href", "/downloads");
      await expect(downloads).toBeInViewport();
      await context.setOffline(true);
      if (emulacao.hasTouch) await downloads.tap();
      else await downloads.press("Enter");
      await expect(page).toHaveURL(/\/downloads$/);
      expect(await page.evaluate(() => navigator.onLine)).toBe(false);
      await lerDoisCapitulos(page);
      await page.getByRole("button", { name: "Voltar aos downloads" }).click();
      await page.getByRole("button", { name: "Apagar" }).click();
      await expect(page.getByText("Nenhuma obra baixada.")).toBeVisible();
      await page.reload();
      await expect(page.getByText("O farol do piloto", { exact: true })).toHaveCount(0);
      await expect(page.getByText("Nenhuma obra baixada.")).toBeVisible();
    });

    test("reabre pelo endereço inicial do PWA sem rede, lê dois capítulos e apaga a cópia", async ({ page, context }) => {
      await entrar(page);
      await page.goto("/");
      await page.getByRole("link", { name: "Downloads", exact: true }).click();
      await expect(page.getByText("Nenhuma obra baixada.")).toBeVisible();
      await baixar(page);
      const manifest = await context.request.get("/manifest.webmanifest");
      expect(manifest.ok()).toBe(true);
      const { start_url: inicio } = await manifest.json();
      expect(inicio).toBe("/");
      const cache = await page.evaluate(async () => {
        const nome = (await caches.keys()).find(chave => chave.endsWith("-downloads"));
        return (await (await caches.open(nome)).keys()).map(pedido => new URL(pedido.url).pathname);
      });
      expect(cache).toEqual(expect.arrayContaining(["/downloads-offline/index.html", "/downloads-offline/tela.mjs"]));
      expect(cache.every(item => item.startsWith("/downloads-offline/") || item.endsWith(".png"))).toBe(true);
      await context.setOffline(true);
      await page.close();
      expect(context.pages()).toHaveLength(0);
      const reaberta = await context.newPage();
      await reaberta.goto(inicio);
      await expect(reaberta.getByRole("heading", { name: "Downloads" })).toBeVisible();
      await lerDoisCapitulos(reaberta);
      await reaberta.getByRole("button", { name: "Voltar aos downloads" }).click();
      await reaberta.getByRole("button", { name: "Apagar" }).click();
      await expect(reaberta.getByText("Nenhuma obra baixada.")).toBeVisible();
      await reaberta.reload();
      await expect(reaberta.getByText("Nenhuma obra baixada.")).toBeVisible();
    });
  });
}

test("a Biblioteca de outra pessoa não exibe o atalho de Downloads", async ({ page }) => {
  const autor = createClient(supabaseUrl, chavePublica, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await autor.auth.signInWithPassword({ email: emailA, password: senhaA });
  expect(error).toBeNull();
  const userId = data.user.id;
  const preferencias = autor.from("preferencias_privacidade");
  const original = await preferencias.select("visibilidade_biblioteca").eq("user_id", userId).maybeSingle();
  expect(original.error).toBeNull();
  const definirVisibilidade = visibilidade_biblioteca => autor.from("preferencias_privacidade")
    .upsert({ user_id: userId, visibilidade_biblioteca }, { onConflict: "user_id" });
  expect((await definirVisibilidade("publico")).error).toBeNull();
  try {
    await entrar(page, "B");
    await page.goto(`/perfil-autor?userId=${userId}`);
    await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
    const biblioteca = page.getByRole("group", { name: "Biblioteca", exact: true });
    await expect(biblioteca.getByRole("button", { name: "Tudo", exact: true })).toBeVisible();
    await expect(biblioteca.getByRole("link", { name: "Downloads", exact: true })).toHaveCount(0);
  } finally {
    expect((await definirVisibilidade(original.data?.visibilidade_biblioteca ?? "somente_eu")).error).toBeNull();
    await autor.auth.signOut({ scope: "local" });
  }
});

test("API exige sessão, permissão do autor, obra pública de texto e capítulos publicados", async ({ page, context }) => {
  expect((await context.request.get(`${api}?slug=farol-piloto`)).status()).toBe(401);
  await entrar(page, "B");
  const resposta = await context.request.get(`${api}?slug=farol-piloto`);
  expect(resposta.status()).toBe(200);
  expect(resposta.headers()["cache-control"]).toContain("no-store");
  const dados = await resposta.json();
  expect(dados.obra.capitulos.map(c => c.ordem)).toEqual([1, 2]);
  expect(JSON.stringify(dados)).not.toContain("MARCADOR PRIVADO DO CAPÍTULO");
  const status = await context.request.get(`${api}?slug=farol-piloto&modo=estado`);
  expect(await status.json()).toMatchObject({ estado: "autorizado", id: obraId, versao: dados.obra.versao });
  for (const slug of ["sem-permissao-piloto", "privada-piloto", "hq-piloto"]) {
    const proibida = await context.request.get(`${api}?slug=${slug}`);
    expect(proibida.status(), slug).toBe(403);
    expect(await proibida.json()).not.toHaveProperty("obra");
  }
});

test("só o autor libera e revoga o download em Editar obra", async ({ page, context, baseURL }) => {
  const rota = apiPermissao(obraSemPermissaoId);
  const atualizar = (url, permitido) => context.request.put(url, {
    headers: { Origin: new URL(baseURL).origin },
    data: { permitido },
  });
  expect((await context.request.get(rota)).status()).toBe(401);
  await entrar(page, "B");
  expect((await context.request.get(rota)).status()).toBe(404);
  expect((await atualizar(rota, true)).status()).toBe(404);
  expect((await context.request.get(`${api}?slug=sem-permissao-piloto`)).status()).toBe(403);
  await sair(page);
  await entrar(page);
  expect((await atualizar(apiPermissao(obraPrivadaId), true)).status()).toBe(409);
  expect((await atualizar(apiPermissao(obraHqId), true)).status()).toBe(409);
  expect((await context.request.put(rota, {
    headers: { Origin: "https://origem-externa.invalid" },
    data: { permitido: true },
  })).status()).toBe(403);

  try {
    await page.goto(`/editar-obra?obraId=${obraSemPermissaoId}`);
    const controle = page.getByRole("checkbox", { name: "Permitir download para leitura offline" });
    await expect(controle).toBeEnabled();
    await expect(controle).not.toBeChecked();
    await controle.press("Space");
    await expect(page.getByText("Download permitido.", { exact: true })).toBeVisible();
    await expect(controle).toBeChecked();
    expect((await context.request.get(`${api}?slug=sem-permissao-piloto`)).status()).toBe(200);
    await page.reload();
    await expect(controle).toBeChecked();
    await controle.press("Space");
    await expect(page.getByText("Permissão de download retirada.", { exact: true })).toBeVisible();
    await expect(controle).not.toBeChecked();
    expect((await context.request.get(`${api}?slug=sem-permissao-piloto`)).status()).toBe(403);
    await page.reload();
    await expect(controle).toBeEnabled();
    await expect(controle).not.toBeChecked();
  } finally {
    expect((await atualizar(rota, false)).status()).toBe(200);
  }
});

test("trocar de conta mantém a cópia separada e sair impede a reabertura offline", async ({ page, context }) => {
  await entrar(page);
  await baixar(page);
  await sair(page);
  await context.setOffline(true);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Downloads" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ler offline" })).toHaveCount(0);
  await context.setOffline(false);
  await entrar(page, "B");
  await page.goto("/downloads");
  await expect(page.getByText("Nenhuma obra baixada.")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Nenhuma obra baixada.")).toBeVisible();
  await expect(page.getByText("O farol do piloto")).toHaveCount(0);
  await context.setOffline(false);
  await sair(page);
  await entrar(page);
  await page.goto("/downloads");
  await expect(page.getByText("O farol do piloto")).toBeVisible();
});

test("uma resposta interrompida e uma falha de cota não criam cópia parcial", async ({ page }) => {
  await entrar(page);
  await page.route(/\/api\/downloads-piloto\?slug=farol-piloto$/, rota => rota.abort("connectionreset"));
  await page.goto("/downloads?baixar=farol-piloto");
  await expect(page.getByText(/O download foi interrompido/)).toBeVisible();
  await expect(page.getByText("Nenhuma obra baixada.")).toBeVisible();
  await page.unroute(/\/api\/downloads-piloto\?slug=farol-piloto$/);
  await page.addInitScript(() => {
    if (location.pathname !== "/downloads" || !location.search.includes("cota=teste")) return;
    const gravar = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "obras") throw new DOMException("Cota excedida.", "QuotaExceededError");
      return gravar.apply(this, args);
    };
  });
  await page.goto("/downloads?baixar=farol-piloto&cota=teste");
  await expect(page.getByText(/Espaço insuficiente/)).toBeVisible();
  await expect(page.getByText("Nenhuma obra baixada.")).toBeVisible();
  await baixar(page);
});

test("uma obra maior que 4 MB exibe o limite e não entra nos Downloads", async ({ page }) => {
  await entrar(page);
  const sessao = await page.request.get(api);
  expect(sessao.ok()).toBe(true);
  const { conta } = await sessao.json();
  await page.route(/\/api\/downloads-piloto\?slug=farol-piloto$/, rota => rota.fulfill({
    status: 413,
    json: { estado: "limite_excedido", conta, limiteBytes: 4_000_000 },
  }));

  await page.goto("/downloads?baixar=farol-piloto");
  await expect(page.getByRole("status")).toHaveText("Esta obra ultrapassa o limite de 4 MB para baixar e ler offline.");
  await expect(page.getByText("Nenhuma obra baixada.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nenhuma obra baixada.")).toBeVisible();
});

async function reconectar(context, page) {
  await context.setOffline(false);
  await page.waitForFunction(() => navigator.onLine);
  // O headless pode suprimir o evento quando a navegação começou sem rede.
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
}

async function definirPermissaoFarol(permitido) {
  const autor = createClient(supabaseUrl, chavePublica, { auth: { persistSession: false, autoRefreshToken: false } });
  const login = await autor.auth.signInWithPassword({ email: emailA, password: senhaA });
  expect(login.error).toBeNull();
  const { data, error } = await autor.from("obras").update({ download_offline_permitido: permitido })
    .eq("id", obraId).select("download_offline_permitido").single();
  expect(error).toBeNull();
  expect(data.download_offline_permitido).toBe(permitido);
}

test("reconexão conserva falha temporária e retira uma permissão confirmada", async ({ page, context }) => {
  await entrar(page, "B");
  await baixar(page);
  const checagem = /\/api\/downloads-piloto\?slug=farol-piloto&modo=estado$/;
  try {
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("button", { name: "Ler offline" })).toBeVisible();
    await page.route(checagem, rota => rota.fulfill({ status: 503, json: { estado: "falha_temporaria" } }));
    await Promise.all([
      page.waitForResponse(resp => resp.url().includes("modo=estado") && resp.status() === 503),
      reconectar(context, page),
    ]);
    await expect(page.getByRole("button", { name: "Ler offline" })).toBeVisible();
    await context.setOffline(true);
    await page.getByRole("button", { name: "Ler offline" }).click();
    await expect(page.getByText(/O farol ilumina a baía/)).toBeVisible();
    await page.unroute(checagem);
    await definirPermissaoFarol(false);
    await reconectar(context, page);
    await expect(page.getByText("Download indisponível.", { exact: true })).toBeVisible();
    await expect(page.getByText(/O farol ilumina a baía/)).toHaveCount(0);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText("Download indisponível.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ler offline" })).toHaveCount(0);
  } finally {
    await definirPermissaoFarol(true);
  }
});

test("uma revisão nova remove o texto antigo até o leitor atualizar o download", async ({ page, context }) => {
  await entrar(page);
  await baixar(page);
  await context.setOffline(true);
  const cliente = createClient(supabaseUrl, chavePublica, { auth: { persistSession: false, autoRefreshToken: false } });
  const entrada = await cliente.auth.signInWithPassword({ email: emailA, password: senhaA });
  expect(entrada.error).toBeNull();
  const texto = "A travessia reescrita chegou a um novo porto.";
  const { error } = await cliente.from("capitulos").update({ texto }).eq("obra_id", obraId).eq("ordem", 2);
  expect(error).toBeNull();
  await reconectar(context, page);
  await expect(page.getByText("Há uma versão mais recente da obra.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ler offline" })).toHaveCount(0);
  await page.getByRole("button", { name: "Atualizar download" }).click();
  await expect(page.getByText("Download concluído.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ler offline" }).click();
  await page.getByRole("button", { name: "Próximo capítulo" }).click();
  await expect(page.getByText(texto)).toBeVisible();
});

test("reabre um novo processo do Chromium com o perfil no disco e sem rede", async ({ browser, baseURL }, info) => {
  const pasta = await mkdtemp(join(tmpdir(), "historietas-downloads-"));
  const iniciar = offline => browser.browserType().launchPersistentContext(pasta, {
    ...info.project.use.launchOptions, baseURL, locale: "pt-BR", offline,
    viewport: { width: 1366, height: 768 },
  });
  let contexto;
  try {
    contexto = await iniciar(false);
    const [pagina] = contexto.pages();
    await entrar(pagina);
    await baixar(pagina);
    await contexto.close();
    contexto = await iniciar(true);
    const [reaberta] = contexto.pages();
    await reaberta.goto("/");
    await expect(reaberta.getByRole("heading", { name: "Downloads" })).toBeVisible();
    await reaberta.getByRole("button", { name: "Ler offline" }).click();
    await expect(reaberta.getByRole("heading", { name: "Capítulo 1 — Farol" })).toBeVisible();
  } finally {
    await contexto?.close();
    await rm(pasta, { force: true, recursive: true });
  }
});

test("a conexão retomada na Home também invalida a cópia revogada", async ({ page, context }) => {
  await entrar(page);
  await baixar(page);
  await Promise.all([
    page.waitForResponse(resp => resp.url().endsWith("modo=estado") && resp.status() === 200),
    page.goto("/"),
  ]);
  try {
    await context.setOffline(true);
    await definirPermissaoFarol(false);
    await Promise.all([
      page.waitForResponse(resp => resp.url().endsWith("modo=estado") && resp.status() === 403),
      reconectar(context, page),
    ]);
    await expect.poll(() => page.evaluate(async () => {
      const { lerSessao, listarObras } = await import("/downloads-offline/armazenamento.mjs");
      const conta = await lerSessao();
      const [copia] = await listarObras(conta.usuarioId);
      return { estado: copia.estado, capitulos: copia.capitulos.length };
    })).toEqual({ estado: "indisponivel", capitulos: 0 });
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText("Download indisponível.", { exact: true })).toBeVisible();
  } finally {
    await definirPermissaoFarol(true);
  }
});
