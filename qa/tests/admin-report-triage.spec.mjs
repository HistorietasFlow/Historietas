import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { hasModeratorCredentials, loginAsModerator } from "./helpers.mjs";

const agora = new Date().toISOString();
const denunciante = randomUUID();
const denunciado = randomUUID();

function denunciaConteudo(alvo_tipo, detalhe, campos = {}) {
  return {
    id: randomUUID(), alvo_id: randomUUID(), denunciante_id: denunciante,
    alvo_autor_id: denunciado, alvo_tipo, detalhe, motivo: "spam", status: "pendente",
    arquivada: false, criado_em: agora, atualizado_em: agora, ...campos,
  };
}

function denunciaPerfil(motivo, descricao, status = "pendente") {
  return {
    id: randomUUID(), denunciante_id: denunciante, denunciado_id: denunciado,
    perfil_nome: "Perfil fictício", perfil_url: "", motivo, descricao, status,
    criado_em: agora, atualizado_em: agora,
  };
}

const comentarios = [
  denunciaConteudo("comentario", "Triagem: mensagem repetida na Comunidade"),
  denunciaConteudo("comentario_obra", "Triagem: propaganda na obra"),
  denunciaConteudo("comentario_capitulo", "Triagem: propaganda no capítulo"),
  denunciaConteudo("comentario_diario", "Triagem: propaganda no Diário"),
];
const arquivada = denunciaConteudo("comentario_diario", "Triagem: arquivo de spam", {arquivada: true});
const conteudos = [
  ...comentarios,
  arquivada,
  denunciaConteudo("comentario", "Triagem: spam já resolvido", {status: "resolvida"}),
  denunciaConteudo("comentario", "Triagem: comentário por assédio", {motivo: "assedio"}),
  denunciaConteudo("post", "Triagem: spam da publicação"),
  denunciaConteudo("obra", "Triagem: spam da obra"),
  denunciaConteudo("capitulo", "Triagem: spam do capítulo"),
  denunciaConteudo("diario_anotacao", "Triagem: spam da anotação"),
];
const perfis = [
  denunciaPerfil("perfil_falso", "Triagem: perfil falso pendente"),
  denunciaPerfil("perfil_falso", "Triagem: perfil falso ignorado", "ignorada"),
  denunciaPerfil("spam", "Triagem: spam no perfil"),
];

