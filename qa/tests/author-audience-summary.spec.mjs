import { createServer } from "node:http";
import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";

const api = process.env.NEXT_PUBLIC_SUPABASE_URL;
const local = /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/;
const habilitado = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY === "local-audiencia-fixture" && local.test(api ?? "");
test.skip(!habilitado, "Requer a instância local com a fixture de audiência.");

test.use({
  serviceWorkers: "block",
  launchOptions: { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined },
});

const id = numero => `f1000000-0000-4000-8000-${String(numero).padStart(12, "0")}`;
const contaA = id(1), contaB = id(2);
const obra = (numero, titulo, publicado, visualizacoes, conta = contaA) => ({
  id: id(numero), user_id: conta, titulo, publicado, visualizacoes,
  slug: `obra-audiencia-${numero}`, genero: "Fantasia", formato: "Conto", classificacao_indicativa: "Livre",
});
const obrasA = [
  obra(11, "Farol da Aurora", true, 42),
  obra(12, "O mapa da ilha", true, 58),
  obra(13, "Rascunho da travessia", false, 1000),
];
const obrasB = [obra(14, "Mar aberto", true, 12, contaB)];
const capitulo = (idObra, indice) => ({
  id: id(20 + indice), obra_id: idObra.id, user_id: idObra.user_id, ordem: 1,
  titulo: "Abertura", texto: "Capítulo da fixture local.", publicado: idObra.publicado, visualizacoes: 600 + indice,
});
const sessao = conta => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const encode = objeto => Buffer.from(JSON.stringify(objeto)).toString("base64url");
  const user = {
    id: conta, aud: "authenticated", role: "authenticated",
    email: "audiencia@example.test", created_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {},
  };
  return {
    access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: conta, exp })}.fixture`,
    refresh_token: "fixture", expires_at: exp, expires_in: 3600, token_type: "bearer", user,
  };
};

const sessoes = new Map([contaA, contaB].map(conta => [conta, sessao(conta)]));
let servidor;
test.beforeAll(async ({ baseURL }) => {
  expect(baseURL).toMatch(local);
  const { hostname, port } = new URL(api);
  servidor = createServer((pedido, resposta) => {
    const token = pedido.headers.authorization?.replace(/^Bearer /, "");
    const atual = [...sessoes.values()].find(dados => dados.access_token === token);
    const auth = pedido.url === "/auth/v1/user";
    resposta.writeHead(auth && !atual ? 401 : 200, {
      "Content-Type": "application/json", "Access-Control-Allow-Origin": baseURL,
    });
    resposta.end(JSON.stringify(auth ? atual?.user ?? { code: "session_not_found", message: "sem sessão" } : []));
  });
  await new Promise((ok, falhar) => {
    servidor.once("error", falhar);
    servidor.listen(Number(port), hostname, ok);
  });
});
test.afterAll(async () => {
  if (servidor?.listening) {
    servidor.closeAllConnections();
    await new Promise((ok, falhar) => servidor.close(erro => erro ? falhar(erro) : ok()));
  }
});

function adiar() {
  let resolver;
  const promise = new Promise(ok => { resolver = ok; });
  return { promise, resolver };
}

async function montar(page, baseURL, { listaA = obrasA, falha = "", incompleta = "", atrasar = false } = {}) {
  const cookies = `sb-${new URL(api).hostname.split(".")[0]}-auth-token`;
  const iniciou = adiar(), liberar = adiar();
  const consultas = [];
  const listas = new Map([[contaA, listaA], [contaB, obrasB]]);
  const capitulos = [...listaA, ...obrasB].map(capitulo);

  await page.route(`${api}/**`, async rota => {
    const pedido = rota.request();
    const url = new URL(pedido.url());
    const tabela = url.pathname.split("/").at(-1);
    const headers = {
      "access-control-allow-origin": baseURL,
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    };
    if (pedido.method() === "OPTIONS") return rota.fulfill({ status: 204, headers });
    const json = (dados, status = 200) => rota.fulfill({ status, headers, json: dados });
    const conta = [...sessoes].find(([, dados]) => pedido.headers().authorization === `Bearer ${dados.access_token}`)?.[0];
    if (url.pathname === "/auth/v1/user") return conta
      ? json(sessoes.get(conta).user)
      : json({ code: "session_not_found", message: "sem sessão" }, 401);
    const obras = listas.get(conta) ?? [];
    if (tabela === "obras" && url.searchParams.has("user_id")) {
      expect(url.searchParams.get("user_id")).toBe(`eq.${conta}`);
      return falha === "obras" ? json({ message: "consulta indisponível" }, 500) : json(obras);
    }
    if (tabela === "capitulos" && url.searchParams.has("obra_id")) {
      return json(capitulos.filter(item => item.user_id === conta));
    }
    if (tabela === "obter_metricas_conteudos") {
      const { p_obra_ids, p_capitulo_ids } = pedido.postDataJSON();
      consultas.push({ conta, obras: p_obra_ids, capitulos: p_capitulo_ids });
      if (falha === "metricas") return json({ message: "consulta indisponível" }, 500);
      if (atrasar && conta === contaA) {
        iniciou.resolver();
        await liberar.promise;
      }
      const linhas = obras.filter(item => p_obra_ids.includes(item.id)).flatMap(item => {
        if (item.id === id(12) && incompleta === "linha") return [];
        const total = item.id === id(11) ? 3 : item.id === id(12) ? 7 : item.id === id(13) ? 500 : 2;
        return [{
          contrato_versao: 1, conteudo_id: item.id, tipo_conteudo: "obra", visualizacoes: item.visualizacoes,
          avaliacao_media: 4.4, ...(item.id === id(12) && incompleta === "campo" ? {} : { avaliacoes: total }),
        }];
      });
      return json([...linhas, ...capitulos.filter(c => p_capitulo_ids.includes(c.id)).map(c => ({
        contrato_versao: 1, conteudo_id: c.id, tipo_conteudo: "capitulo", obra_id: c.obra_id, visualizacoes: c.visualizacoes,
      }))]);
    }
    if (tabela === "profiles_publicos") return json({ id: conta, user_id: conta, nome: "Autoria fictícia" });
    return json(pedido.headers().accept?.includes("vnd.pgrst.object") ? null : []);
  });

  async function usarConta(conta, trocar = false) {
    const dados = sessoes.get(conta);
    await page.context().addCookies([{
      name: cookies, value: `base64-${Buffer.from(JSON.stringify(dados)).toString("base64url")}`, url: baseURL,
    }]);
    if (trocar) await page.evaluate(({ nome, session }) => {
      const canal = new BroadcastChannel(nome);
      canal.postMessage({ event: "SIGNED_IN", session });
      canal.close();
    }, { nome: cookies, session: dados });
  }
  await usarConta(contaA);
  await page.goto("/painel-autor");
  return { usarConta, consultas, iniciou: iniciou.promise, liberar: liberar.resolver };
}

function indicadores(page) {
  return [
    page.getByRole("group", { name: "Visualizações das obras" }),
    page.getByRole("group", { name: "Avaliações recebidas" }),
  ];
}

async function esperarTotais(page, visualizacoes, avaliacoes) {
  const [views, ratings] = indicadores(page);
  await expect(views.locator("strong")).toHaveText(String(visualizacoes));
  await expect(ratings.locator("strong")).toHaveText(String(avaliacoes));
}

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["Pixel 7"];
for (const [nome, emulacao] of [
  ["desktop", {}],
  ["celular emulado", { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }],
]) {
  test.describe(nome, () => {
    test.use(emulacao);

    test("soma os contadores das obras publicadas e mantém o resumo ao filtrar", async ({ page, baseURL }) => {
      const fixture = await montar(page, baseURL);
      await esperarTotais(page, 100, 10);
      expect(fixture.consultas).toEqual([{
        conta: contaA, obras: obrasA.map(item => item.id), capitulos: [id(20), id(21), id(22)],
      }]);
      const abrir = page.getByRole("button", { name: "Abrir painel do autor" });
      await abrir.focus();
      await abrir.press("Enter");
      const rascunhos = page.getByRole("button", { name: "Rascunhos", exact: true });
      await rascunhos.focus();
      await rascunhos.press("Enter");
      await expect(page.getByText("Farol da Aurora", { exact: true })).toHaveCount(0);
      await expect(page.getByText("Rascunho da travessia", { exact: true }).first()).toBeVisible();
      await esperarTotais(page, 100, 10);
      expect(fixture.consultas).toHaveLength(1);
      const acesso = await new AxeBuilder({ page }).include("[aria-labelledby^='resumo-audiencia-']")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(acesso.violations).toEqual([]);
    });

    test("conta sem obras publicadas mostra zero", async ({ page, baseURL }) => {
      await montar(page, baseURL, { listaA: obrasA.filter(item => !item.publicado) });
      await esperarTotais(page, 0, 0);
    });

    for (const [cenario, opcoes, visualizacoes, avaliacoes] of [
      ["sem obras", { listaA: [] }, 0, 0],
      ["obra sem linha na resposta", { incompleta: "linha" }, "Indisponível", "Indisponível"],
      ["contagem de avaliações ausente", { incompleta: "campo" }, 100, "Indisponível"],
      ["falha de métricas", { falha: "metricas" }, "Indisponível", "Indisponível"],
      ["falha da lista de obras", { falha: "obras" }, "Indisponível", "Indisponível"],
    ]) {
      test(cenario, async ({ page, baseURL }) => {
        await montar(page, baseURL, opcoes);
        await esperarTotais(page, visualizacoes, avaliacoes);
      });
    }

    test("ignora a resposta de métricas da conta anterior após a troca", async ({ page, baseURL }) => {
      const fixture = await montar(page, baseURL, { atrasar: true });
      try {
        await fixture.iniciou;
        await fixture.usarConta(contaB, true);
        await esperarTotais(page, 12, 2);
        const tardia = page.waitForResponse(resp => resp.url().endsWith("/obter_metricas_conteudos") &&
          resp.request().postDataJSON().p_obra_ids.includes(id(11)));
        fixture.liberar();
        expect(await (await tardia).finished()).toBeNull();
        await esperarTotais(page, 12, 2);
        await expect(page.getByText("Farol da Aurora", { exact: true })).toHaveCount(0);
      } finally {
        fixture.liberar();
      }
    });
  });
}
