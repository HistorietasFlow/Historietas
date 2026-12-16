import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { authorEmail, authorPassword, destructiveEnabled, loginAsAuthor } from "./helpers.mjs";

const obraId = randomUUID();
const slug = `qa-comentarios-capitulo-${obraId}`;
const caminho = `/obra/${slug}`;
const capitulos = Array.from({ length: 12 }, (_, indice) => ({
  id: randomUUID(),
  ordem: indice + 1,
  titulo: `Episódio fictício ${indice + 1}`,
}));
const spoiler = "Spoiler fictício: o farol muda de lugar";
const outroCapitulo = "Comentário de outro capítulo";
const revelar = "Mostrar comentários — podem conter spoilers";
let autor;
let obraCriada = false;

function verificar({ data, error }) {
  expect(error).toBeNull();
  return data;
}

test.beforeAll(async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  expect(destructiveEnabled).toBe(true);
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(new URL(url).hostname);
  autor = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const { user } = verificar(await autor.auth.signInWithPassword({ email: authorEmail, password: authorPassword }));
  verificar(await autor.from("obras").insert({
    id: obraId, user_id: user.id, slug, titulo: "Os doze faróis fictícios", autor: "Autor E2E", formato: "Conto", genero: "Fantasia",
    classificacao_indicativa: "Livre", sinopse: "Uma obra fictícia para testar os comentários de cada capítulo.", publicado: true,
  }));
  obraCriada = true;
  verificar(await autor.from("capitulos").insert(capitulos.map(capitulo => ({
    ...capitulo, obra_id: obraId, user_id: user.id, publicado: true, texto: "Texto fictício publicado para a validação.",
  }))));
  verificar(await autor.from("comentarios_capitulos").insert([
    [1, outroCapitulo], [1, "Outro leitor do primeiro capítulo"],
    [9, spoiler], [9, "Comentário do capítulo nove"], [9, "Apenas mais um comentário do capítulo nove"],
  ].map(([ordem, comentario]) => ({
    user_id: user.id, capitulo_id: capitulos[ordem - 1].id, comentario,
  }))));
});

test.afterAll(async () => {
  if (obraCriada) verificar(await autor.from("obras").delete().eq("id", obraId));
  await autor?.auth.signOut({ scope: "local" });
});

function requisicaoContagens(request) {
  return request.url().includes("/rpc/obter_metricas_conteudos") &&
    request.postDataJSON()?.p_capitulo_ids?.includes(capitulos[0].id);
}

for (const [dispositivo, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["celular", { width: 390, height: 844 }],
]) {
  test.describe(dispositivo, () => {
    test.use({ viewport, hasTouch: dispositivo === "celular", reducedMotion: "reduce" });

    test("contagens em lote, painel com spoilers, retorno à lista e link de leitura", async ({ page }) => {
      const contagens = [];
      const consultasComentarios = [];
      page.on("request", request => {
        if (requisicaoContagens(request)) contagens.push(request.postDataJSON().p_capitulo_ids);
        if (request.method() === "GET" && request.url().includes("/rest/v1/comentarios_capitulos?")) {
          consultasComentarios.push(request.url());
        }
      });
      await page.goto(caminho);
      const primeira = page.getByRole("button", { name: "Comentários do capítulo 1, 2 comentários", exact: true });
      const vazia = page.getByRole("button", { name: "Comentários do capítulo 2, 0 comentários", exact: true });
      const protegida = page.getByRole("button", { name: "Comentários do capítulo 9, 3 comentários", exact: true });
      await expect(primeira).toBeVisible();
      await expect(vazia).toBeVisible();
      await expect(protegida).toBeVisible();
      expect(contagens).toEqual([capitulos.map(capitulo => capitulo.id)]);

      await protegida.scrollIntoViewIfNeeded();
      const rolagem = await page.evaluate(() => window.scrollY);
      expect(rolagem).toBeGreaterThan(0);
      if (dispositivo === "celular") await protegida.tap();
      else await protegida.press("Enter");
      const painel = page.getByRole("dialog", { name: "Comentários do capítulo 9", exact: true });
      await expect(painel.getByRole("button", { name: revelar })).toBeVisible();
      await expect(page).toHaveURL(url => url.pathname === caminho);
      expect(consultasComentarios).toEqual([]);
      const acessibilidade = await new AxeBuilder({ page })
        .include('[data-historietas-ler-capitulo-comments-root="true"]')
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(acessibilidade.violations.filter(item => ["critical", "serious"].includes(item.impact))).toEqual([]);
      await expect(page.getByText(spoiler, { exact: true })).toHaveCount(0);
      await painel.getByRole("button", { name: revelar }).click();
      await expect(painel.getByText(spoiler, { exact: true })).toBeVisible();
      await expect(painel.getByText(outroCapitulo, { exact: true })).toHaveCount(0);
      if (dispositivo === "celular") await painel.getByRole("button", { name: "Fechar comentários", exact: true }).tap();
      else await page.keyboard.press("Escape");
      await expect(painel).toHaveCount(0);
      await expect(protegida).toBeFocused();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(rolagem);

      await protegida.click();
      await expect(painel.getByRole("button", { name: revelar })).toBeVisible();
      await expect(painel.getByText(spoiler, { exact: true })).toHaveCount(0);
      await painel.getByRole("button", { name: "Fechar comentários", exact: true }).click();

      await vazia.click();
      const painelVazio = page.getByRole("dialog", { name: "Comentários do capítulo 2", exact: true });
      await painelVazio.getByRole("button", { name: revelar }).click();
      await expect(painelVazio.getByText("Sem comentários ainda", { exact: true })).toBeVisible();
      await painelVazio.getByRole("button", { name: "Fechar comentários", exact: true }).click();
      await expect(vazia).toBeFocused();
      await page.getByRole("link", { name: "Abrir Episódio fictício 2", exact: true }).click();
      await expect(page).toHaveURL(url => url.pathname === `${caminho}/capitulo/2`);
    });
  });
}

test("contagem indisponível não é apresentada como zero", async ({ page }) => {
  await page.route("**/rpc/obter_metricas_conteudos", route => requisicaoContagens(route.request()) ?
    route.fulfill({ status: 503, json: { message: "Falha temporária da consulta" } }) : route.continue());
  const falha = page.waitForResponse(response => requisicaoContagens(response.request()) && response.status() === 503);
  await page.goto(caminho);
  await falha;
  await expect(page.getByRole("button", { name: "Comentários do capítulo 2", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Comentários do capítulo 2, 0 comentários", exact: true })).toHaveCount(0);
});

test("comentário enviado pelo autor atualiza a contagem sem abrir o leitor", async ({ page }) => {
  await loginAsAuthor(page, { diagnosticoLogin: "comentários na obra" });
  await page.goto(caminho);
  await page.getByRole("button", { name: "Comentários do capítulo 12, 0 comentários", exact: true }).click();
  const painel = page.getByRole("dialog", { name: "Comentários do capítulo 12", exact: true });
  await expect(painel.getByRole("button", { name: revelar })).toHaveCount(0);
  const texto = "Comentário do autor enviado pelo painel da obra.";
  await painel.getByRole("textbox", { name: "Adicionar comentário", exact: true }).fill(texto);
  await painel.getByRole("button", { name: "Enviar comentário", exact: true }).click();
  await expect(painel.getByText(texto, { exact: true })).toBeVisible();
  await painel.getByRole("button", { name: "Fechar comentários", exact: true }).click();
  await expect(page.getByRole("button", { name: "Comentários do capítulo 12, 1 comentário", exact: true })).toBeVisible();
  await expect(page).toHaveURL(url => url.pathname === caminho);
});
