import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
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

for (const [dispositivo, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["celular", { width: 390, height: 844 }],
]) {
  test.describe(`origem de visualização em ${dispositivo}`, () => {
    test.use({ viewport, isMobile: dispositivo === "celular", hasTouch: dispositivo === "celular" });

    test("registra Explorar e Biblioteca, preserva acesso direto e deduplica a abertura", async ({ page, baseURL }) => {
      destinoLocal(baseURL);
      const api = destinoLocal(process.env.NEXT_PUBLIC_SUPABASE_URL);
      const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
      expect(chave).toBeTruthy();
      const admin = createClient(api.href, chave, { auth: { persistSession: false, autoRefreshToken: false } });
      const contas = [];
      const obras = [];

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
        for (const caminho of ["Explorar", "Biblioteca", "Direto", "Copiado", "Nova aba"]) {
          const id = randomUUID();
          obras.push({
            id, user_id: autor.id, titulo: `QA origem ${caminho} ${id.slice(0, 8)}`,
            slug: `qa-origem-${id}`, autor: "Autor fictício", genero: "Fantasia",
            formato: "Conto", classificacao_indicativa: "Livre", publicado: true, visualizacoes: 0,
            arquivo_url: `${autor.id}/qa-origem-${id}.txt`, arquivo_nome: "Obra fictícia.txt",
          });
        }
        expect((await admin.from("obras").insert(obras)).error).toBeNull();
        expect((await admin.from("seguindo_obras").insert(obras.map(({ id }) => ({
          user_id: autor.id, obra_id: id, visibilidade: "publico",
        })))).error).toBeNull();

        await loginWithCredentials(page, leitor.email, leitor.senha, "leitor fictício");
        const [explorar, biblioteca, direto, copiado, novaAba] = obras;

        let link = await linkExplorar(page, explorar);
        await conferirVisualizacao(page, explorar, "explorar", () => link.click());
        link = await linkBiblioteca(page, autor, explorar);
        await conferirVisualizacao(page, explorar, "biblioteca", () => link.click());

        link = await linkBiblioteca(page, autor, biblioteca);
        await conferirVisualizacao(page, biblioteca, "biblioteca", () => link.click());
        link = await linkExplorar(page, biblioteca);
        await conferirVisualizacao(page, biblioteca, "explorar", () => link.click());

        await conferirVisualizacao(page, direto, null, () => page.goto(`/obra/${direto.slug}`));
        link = await linkExplorar(page, direto);
        await conferirVisualizacao(page, direto, "explorar", () => link.click());

        link = await linkExplorar(page, copiado);
        const enderecoCopiado = await link.getAttribute("href");
        expect(enderecoCopiado).toContain("origem_visualizacao=explorar");
        await conferirVisualizacao(page, copiado, null, () => page.goto(enderecoCopiado));

        link = await linkBiblioteca(page, autor, novaAba);
        const href = await link.getAttribute("href");
        const aba = await page.context().newPage();
        await conferirVisualizacao(aba, novaAba, "biblioteca", () => aba.goto(href, { referer: page.url() }));
        await aba.close();
      } finally {
        // A exclusão das contas remove as obras e a Biblioteca de teste por cascata.
        for (const id of contas) expect((await admin.auth.admin.deleteUser(id)).error).toBeNull();
      }
    });
  });
}
