import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { loginAsModerator } from "./helpers.mjs";

function conferirApi({ error, data }) {
  expect(error).toBeNull();
  return data;
}

const testeComDenuncias = test.extend({
  cenario: async ({ baseURL }, executar) => {
    const api = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    for (const destino of [new URL(baseURL), api]) {
      expect(destino.protocol).toBe("http:");
      expect(["localhost", "127.0.0.1", "[::1]"]).toContain(destino.hostname);
    }
    const chaveAdmin = process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(Boolean(chaveAdmin)).toBe(true);
    const admin = createClient(api.href, chaveAdmin, { auth: { persistSession: false, autoRefreshToken: false } });
    const contas = [];
    const prefixo = "Triagem agrupada " + randomUUID().slice(0, 8);
    const autorNome = "Autor fictício do agrupamento";

    try {
      for (let indice = 0; indice < 4; indice++) {
        const id = randomUUID();
        conferirApi(await admin.auth.admin.createUser({
          id, email: "qa-denuncias-" + id + "@historietas.test",
          password: randomBytes(24).toString("base64url"), email_confirm: true,
        }));
        contas.push(id);
      }
      const [autor, denuncianteA, denuncianteB, denuncianteC] = contas;
      const post = randomUUID();
      const alvos = [randomUUID(), randomUUID()];
      const comentarioA = prefixo + " primeiro comentário";
      const comentarioB = prefixo + " outro comentário";
      conferirApi(await admin.from("comunidade_posts").insert({
        id: post, autor_id: autor, autor_nome: autorNome, texto: prefixo,
        categoria: "Geral", tipo_publicacao: "Discussão", tem_spoiler: false, visibilidade: "publico",
      }));
      conferirApi(await admin.from("comunidade_comentarios").insert(
        [comentarioA, comentarioB].map((texto, indice) => ({
          id: alvos[indice], post_id: post, autor_id: autor, autor_nome: autorNome, texto,
        })),
      ));

      const denuncias = [];
      for (const [alvo_id, denunciante_id, motivo, sufixo] of [
        [alvos[0], denuncianteA, "spam", "relato mais antigo"],
        [alvos[0], denuncianteB, "assedio", "relato de assédio"],
        [alvos[0], denuncianteC, "spam", "relato recente"],
        [alvos[1], denuncianteA, "spam", "relato do outro comentário"],
      ]) {
        denuncias.push(conferirApi(await admin.from("comunidade_denuncias").insert({
          alvo_tipo: "comentario", alvo_id, denunciante_id, motivo, detalhe: prefixo + " " + sufixo,
        }).select("id, detalhe, status, atualizado_em").single()));
      }

      await executar({ admin, denuncias, prefixo, autorNome, comentarioA, comentarioB });
    } finally {
      for (const id of contas.reverse()) conferirApi(await admin.auth.admin.deleteUser(id));
    }
  },
});

