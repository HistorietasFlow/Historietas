import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { hasVisitorCredentials, loginAsVisitor } from "./helpers.mjs";

const livros = [
  {titulo: "Conto do farol", formato: "Conto"},
  {titulo: "Conto da estação", formato: "Conto"},
  {titulo: "Microficção do jardim", formato: "Microficção"},
  {titulo: "História antiga sem formato", formato: "Não informado"},
  {titulo: "Revista concluída", formato: "HQ"},
  {titulo: "Leitura privada", formato: "Formato privado"},
  {titulo: "Rascunho da biblioteca", formato: "Formato rascunho", publicado: false},
];

function exigirLoopback(url) {
  const destino = new URL(url);
  expect(destino.protocol).toBe("http:");
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(destino.hostname);
}

async function criarBiblioteca(admin, id) {
  const conta = await admin.auth.admin.createUser({
    id, email: `qa-biblioteca-${id}@historietas.test`,
    password: randomBytes(24).toString("base64url"), email_confirm: true,
  });
  expect(conta.error).toBeNull();

  const perfil = await admin.from("profiles").upsert({
    id, user_id: id, nome: "Biblioteca de teste", tipo: "leitor",
    username: `qa.biblioteca.${id.slice(0, 8)}`,
  }, {onConflict: "id"});
  expect(perfil.error).toBeNull();
  const privacidade = await admin.from("preferencias_privacidade").upsert({
    user_id: id, perfil_privado: false, visibilidade_biblioteca: "publico", visibilidade_diario: "publico",
    mostrar_diario_perfil: true, mostrar_quero_ler: true, mostrar_concluidas: true,
  }, {onConflict: "user_id"});
  expect(privacidade.error).toBeNull();

  const obras = livros.map((livro, indice) => ({
    id: randomUUID(), user_id: id, autor: "Biblioteca de teste", genero: "Fantasia",
    slug: `qa-biblioteca-${id}-${indice}`, classificacao_indicativa: "Livre",
    sinopse: "Obra fictícia usada no teste de filtros da Biblioteca.",
    publicado: true, ...livro,
  }));
  const inseridas = await admin.from("obras").insert(obras);
  expect(inseridas.error).toBeNull();
  const curtida = await admin.from("obra_curtidas").insert({obra_id: obras[0].id, user_id: id});
  expect(curtida.error).toBeNull();
  const queroLer = await admin.from("seguindo_obras").insert(obras.flatMap((obra, indice) => indice === 4 ? [] : [{
    user_id: id, obra_id: obra.id, visibilidade: indice === 5 ? "privado" : "publico",
  }]));
  expect(queroLer.error).toBeNull();
  const concluida = await admin.from("concluidas").insert({user_id: id, obra_id: obras[4].id, visibilidade: "publico"});
  expect(concluida.error).toBeNull();
}

