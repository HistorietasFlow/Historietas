import { randomBytes, randomUUID } from "node:crypto";
import { expect, test as base } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginWithCredentials } from "./helpers.mjs";

function destinoLocal(valor) {
  const url = new URL(valor);
  expect(url.protocol).toBe("http:");
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(url.hostname);
  return url;
}

async function criarConta(admin, contas) {
  const id = randomUUID();
  const email = `origem-${id}@historietas.test`;
  const senha = randomBytes(24).toString("base64url");
  const { error } = await admin.auth.admin.createUser({ id, email, password: senha, email_confirm: true });
  expect(error).toBeNull();
  contas.push(id);
  return { id, email, senha };
}

async function conferirVisualizacao(page, obra, origem, navegar) {
  const [resposta] = await Promise.all([
    page.waitForResponse((response) => {
      const request = response.request();
      return new URL(response.url()).pathname === "/api/visualizacoes"
        && request.method() === "POST"
        && request.postDataJSON()?.conteudoId === obra.id;
    }),
    navegar(),
  ]);
  expect(resposta.status()).toBe(200);
  expect(resposta.request().postDataJSON()).toEqual({ tipo: "obra", conteudoId: obra.id, origem });
  expect(await resposta.json()).toMatchObject({ ok: true, registrada: true, total: 1 });
  await expect(page).toHaveURL((url) => url.pathname === `/obra/${obra.slug}` && !url.search);
}

async function linkExplorar(page, obra) {
  await page.goto(`/explorar?${new URLSearchParams({ busca: obra.titulo })}`);
  const link = page.getByRole("link", { name: obra.titulo, exact: true });
  await expect(link).toBeVisible();
  return link;
}

async function linkBiblioteca(page, autor, obra) {
  await page.goto(`/perfil-autor?userId=${autor.id}`);
  const biblioteca = page.getByRole("button", { name: "Biblioteca", exact: true });
  await biblioteca.click();
  await expect(biblioteca).toHaveAttribute("aria-pressed", "true");
  const link = page.getByRole("link", { name: `Abrir ${obra.titulo}`, exact: true });
  await expect(link).toBeVisible();
  return link;
}

const test = base.extend({
  cenario: async ({ page, baseURL }, executarTeste) => {
    destinoLocal(baseURL);
    const api = destinoLocal(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(chave).toBeTruthy();
    const admin = createClient(api.href, chave, { auth: { persistSession: false, autoRefreshToken: false } });
    const contas = [];

    try {
      const autor = await criarConta(admin, contas);
      const leitor = await criarConta(admin, contas);
      const perfil = await admin.from("profiles").upsert({
        id: autor.id, user_id: autor.id, nome: "Autor fictício", tipo: "leitor",
      }, { onConflict: "id" });
      expect(perfil.error).toBeNull();
      const privacidade = await admin.from("preferencias_privacidade").upsert({
        user_id: autor.id, perfil_privado: false, visibilidade_biblioteca: "publico",
        visibilidade_diario: "publico", mostrar_diario_perfil: true, mostrar_quero_ler: true,
      }, { onConflict: "user_id" });
      expect(privacidade.error).toBeNull();

      // A Biblioteca abre a página de obras em arquivo e leva ao leitor quando há capítulos.
      const id = randomUUID();
      const obra = {
        id, user_id: autor.id, titulo: `QA origem ${id.slice(0, 8)}`,
        slug: `qa-origem-${id}`, autor: "Autor fictício", genero: "Fantasia",
        formato: "Conto", classificacao_indicativa: "Livre", publicado: true, visualizacoes: 0,
        arquivo_url: `${autor.id}/qa-origem-${id}.txt`, arquivo_nome: "Obra fictícia.txt",
      };
      expect((await admin.from("obras").insert(obra)).error).toBeNull();
      expect((await admin.from("seguindo_obras").insert({
        user_id: autor.id, obra_id: id, visibilidade: "publico",
      })).error).toBeNull();

      await loginWithCredentials(page, leitor.email, leitor.senha, "leitor fictício");
      await executarTeste({ autor, obra });
    } finally {
      // A exclusão das contas remove a obra e a Biblioteca de teste por cascata.
      for (const id of contas) expect((await admin.auth.admin.deleteUser(id)).error).toBeNull();
    }
  },
});

for (const [dispositivo, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["celular", { width: 390, height: 844 }],
]) {
  test.describe(`origem de visualização em ${dispositivo}`, () => {
    test.use({ viewport, isMobile: dispositivo === "celular", hasTouch: dispositivo === "celular" });

    test("Explorar registra a origem e a Biblioteca preserva a primeira visualização", async ({ page, cenario }) => {
      const { autor, obra } = cenario;
      const explorar = await linkExplorar(page, obra);
      await conferirVisualizacao(page, obra, "explorar", () => explorar.click());
      const biblioteca = await linkBiblioteca(page, autor, obra);
      await conferirVisualizacao(page, obra, "biblioteca", () => biblioteca.click());
    });

    test("Biblioteca registra a origem e o Explorar preserva a primeira visualização", async ({ page, cenario }) => {
      const { autor, obra } = cenario;
      const biblioteca = await linkBiblioteca(page, autor, obra);
      await conferirVisualizacao(page, obra, "biblioteca", () => biblioteca.click());
      const explorar = await linkExplorar(page, obra);
      await conferirVisualizacao(page, obra, "explorar", () => explorar.click());
    });

    test("acesso direto preserva a primeira visualização sem origem", async ({ page, cenario }) => {
      const { obra } = cenario;
      await conferirVisualizacao(page, obra, null, () => page.goto(`/obra/${obra.slug}`));
      const explorar = await linkExplorar(page, obra);
      await conferirVisualizacao(page, obra, "explorar", () => explorar.click());
    });

    test("endereço copiado abre como acesso direto", async ({ page, cenario }) => {
      const { obra } = cenario;
      const explorar = await linkExplorar(page, obra);
      const enderecoCopiado = await explorar.getAttribute("href");
      expect(enderecoCopiado).toContain("origem_visualizacao=explorar");
      await conferirVisualizacao(page, obra, null, () => page.goto(enderecoCopiado));
    });

    test("link da Biblioteca em nova aba mantém a origem", async ({ page, cenario }) => {
      const { autor, obra } = cenario;
      const biblioteca = await linkBiblioteca(page, autor, obra);
      const href = await biblioteca.getAttribute("href");
      const aba = await page.context().newPage();
      try {
        await conferirVisualizacao(aba, obra, "biblioteca", () => aba.goto(href, { referer: page.url() }));
      } finally {
        await aba.close();
      }
    });
  });
}