for (const [dispositivo, viewport] of [["desktop", {width: 1440, height: 900}], ["celular", {width: 390, height: 844}]]) {
  test.describe(`triagem de denúncias no ${dispositivo}`, () => {
    test.use({viewport, isMobile: dispositivo === "celular", hasTouch: dispositivo === "celular"});

    test("combina tipo, motivo, status e busca, inclui arquivadas e limpa filtros", async ({page, baseURL}) => {
      test.skip(!hasModeratorCredentials, "Requer uma conta descartável de moderação local.");
      expect(["127.0.0.1", "localhost", "[::1]"]).toContain(new URL(baseURL).hostname);
      await loginAsModerator(page);

      const carregamentos = [];
      await page.route(/\/rest\/v1\/(comunidade_denuncias|denuncias_perfis)\?/, async (route) => {
        const request = route.request();
        expect(request.method()).toBe("GET");
        const caminho = new URL(request.url()).pathname;
        carregamentos.push(caminho);
        await route.fulfill({
          json: caminho.endsWith("/comunidade_denuncias") ? conteudos : perfis,
          headers: {"access-control-allow-origin": "*"},
        });
      });
      await page.goto("/admin/comunidade", {waitUntil: "domcontentloaded"});

      const resumoConteudo = (quantidade) => page.getByText(quantidade === 1
        ? "1 denúncia de conteúdo encontrada" : `${quantidade} denúncias de conteúdo encontradas`, {exact: true});
      const vazio = page.getByText("Nenhuma denúncia encontrada", {exact: true});
      const abrirFiltros = page.getByRole("button", {name: /^Moderação/});
      const filtros = page.getByRole("region", {name: "Filtrar denúncias"});
      const tipo = filtros.getByRole("combobox", {name: "Tipo", exact: true});
      const motivo = filtros.getByRole("combobox", {name: "Motivo", exact: true});
      const verResultados = filtros.getByRole("button", {name: "Ver resultados"});
      await expect(resumoConteudo(conteudos.length - 1)).toBeVisible();
      const carregamentosIniciais = carregamentos.length;
      expect(carregamentosIniciais).toBe(2);

      await abrirFiltros.click();
      await tipo.selectOption({label: "Comentários"});
      await expect(motivo.locator('option[value="perfil_falso"]')).toHaveCount(0);
      await expect(motivo.locator('option[value="plagio_direitos_autorais"]')).toHaveCount(0);
      await motivo.selectOption({label: "Spam"});
      const axe = await new AxeBuilder({page}).include('section[aria-label="Filtrar denúncias"]').analyze();
      expect(axe.violations.filter(({impact}) => impact === "serious" || impact === "critical")).toEqual([]);
      await filtros.getByRole("button", {name: "Pendente", exact: true}).click();
      await expect(filtros).toBeHidden();
      await expect(resumoConteudo(4)).toBeVisible();
      for (const {detalhe} of comentarios) await expect(page.getByText(detalhe, {exact: true})).toBeVisible();
      await expect(page.getByText(arquivada.detalhe, {exact: true})).toBeHidden();
      await expect(page.getByText(perfis[2].descricao, {exact: true})).toBeHidden();

      await page.getByRole("button", {name: "Abrir busca"}).click();
      const busca = page.getByRole("textbox", {name: "Buscar denúncias..."});
      await busca.fill("propaganda no capitulo");
      await expect(resumoConteudo(1)).toBeVisible();
      await expect(page.getByText(comentarios[2].detalhe, {exact: true})).toBeVisible();
      await busca.fill("sem ocorrência");
      await expect(vazio).toBeVisible();
      await busca.fill("");

      await abrirFiltros.click();
      await filtros.getByRole("button", {name: "Arquivadas", exact: true}).click();
      await expect(resumoConteudo(1)).toBeVisible();
      await expect(page.getByText(arquivada.detalhe, {exact: true})).toBeVisible();
      await expect(page.getByText(comentarios[3].detalhe, {exact: true})).toBeHidden();

      await abrirFiltros.click();
      await tipo.selectOption({label: "Perfis"});
      await expect(motivo).toHaveValue("spam");
      await expect(motivo.locator('option[value="conteudo_inadequado"]')).toHaveCount(0);
      await motivo.selectOption({label: "Perfil falso"});
      await verResultados.click();
      await expect(vazio).toBeVisible();
      await abrirFiltros.click();
      await filtros.getByRole("button", {name: "Todas", exact: true}).click();
      await expect(page.getByText("2 denúncias de perfis encontradas", {exact: true})).toBeVisible();
      await expect(vazio).toBeHidden();
      await expect(page.getByText(perfis[0].descricao, {exact: true})).toBeVisible();
      await expect(page.getByText(perfis[2].descricao, {exact: true})).toBeHidden();

      await abrirFiltros.click();
      await tipo.selectOption({label: "Comentários"});
      await expect(motivo).toHaveValue("");
      await motivo.selectOption({label: "Spam"});
      await filtros.getByRole("button", {name: "Pendente", exact: true}).click();
      await busca.fill("Diário");
      await expect(resumoConteudo(1)).toBeVisible();
      await page.getByRole("button", {name: "Limpar filtros", exact: true}).click();
      await expect(busca).toBeHidden();
      await expect(resumoConteudo(conteudos.length - 1)).toBeVisible();
      await expect(page.getByText(arquivada.detalhe, {exact: true})).toBeHidden();
      await expect(page.getByText("3 denúncias de perfis encontradas", {exact: true})).toBeVisible();
      await abrirFiltros.click();
      await expect(tipo).toHaveValue("todos");
      await expect(motivo).toHaveValue("");
      await expect(filtros.getByRole("button", {name: "Todas", exact: true})).toHaveAttribute("aria-pressed", "true");
      expect(carregamentos).toHaveLength(carregamentosIniciais);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  });
}
