import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import typescript from "typescript";
import { loadApplicationModule } from "../helpers/load-application-module.mjs";

const { criarUrlExplorar } = loadApplicationModule("app/explorar/lib/explorar-page-route-utils.ts");
const ler = (arquivo) =>
  readFileSync(new URL(arquivo, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const pagina = ler("../../app/explorar/page.tsx");
const codigo = ler("../../app/explorar/hooks/use-explorar-initial-load.ts");
const codigoExecutavel = codigo.replace(/^import[\s\S]*?from "[^"]+";\n/gm, "");
const dependencias = [
  "lerStorageUsuarioExplorar", "salvarJsonStorageUsuarioExplorar",
  "obterArquivoObraComBackup", "salvarBackupsArquivosObras", "normalizarObra",
  "carregarObrasPublicadasSupabase",
  "lerFiltrosCompartilhaveisExplorar", "criarUrlExplorar", "lerExclusoesSalvas",
];
const injecao = `
const useRef = (valor) => ({ current: valor });
const useEffect = (efeito, deps) => { globalThis.__explorarInitialTest.effect = efeito; globalThis.__explorarInitialTest.deps = deps; };
const supabase = { auth: {
  getUser: (...args) => globalThis.__explorarInitialTest.getUser(...args),
  getSession: (...args) => globalThis.__explorarInitialTest.getSession(...args),
} };
const STORAGE_KEY = "historietas-obras";
` + dependencias.map((nome) =>
  `const ${nome} = (...args) => globalThis.__explorarInitialTest.${nome}(...args);`
).join("\n");
const javascript = typescript.transpileModule(injecao + "\n" + codigoExecutavel, {
  compilerOptions: {
    module: typescript.ModuleKind.ESNext,
    target: typescript.ScriptTarget.ES2022,
  },
}).outputText;
const modulo = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString("base64")}`
);
const tick = () => new Promise((resolve) => setImmediate(resolve));
const aguardar = async () => { await tick(); await tick(); };

function preparar(t, opcoes = {}) {
  const originalWindow = globalThis.window;
  const location = new URL("http://localhost/explorar" + (opcoes.query || ""));
  globalThis.window = {
    location,
    history: { replaceState: (_state, _title, url) => { location.href = url; } },
  };
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    delete globalThis.__explorarInitialTest;
  });
  const chamadas = [];
  const estado = { ErroCatalogoExplorar: null };
  const refs = { obrasCacheLocalRef: { current: [] }, usuarioIdExplorarRef: { current: "" } };
  const registrar = (nome, retorno) => (...args) => {
    chamadas.push([nome, ...args]);
    return typeof retorno === "function" ? retorno(...args) : retorno;
  };
  const deps = {
    getUser: registrar("getUser", () => {
      if (opcoes.erroAuth) throw new Error("auth");
      return Promise.resolve({ data: { user: opcoes.userId ? { id: opcoes.userId } : null } });
    }),
    getSession: registrar("getSession", () => opcoes.sessaoPromise ??
      Promise.resolve({ data: { session: { user: { id: opcoes.usuarioDaSessao ?? opcoes.userId } } } })),
    criarUrlExplorar,
    lerExclusoesSalvas: registrar("lerExclusoes", opcoes.exclusoes ?? null),
    lerStorageUsuarioExplorar: registrar("ler", opcoes.storage ?? null),
    normalizarObra: registrar("normalizar", (obra, index, userId) => ({ ...obra, index, userId })),
    obterArquivoObraComBackup: registrar("backup", null),
    salvarBackupsArquivosObras: registrar("salvarBackups"),
    salvarJsonStorageUsuarioExplorar: registrar("salvarObras"),
    carregarObrasPublicadasSupabase: registrar("catalogo", () =>
      opcoes.catalogoPromise || Promise.resolve(opcoes.catalogo || {
        obras: [], pagina: null, falhaTemporaria: false,
      })),
    lerFiltrosCompartilhaveisExplorar: registrar("lerFiltros", (search) => {
      const params = new URLSearchParams(search);
      return {
        modoConteudo: params.get("tipo") === "autores" ? "autores" : "obras",
        categoriaSelecionada: (params.get("categoria") || "").trim(),
        busca: (params.get("busca") || "").trim(),
        filtroFormato: params.get("formato") || "todos",
        filtroTag: params.get("tag") || "",
        tagExcluida: params.get("tagExcluida") || "",
        statusEditorial: params.get("statusEditorial") || "",
        clima: params.get("clima") || "",
        palavrasMinimas: params.get("palavrasMinimas") ?? "",
        palavrasMaximas: params.get("palavrasMaximas") ?? "",
        notaMinima: params.has("notaMinima") ? Number(params.get("notaMinima")) : null,
        ordenacao: params.get("ordenacao") === "mais-recentes"
          ? "mais-recentes"
          : "relevancia",
      };
    }),
  };
  globalThis.__explorarInitialTest = deps;
  const props = { ...refs };
  for (const nome of [
    "IntervaloPalavras", "ModoConteudo", "CategoriaSelecionada", "Busca", "Ordenacao", "FiltroFormato", "FiltroTag", "TagExcluida", "GeneroExcluido", "StatusEditorial", "Clima", "NotaMinima", "UsuarioLogado", "ObrasLocais",
    "ProximoCursorCatalogo",
    "CatalogoTemMais", "ErroCatalogoExplorar", "DadosExplorarCarregados",
  ]) {
    props[`set${nome}`] = (valor) => {
      chamadas.push([`set${nome}`, valor]);
      estado[nome] = valor;
    };
  }
  modulo.useExplorarInitialLoad(props);
  const cleanup = deps.effect();
  return { chamadas, estado, refs, deps, cleanup };
}

test("URL inválida mantém texto e conclui carga sem disparar catálogo amplo",async t=>{
  const c=preparar(t,{query:"?palavrasMinimas=1e3"}); await aguardar();
  assert.deepEqual(c.estado.IntervaloPalavras,{minimo:"1e3",maximo:""});
  assert.equal(c.chamadas.filter(([n])=>n==="catalogo").length,0);
  assert.equal(c.estado.DadosExplorarCarregados,true);
});

test("intervalo compartilhado válido é consultado somente pelo hook paginado, nunca pela seleção ampla inicial",async t=>{
  const c=preparar(t,{query:"?palavrasMinimas=0&palavrasMaximas=100",userId:"A",storage:'[{"id":"local"}]'}); await aguardar();
  assert.deepEqual(c.estado.IntervaloPalavras,{minimo:"0",maximo:"100"});
  assert.equal(c.chamadas.filter(([n])=>n==="catalogo").length,0);
  assert.deepEqual(c.estado.ObrasLocais,[{id:"local",index:0,userId:"A"}]);
  assert.equal(c.estado.DadosExplorarCarregados,true);
});

test("corpo do efeito preserva o lifecycle da abertura e dos filtros", () => {
  const inicio = codigo.indexOf("  useEffect(() => {\n");
  const fim = codigo.indexOf("\n  }, []);", inicio) + "\n  }, []);".length;
  const efeito = codigo.slice(inicio, fim).replace(
    /    const \{[\s\S]*?\} = opcoesIniciaisRef\.current;\n\n/,
    "",
  );
  assert.equal(createHash("sha256").update(efeito).digest("hex"),
    "a7bac53b3b6031341d64d78dfbe815ad094f9df554c09a41e2c081a000ee6ae6");
  assert.match(pagina, /useExplorarInitialLoad\(\{/);
  assert.doesNotMatch(pagina, /async function carregarExplorar\(/);
  for (const nome of ["obrasCacheLocalRef", "usuarioIdExplorarRef", "setDadosExplorarCarregados",
    "setProximoCursorCatalogo", "setCatalogoTemMais"]) {
    assert.match(pagina, new RegExp(`\\b${nome}\\b`));
  }
  assert.match(pagina, /useExplorarAuthState\(\{/);
  assert.match(pagina, /useExplorarAuthorData\(\{/);
  assert.match(pagina, /useExplorarCatalogQuery\(\{/);
  assert.match(ler("../../app/explorar/hooks/use-explorar-catalog-query.ts"), /consultaCatalogoRef/);
  assert.doesNotMatch(codigo, /onAuthStateChange|carregarDadosAutores|consultaCatalogoRef/);
});

const exclusoes = { genero: "terror", tag: "gore", aplicarAoAbrir: true };

test("aplica as exclusões da conta confirmada antes da primeira consulta e mantém parâmetros sem filtro", async (t) => {
  const c = preparar(t, { userId: "A", query: "?utm_source=teste", exclusoes });
  await aguardar();
  assert.deepEqual(c.chamadas.filter(([nome]) => nome === "lerExclusoes"), [["lerExclusoes", "A"]]);
  assert.equal(c.estado.GeneroExcluido, "terror");
  assert.equal(c.estado.TagExcluida, "gore");
  assert.equal(window.location.search, "?utm_source=teste&generoExcluido=terror&tagExcluida=gore");
  assert.ok(!c.chamadas.some(([nome]) => nome === "catalogo"));
  assert.equal(c.estado.DadosExplorarCarregados, true);
});

test("uma troca de conta durante a abertura impede aplicar exclusões da conta anterior", async (t) => {
  const c = preparar(t, { userId: "A", usuarioDaSessao: "B", exclusoes });
  await aguardar();
  assert.equal(c.estado.GeneroExcluido, "");
  assert.equal(c.estado.TagExcluida, "");
  assert.equal(window.location.search, "");
  assert.ok(c.chamadas.some(([nome]) => nome === "catalogo"));
});

test("uma mudança na URL durante a abertura impede a aplicação automática", async (t) => {
  let resolverSessao;
  const sessaoPromise = new Promise((resolve) => { resolverSessao = resolve; });
  const c = preparar(t, { userId: "A", sessaoPromise, exclusoes });
  await aguardar();
  assert.ok(c.chamadas.some(([nome]) => nome === "getSession"));
  window.location.search = "?busca=farol";
  resolverSessao({ data: { session: { user: { id: "A" } } } });
  await aguardar();
  assert.equal(c.estado.GeneroExcluido, "");
  assert.equal(c.estado.TagExcluida, "");
  assert.equal(window.location.search, "?busca=farol");
});

test("visitante usa parâmetros da URL e não consulta coleções remotas", async (t) => {
  const c = preparar(t, { query: "?tipo=autores&categoria=%20Fic%C3%A7%C3%A3o%20&busca=ana&ordenacao=mais-recentes&formato=HQ&tag=acao" });
  await aguardar();
  assert.deepEqual(c.deps.deps, []);
  assert.equal(c.estado.ModoConteudo, "autores");
  assert.equal(c.estado.CategoriaSelecionada, "Ficção");
  assert.equal(c.estado.Busca, "ana");
  assert.equal(c.estado.Ordenacao, "mais-recentes");
  assert.equal(c.estado.FiltroFormato, "HQ");
  assert.equal(c.estado.FiltroTag, "acao");
  assert.equal(c.estado.UsuarioLogado, false);
  assert.equal(c.estado.ProximoCursorCatalogo, null);
  assert.equal(c.estado.CatalogoTemMais, false);
  assert.equal(c.estado.ErroCatalogoExplorar, null);
  assert.equal(c.estado.DadosExplorarCarregados, true);
  assert.equal(c.refs.usuarioIdExplorarRef.current, "");
  assert.deepEqual(c.chamadas.find(([nome]) => nome === "catalogo").slice(1), [[], ""]);
});

test("usuário restaura cache antes do catálogo", async (t) => {
  let resolverCatalogo;
  const catalogoPromise = new Promise((resolve) => { resolverCatalogo = resolve; });
  const c = preparar(t, {
    userId: "u1", storage: '[{"id":"local"}]',
    catalogoPromise,
  });
  await aguardar();
  const normalizada = [{ id: "local", index: 0, userId: "u1" }];
  assert.deepEqual(c.refs.obrasCacheLocalRef.current, normalizada);
  assert.equal(c.refs.usuarioIdExplorarRef.current, "u1");
  assert.deepEqual(c.estado.ObrasLocais, normalizada);
  assert.equal(c.estado.DadosExplorarCarregados, undefined);
  const ordem = c.chamadas.map(([nome]) => nome);
  assert.ok(ordem.indexOf("normalizar") < ordem.indexOf("salvarBackups"));
  assert.ok(ordem.indexOf("salvarBackups") < ordem.indexOf("catalogo"));
  assert.ok(ordem.indexOf("setObrasLocais") < ordem.indexOf("catalogo"));
  assert.deepEqual(c.chamadas.find(([nome]) => nome === "salvarObras"),
    ["salvarObras", "historietas-obras", "u1", normalizada]);
  const cursor = { id: "next" };
  resolverCatalogo({
    obras: [{ id: "remota" }],
    pagina: { proximoCursor: cursor, temMais: true },
    falhaTemporaria: false,
  });
  await aguardar();
  assert.deepEqual(c.estado.ObrasLocais, [{ id: "remota" }]);
  assert.deepEqual(c.estado.ProximoCursorCatalogo, cursor);
  assert.equal(c.estado.CatalogoTemMais, true);
  assert.equal(c.estado.ErroCatalogoExplorar, null);
  assert.equal(c.estado.DadosExplorarCarregados, true);
});

test("auth indisponível usa visitante; storage inválido cai no fallback e finaliza", async (t) => {
  const c = preparar(t, { erroAuth: true, storage: "{inválido" });
  await aguardar();
  assert.equal(c.estado.UsuarioLogado, false);
  assert.deepEqual(c.estado.ObrasLocais, []);
  assert.equal(c.estado.DadosExplorarCarregados, true);
  assert.ok(!c.chamadas.some(([nome]) => nome === "catalogo"));
});

test("falha de autenticação segue como visitante quando o storage está vazio", async (t) => {
  const c = preparar(t, { erroAuth: true });
  await aguardar();
  assert.equal(c.estado.UsuarioLogado, false);
  assert.equal(c.refs.usuarioIdExplorarRef.current, "");
  assert.deepEqual(c.chamadas.find(([nome]) => nome === "catalogo").slice(1), [[], ""]);
  assert.equal(c.estado.DadosExplorarCarregados, true);
});

test("falha remota preserva cache disponível e finaliza com indisponibilidade", async (t) => {
  const c = preparar(t, {
    userId: "u",
    storage: '[{"id":"local"}]',
    catalogoPromise: Promise.reject(new Error("remoto")),
  });
  await aguardar();
  assert.deepEqual(c.estado.ObrasLocais, [{ id: "local", index: 0, userId: "u" }]);
  assert.equal(c.estado.ErroCatalogoExplorar, "consulta");
  assert.equal(c.estado.DadosExplorarCarregados, true);
});

test("falha temporária sem cache não vira estado vazio normal", async (t) => {
  const c = preparar(t, {
    catalogo: { obras: [], pagina: null, falhaTemporaria: true },
  });
  await aguardar();
  assert.deepEqual(c.estado.ObrasLocais, []);
  assert.equal(c.estado.ErroCatalogoExplorar, "consulta");
  assert.equal(c.estado.DadosExplorarCarregados, true);
});

test("cleanup impede atualizações posteriores sem cancelar a sequência existente", async (t) => {
  let resolverCatalogo;
  const catalogoPromise = new Promise((resolve) => { resolverCatalogo = resolve; });
  const c = preparar(t, { userId: "u", catalogoPromise });
  await aguardar();
  c.cleanup();
  const estadoAnterior = { ...c.estado };
  resolverCatalogo({ obras: [{ id: "remota" }], pagina: null, falhaTemporaria: false });
  await aguardar();
  assert.deepEqual(c.estado, estadoAnterior);
  assert.ok(c.chamadas.some(([nome]) => nome === "catalogo"));
  assert.equal(c.estado.DadosExplorarCarregados, undefined);
});
