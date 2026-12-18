import { expect, test } from "@playwright/test";

for (const width of [1366, 390, 360]) {
  test.describe(`Feed em ${width}px`, () => {
    test.use({ viewport: { width, height: 850 }, isMobile: width < 500, hasTouch: width < 500 });
    for (const mode of ["normal", "parcial", "vazio", "falha"]) {
      test(`Comunidade com feed ${mode}`, async ({ page, baseURL }) => {
        expect(baseURL).toMatch(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
        const posts = Array.from({ length: 11 }, (_, i) => ({
          id: `10000000-0000-0000-0000-${String(i + 1).padStart(12, "0")}`,
          texto: `Publicação fictícia ${i + 1}`,
          autor_id: "20000000-0000-0000-0000-000000000001",
          categoria: "Geral",
          tipo_publicacao: "texto",
          tem_spoiler: false,
          obra_relacionada: "",
          autor_nome: "Autora QA",
          criado_em: "2026-12-17T10:10:10Z",
          visibilidade: "publico",
        }));
        const batches = [];
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        await page.route("**/*", async route => {
          const url = new URL(route.request().url());
          const fail = () => route.fulfill({ status: 500, json: { message: "Falha simulada" } });
          if (url.pathname.endsWith("/comunidade_posts")) {
            if (mode === "falha") return fail();
            return route.fulfill({ json: mode === "vazio" ? [] : posts });
          }
          if (url.pathname.endsWith("/comunidade_comentarios")) {
            batches.push(url.searchParams.get("post_id").split(",").length);
            await pending;
            if (mode === "parcial") return fail();
          }
          if (url.pathname.startsWith("/rest/v1/")) return route.fulfill({ json: [] });
          if (url.origin === baseURL) return route.continue();
          return route.fulfill({ status: 403, body: "Rede externa bloqueada" });
        });
        await page.goto("/comunidade", { waitUntil: "domcontentloaded" });
        const empty = page.getByText("Nenhuma publicação ainda", { exact: true });
        if (mode === "vazio") {
          await expect(empty).toBeVisible();
          expect(batches).toEqual([]);
          return;
        }
        if (mode === "falha") {
          await expect(page.getByText(/Não foi possível carregar as publicações/)).toBeVisible();
        } else {
          const article = page.locator("article").filter({ hasText: posts[0].texto }).first();
          try {
            await expect(article).toBeVisible();
            await expect(article.getByText("Carregando interações…")).toBeVisible();
            await expect(empty).toHaveCount(0);
          } finally {
            release();
          }
          if (mode === "parcial") {
            await expect(page.getByText(/Não foi possível carregar comentários e curtidas/)).toBeVisible();
            await expect(article.getByText("Interações temporariamente indisponíveis")).toBeVisible();
          } else {
            await expect(article.getByRole("button", { name: /comentários/i })).toBeVisible();
            expect(batches).toEqual([5, 5, 1]);
          }
          await expect(article).toBeVisible();
        }
        await expect(empty).toHaveCount(0);
      });
    }
  });
}