for (const [dispositivo, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["celular", { width: 390, height: 844 }],
]) {
  test.describe("agrupamento de denúncias no " + dispositivo, () => {
    test.use({ viewport, isMobile: dispositivo === "celular", hasTouch: dispositivo === "celular" });

    testeComDenuncias("agrupa pelo comentário, preserva filtros e resolve apenas o relato escolhido", async ({ page, cenario }) => {
      const { admin, denuncias, prefixo, autorNome, comentarioA, comentarioB } = cenario;
      await loginAsModerator(page);
      await page.goto("/admin/comunidade", { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "Abrir busca" }).click();
      const busca = page.getByRole("textbox", { name: "Buscar denúncias..." });
      await busca.fill(prefixo);

      const filtro = page.getByRole("region", { name: "Filtrar denúncias" });
      const abrirFiltros = page.getByRole("button", { name: /^Moderação/ });
      const resumoGrupo = page.locator("summary").filter({ hasText: comentarioA });
      const grupo = page.locator("details").filter({ has: resumoGrupo });
      const cartao = ({ detalhe }) => page.locator("article").filter({ has: page.getByText(detalhe, { exact: true }) });
      const [maisAntiga, assedio, recente, outro] = denuncias;
      const relatosNoGrupo = grupo.locator("article").getByText(prefixo + " relato", { exact: false });

      await expect(resumoGrupo).toContainText("3 denúncias");
      await expect(grupo).toHaveCount(1);
      await expect(cartao(outro)).toBeVisible();
      await expect(cartao(outro)).toContainText(comentarioB);
      await expect(cartao(outro)).toContainText(autorNome);
      await expect(cartao(maisAntiga)).toBeHidden();
      if (dispositivo === "desktop") await resumoGrupo.press("Enter");
      else await resumoGrupo.tap();
      await expect(relatosNoGrupo).toHaveText([recente.detalhe, assedio.detalhe, maisAntiga.detalhe]);
      for (const denuncia of denuncias.slice(0, 3)) {
        await expect(cartao(denuncia)).toContainText(autorNome);
        await expect(cartao(denuncia).getByText(/^Denunciado em \d/)).toBeVisible();
        await expect(cartao(denuncia).getByText("Pendente", { exact: true })).toBeVisible();
      }
      await expect(cartao(assedio).getByText("Assédio", { exact: true })).toBeVisible();
      const axe = await new AxeBuilder({ page }).include("details[open] > summary").analyze();
      expect(axe.violations.filter(({ impact }) => impact === "serious" || impact === "critical")).toEqual([]);

      await abrirFiltros.click();
      await filtro.getByRole("combobox", { name: "Tipo", exact: true }).selectOption("comentarios");
      await filtro.getByRole("combobox", { name: "Motivo", exact: true }).selectOption("spam");
      await filtro.getByRole("button", { name: "Pendente", exact: true }).click();
      await expect(resumoGrupo).toContainText("2 denúncias");
      await expect(cartao(assedio)).toHaveCount(0);
      await expect(cartao(outro)).toBeVisible();
      expect((await cartao(outro).boundingBox()).y).toBeLessThan((await resumoGrupo.boundingBox()).y);

      await page.getByRole("combobox", { name: "Ordenar pendências" }).selectOption("antigas");
      await expect(relatosNoGrupo).toHaveText([maisAntiga.detalhe, recente.detalhe]);
      expect((await resumoGrupo.boundingBox()).y).toBeLessThan((await cartao(outro).boundingBox()).y);
      await busca.fill(recente.detalhe);
      await expect(resumoGrupo).toHaveCount(0);
      await expect(cartao(recente)).toBeVisible();
      await expect(cartao(outro)).toHaveCount(0);
      await busca.fill(prefixo);

      await abrirFiltros.click();
      await filtro.getByRole("combobox", { name: "Motivo", exact: true }).selectOption("");
      await filtro.getByRole("button", { name: "Ver resultados", exact: true }).click();
      await expect(resumoGrupo).toContainText("3 denúncias");
      await resumoGrupo.click();
      await cartao(maisAntiga).getByRole("button", { name: "Abrir ações da denúncia", exact: true }).click();
      await cartao(maisAntiga).getByRole("button", { name: "Marcar como resolvida", exact: true }).click();
      await expect(resumoGrupo).toContainText("2 denúncias");
      await expect(cartao(maisAntiga)).toHaveCount(0);
      await expect(relatosNoGrupo).toHaveText([assedio.detalhe, recente.detalhe]);
      await expect(cartao(outro)).toBeVisible();

      const estados = conferirApi(await admin.from("comunidade_denuncias").select("id, status, atualizado_em")
        .in("id", denuncias.map(({ id }) => id)));
      const porId = new Map(estados.map(estado => [estado.id, estado]));
      expect(porId.get(maisAntiga.id).status).toBe("resolvida");
      for (const { id, status, atualizado_em } of denuncias.slice(1)) {
        expect(porId.get(id)).toEqual({ id, status, atualizado_em });
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
  });
}