for (const [dispositivo, viewport] of [["desktop", {width: 1440, height: 900}], ["celular", {width: 390, height: 844}]]) {
  test.describe(`formatos da Biblioteca em ${dispositivo}`, () => {
    test.use({viewport, isMobile: dispositivo === "celular", hasTouch: dispositivo === "celular"});

    test("filtra a aba atual pelo formato visível e mantém itens privados fora dos filtros", async ({page, baseURL}) => {
      test.skip(!hasVisitorCredentials, "Requer conta visitante do Supabase local.");
      const api = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      expect(Boolean(adminKey)).toBe(true);
      exigirLoopback(api);
      exigirLoopback(baseURL);
      const admin = createClient(api, adminKey, {auth: {persistSession: false, autoRefreshToken: false}});
      const id = randomUUID();
      const {promise: aguardarMetricas, resolve: liberarMetricas} = Promise.withResolvers();

      try {
        await criarBiblioteca(admin, id);
        await loginAsVisitor(page);
        await page.route(new URL("/rest/v1/rpc/obter_metricas_conteudos", api).href, async (route) => {
          if (route.request().postDataJSON()?.p_obra_ids?.length) await aguardarMetricas;
          await route.continue();
        });
        await page.goto(`/perfil-autor?userId=${id}`, {waitUntil: "domcontentloaded"});
        const biblioteca = page.getByRole("button", {name: "Biblioteca", exact: true});
        await expect(biblioteca).toBeVisible();
        // A troca de aba recarrega a coleção. Espere a nova consulta antes de usar os filtros.
        const colecao = new URL("/rest/v1/seguindo_obras", api);
        const [consulta] = await Promise.all([
          page.waitForRequest((request) => {
            const url = new URL(request.url());
            return url.origin === colecao.origin
              && url.pathname === colecao.pathname
              && request.method() === "GET"
              && url.searchParams.get("user_id") === `eq.${id}`
              && url.searchParams.has("limit");
          }),
          biblioteca.click(),
        ]);
        expect((await consulta.response())?.ok()).toBe(true);
        await expect(biblioteca).toHaveAttribute("aria-pressed", "true");
        const formatos = page.getByRole("group", {name: "Formatos da Biblioteca"});
        const abaTudo = page.getByRole("button", {name: "Tudo", exact: true});
        const abaQueroLer = page.getByRole("button", {name: "Quero ler", exact: true});
        const abaConcluidas = page.getByRole("button", {name: "Concluídas", exact: true});
        const todos = formatos.getByRole("button", {name: "Todos", exact: true});
        const conto = formatos.getByRole("button", {name: "Conto", exact: true});
        const microficcao = formatos.getByRole("button", {name: "Microficção", exact: true});
        const card = (indice) => page.getByRole("link", {name: `Abrir ${livros[indice].titulo}`, exact: true});

        await expect(abaTudo).toHaveAttribute("aria-pressed", "true");
        await expect(todos).toHaveAttribute("aria-pressed", "true");
        await expect(card(4)).toBeVisible();
        await abaQueroLer.click();
        await expect(abaQueroLer).toHaveAttribute("aria-pressed", "true");
        await expect(formatos.getByRole("button")).toHaveText(["Todos", "Conto", "Microficção"]);
        for (const indice of [0, 1, 2, 3]) await expect(card(indice)).toBeVisible();
        for (const indice of [4, 5, 6]) await expect(card(indice)).toHaveCount(0);

        await todos.press("Tab");
        await expect(conto).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(conto).toHaveAttribute("aria-pressed", "true");
        await expect(conto).toBeFocused();
        await expect(card(0)).toBeVisible();
        await expect(card(1)).toBeVisible();
        await expect(card(2)).toHaveCount(0);
        await expect(card(3)).toHaveCount(0);
        // As métricas devem atualizar o cartão sem desmontar o filtro que está em uso.
        await expect(card(0)).toContainText(/❤️\s*0/);
        liberarMetricas();
        await expect(card(0)).toContainText(/❤️\s*1/);
        await expect(conto).toBeFocused();
        const axe = await new AxeBuilder({page}).include('[aria-label="Formatos da Biblioteca"]').analyze();
        expect(axe.violations.filter(({impact}) => ["serious", "critical"].includes(impact))).toEqual([]);

        await abaTudo.click();
        await expect(abaTudo).toHaveAttribute("aria-pressed", "true");
        await expect(conto).toHaveAttribute("aria-pressed", "true");
        await expect(formatos.getByRole("button", {name: "HQ", exact: true})).toBeVisible();
        await abaQueroLer.click();
        await expect(abaQueroLer).toHaveAttribute("aria-pressed", "true");
        await expect(conto).toHaveAttribute("aria-pressed", "true");
        await expect(formatos.getByRole("button")).toHaveText(["Todos", "Conto", "Microficção"]);

        await todos.press("Space");
        await expect(todos).toHaveAttribute("aria-pressed", "true");
        await expect(abaQueroLer).toHaveAttribute("aria-pressed", "true");
        for (const indice of [0, 1, 2, 3]) await expect(card(indice)).toBeVisible();

        await microficcao.click();
        await expect(card(2)).toBeVisible();
        for (const indice of [0, 1, 3, 5, 6]) await expect(card(indice)).toHaveCount(0);
        await abaConcluidas.click();
        await expect(formatos.getByRole("button")).toHaveText(["Todos", "HQ"]);
        await expect(todos).toHaveAttribute("aria-pressed", "true");
        await expect(card(4)).toBeVisible();
        await abaQueroLer.click();
        await expect(todos).toHaveAttribute("aria-pressed", "true");
        await expect(card(0)).toBeVisible();
        await expect(formatos.getByRole("button")).toHaveText(["Todos", "Conto", "Microficção"]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      } finally {
        liberarMetricas();
        const removido = await admin.auth.admin.deleteUser(id);
        expect(removido.error).toBeNull();
      }
    });
  });
}
