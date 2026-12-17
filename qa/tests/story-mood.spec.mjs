import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { authorEmail, authorPassword, destructiveEnabled, hasAuthorCredentials, loginAsAuthor } from "./helpers.mjs";

const check = ({ data, error }) => {
  expect(error).toBeNull();
  return data;
};

let author;
const fixtureIds = [];
const tag = `qaclima${randomUUID().slice(0, 8)}`;
const works = [
  { titulo: "QA Clima Fantasia leve", genero: "Fantasia", clima_historia: "leve" },
  { titulo: "QA Clima Fantasia tensa", genero: "Fantasia", clima_historia: "tenso" },
  { titulo: "QA Clima Fantasia sem clima", genero: "Fantasia", clima_historia: null },
  { titulo: "QA Clima Romance leve", genero: "Romance", clima_historia: "leve" },
];

test.beforeAll(async () => {
  expect(hasAuthorCredentials && destructiveEnabled).toBe(true);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(new URL(url).hostname);
  author = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const { user } = check(await author.auth.signInWithPassword({ email: authorEmail, password: authorPassword }));
  const rows = works.map(work => {
    const id = randomUUID();
    fixtureIds.push(id);
    return { ...work, id, user_id: user.id, autor: "Autor E2E", formato: "Conto", classificacao_indicativa: "Livre",
      sinopse: "Sinopse para filtrar o clima da história no catálogo local.", publicado: true, slug: `qa-clima-${id}`, tags: [tag] };
  });
  check(await author.from("obras").insert(rows));
  check(await author.from("capitulos").insert(rows.map(row => ({
    id: randomUUID(), obra_id: row.id, user_id: user.id, ordem: 1,
    titulo: "Abertura", texto: "Capítulo publicado da história fictícia.", publicado: true,
  }))));
});

test.afterAll(async () => {
  if (fixtureIds.length) check(await author.from("obras").delete().in("id", fixtureIds));
});

const devices = [
  ["desktop", { width: 1440, height: 900 }],
  ["mobile", { width: 390, height: 844 }],
];

for (const [device, viewport] of devices) {
  test(`Nova obra e Editar obra guardam e limpam o clima — ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await loginAsAuthor(page, { diagnosticoLogin: device });
    await page.goto("/publicar");
    const clima = page.getByRole("combobox", { name: "Clima da história", exact: true });
    await expect(clima).toHaveValue("");
    const titulo = `QA Nova obra clima ${randomUUID()}`;
    await page.locator("#publicar-titulo").fill(titulo);
    await page.locator("#publicar-formato").selectOption("Conto");
    await page.locator("#publicar-genero").selectOption("Fantasia");
    await page.locator("#publicar-classificacao").selectOption("Livre");
    await page.getByRole("textbox", { name: "Sinopse", exact: true }).fill("Sinopse longa e válida da obra fictícia usada no teste do clima.");
    await clima.selectOption("sombrio");
    await page.getByRole("button", { name: "Criar obra", exact: true }).click();
    await expect(page).toHaveURL(/\/painel-autor$/);
    const row = check(await author.from("obras").select("id,clima_historia").eq("titulo", titulo).single());
    fixtureIds.push(row.id);
    expect(row.clima_historia).toBe("sombrio");

    await page.goto(`/editar-obra?obraId=${row.id}`);
    await expect(clima).toHaveValue("sombrio");
    const confirmarEdicao = async (valor, esperado) => {
      await clima.selectOption(valor);
      await page.getByRole("button", { name: "Salvar alterações", exact: true }).click();
      await expect(page.getByRole("button", { name: "Atualizada", exact: true })).toBeVisible();
      expect(check(await author.from("obras").select("clima_historia").eq("id", row.id).single()).clima_historia).toBe(esperado);
    };
    await confirmarEdicao("leve", "leve");
    await confirmarEdicao("", null);
    await page.reload();
    await expect(clima).toHaveValue("");
  });

  test(`Fantasia + Leve combina filtros e remover o clima preserva os outros — ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(`/explorar?categoria=Fantasia&tag=${tag}`);
    const cards = works.map(work => page.getByRole("link", { name: work.titulo, exact: true }));
    async function conferirSemClima() {
      for (const card of cards.slice(0, 3)) await expect(card).toBeVisible();
      await expect(cards[3]).toHaveCount(0);
    }
    async function conferirLeve() {
      await expect(cards[0]).toBeVisible();
      for (const card of cards.slice(1)) await expect(card).toHaveCount(0);
    }
    await conferirSemClima();
    await page.getByRole("button", { name: "Abrir funções do Explorar", exact: true }).click();
    const dialogo = page.getByRole("dialog", { name: "EXPLORAR", exact: true });
    await dialogo.getByRole("combobox", { name: "Clima", exact: true }).selectOption("leve");
    await page.keyboard.press("Escape");
    const removerClima = page.getByRole("button", { name: "Remover filtro: Clima: Leve", exact: true });
    await expect(removerClima).toBeVisible();
    await expect(page).toHaveURL(/clima=leve/);
    await conferirLeve();
    await page.reload();
    await conferirLeve();

    await removerClima.press("Enter");
    await expect(removerClima).toHaveCount(0);
    await expect(page).toHaveURL(url => url.searchParams.get("categoria") === "Fantasia" &&
      url.searchParams.get("tag") === tag && !url.searchParams.has("clima"));
    await conferirSemClima();
  });
}
