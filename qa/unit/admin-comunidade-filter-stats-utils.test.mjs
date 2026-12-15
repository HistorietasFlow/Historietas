import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadApplicationModule } from "../helpers/load-application-module.mjs";

const filterSource = readFileSync(
  new URL(
    "../../app/admin/comunidade/lib/admin-comunidade-filter-utils.ts",
    import.meta.url,
  ),
  "utf8",
);
const statsSource = readFileSync(
  new URL(
    "../../app/admin/comunidade/lib/admin-comunidade-stats-utils.ts",
    import.meta.url,
  ),
  "utf8",
);
const pageSource = readFileSync(
  new URL("../../app/admin/comunidade/page.tsx", import.meta.url),
  "utf8",
);
const moderationFiltersHookSource = readFileSync(
  new URL(
    "../../app/admin/comunidade/hooks/use-admin-comunidade-moderation-filters.ts",
    import.meta.url,
  ),
  "utf8",
);

const filterUtils = loadApplicationModule("app/admin/comunidade/lib/admin-comunidade-filter-utils.ts");
const statsUtils = loadApplicationModule("app/admin/comunidade/lib/admin-comunidade-stats-utils.ts");

function criarDenuncia(overrides = {}) {
  return {
    id: "denuncia-base",
    arquivada: false,
    status: "pendente",
    motivo: "spam",
    detalhe: "detalhe comum",
    denuncianteNome: "Denunciante",
    alvoTipo: "post",
    alvoResumo: "Resumo comum",
    alvoAutor: "Autor",
    alvoAutorId: "autor-id",
    alvoPostId: "post-id",
    alvoCategoria: "",
    alvoTipoPublicacao: "",
    alvoTemSpoiler: false,
    alvoObra: "",
    alvoCapituloTitulo: "",
    alvoCapituloId: "",
    alvoObraId: "",
    alvoObraSlug: "",
    alvoPerfilUserId: "",
    alvoAnotacaoId: "",
    ...overrides,
  };
}

function criarDenunciaPerfil(overrides = {}) {
  return {
    id: "perfil-base",
    status: "pendente",
    motivo: "spam",
    descricao: "descrição comum",
    denuncianteNome: "Denunciante",
    denunciadoNome: "Denunciado",
    denunciadoId: "denunciado-id",
    perfilUrl: "/perfil-autor?userId=denunciado-id",
    ...overrides,
  };
}

test("Comentários combina as quatro origens com motivo, status e busca", () => {
  const comentarios = ["comentario", "comentario_obra", "comentario_capitulo", "comentario_diario"];
  const denuncias = [
    ...comentarios.map((alvoTipo) => criarDenuncia({ id: alvoTipo, alvoTipo, motivo: "Spam", detalhe: "Sinal único" })),
    criarDenuncia({ id: "post", motivo: "Spam", detalhe: "Sinal único" }),
    criarDenuncia({ id: "outro-motivo", alvoTipo: "comentario", motivo: "Outro" }),
    criarDenuncia({ id: "resolvida", alvoTipo: "comentario", status: "resolvida" }),
    criarDenuncia({ id: "arquivada", alvoTipo: "comentario_diario", arquivada: true }),
  ];

  assert.deepEqual(
    filterUtils.filtrarDenunciasModeracao(denuncias, "pendente", "sinal unico", "comentarios", "spam").map(({id}) => id),
    comentarios,
  );
  assert.deepEqual(
    filterUtils.filtrarDenunciasModeracao(denuncias, "arquivadas", "", "comentarios", "spam").map(({id}) => id),
    ["arquivada"],
  );
});

test("motivos disponíveis seguem os tipos e códigos que o painel recebe", () => {
  const motivos = (tipo) => new Map(filterUtils.obterMotivosFiltroDenuncia(tipo));
  assert.equal(motivos("perfil").get("perfil_falso"), "Perfil falso");
  assert.equal(motivos("todos").get("spam"), "Spam");
  assert.ok(motivos("todos").has("perfil_falso"));
  for (const tipo of ["post", "comentarios", "diario_anotacao"]) {
    assert.ok(motivos(tipo).has("spam"));
    assert.ok(!motivos(tipo).has("plagio_direitos_autorais"));
    assert.ok(!motivos(tipo).has("perfil_falso"));
  }
  for (const tipo of ["obra", "capitulo"]) assert.ok(motivos(tipo).has("plagio_direitos_autorais"));

  const perfis = [criarDenunciaPerfil({ id: "falso", motivo: "perfil_falso" }), criarDenunciaPerfil()];
  assert.deepEqual(
    filterUtils.filtrarDenunciasPerfisModeracao(perfis, "todas", "", "perfil", "perfil_falso").map(({id}) => id),
    ["falso"],
  );
  assert.deepEqual(filterUtils.filtrarDenunciasPerfisModeracao(perfis, "todas", "", "comentarios", "spam"), []);
  assert.deepEqual(filterUtils.filtrarDenunciasPerfisModeracao(perfis, "arquivadas", "", "perfil", "perfil_falso"), []);
  assert.deepEqual(filterUtils.filtrarDenunciasModeracao([criarDenuncia()], "todas", "", "perfil"), []);
});

test("filtros de denúncias preservam status, arquivamento e busca normalizada", () => {
  const denuncias = [
    criarDenuncia({ id: "pendente", status: "pendente", motivo: "Motivo Ácido" }),
    criarDenuncia({ id: "analise", status: "em_analise" }),
    criarDenuncia({ id: "resolvida", status: "resolvida" }),
    criarDenuncia({ id: "rejeitada", status: "rejeitada" }),
    criarDenuncia({ id: "arquivada", arquivada: true, detalhe: "ocultada" }),
  ];
  const antes = structuredClone(denuncias);

  assert.deepEqual(
    filterUtils.obterDenunciasAtivas(denuncias).map(({ id }) => id),
    ["pendente", "analise", "resolvida", "rejeitada"],
  );
  assert.deepEqual(
    filterUtils.filtrarDenunciasModeracao(denuncias, "todas", "").map(({ id }) => id),
    ["pendente", "analise", "resolvida", "rejeitada"],
  );

  for (const status of ["pendente", "em_analise", "resolvida", "rejeitada"]) {
    assert.deepEqual(
      filterUtils
        .filtrarDenunciasModeracao(denuncias, status, "")
        .map(({ status: resultado }) => resultado),
      [status],
    );
  }

  assert.deepEqual(
    filterUtils
      .filtrarDenunciasModeracao(denuncias, "arquivadas", "")
      .map(({ id }) => id),
    ["arquivada"],
  );
  assert.deepEqual(
    filterUtils
      .filtrarDenunciasModeracao(denuncias, "todas", "motivo acido")
      .map(({ id }) => id),
    ["pendente"],
  );
  assert.deepEqual(denuncias, antes);
});

test("busca de denúncias preserva todos os campos pesquisáveis", () => {
  const campos = {
    motivo: "motivo-unico",
    detalhe: "detalhe-unico",
    denuncianteNome: "denunciante-unico",
    alvoTipo: "tipo-unico",
    alvoResumo: "resumo-unico",
    alvoAutor: "autor-unico",
    alvoAutorId: "autor-id-unico",
    alvoPostId: "post-id-unico",
    alvoCategoria: "categoria-unica",
    alvoTipoPublicacao: "publicacao-unica",
    alvoObra: "obra-unica",
    alvoCapituloTitulo: "capítulo-unico",
    alvoCapituloId: "capitulo-id-unico",
    alvoObraId: "obra-id-unico",
    alvoObraSlug: "obra-slug-unico",
    alvoPerfilUserId: "perfil-id-unico",
    alvoAnotacaoId: "anotacao-id-unico",
  };
  const denuncia = criarDenuncia({
    ...campos,
    alvoTemSpoiler: true,
  });

  for (const busca of [
    ...Object.values(campos),
    "spoiler",
    "contem",
    "capitulo-unico",
  ]) {
    assert.equal(
      filterUtils.filtrarDenunciasModeracao([denuncia], "todas", busca).length,
      1,
      busca,
    );
  }

  assert.equal(
    filterUtils
      .filtrarDenunciasModeracao(
        [criarDenuncia({ arquivada: true })],
        "arquivadas",
        "ocultada painel",
      )
      .length,
    1,
  );
});

test("filtros de perfis preservam mapeamento de status, busca e imutabilidade", () => {
  const denunciasPerfis = [
    criarDenunciaPerfil({ id: "pendente", status: "pendente" }),
    criarDenunciaPerfil({ id: "analisada", status: "analisada" }),
    criarDenunciaPerfil({ id: "resolvida", status: "resolvida" }),
    criarDenunciaPerfil({
      id: "ignorada",
      status: "ignorada",
      motivo: "ofensivo",
    }),
  ];
  const antes = structuredClone(denunciasPerfis);
  const mapeamentos = {
    pendente: "pendente",
    em_analise: "analisada",
    resolvida: "resolvida",
    rejeitada: "ignorada",
  };

  for (const [filtro, status] of Object.entries(mapeamentos)) {
    assert.deepEqual(
      filterUtils
        .filtrarDenunciasPerfisModeracao(denunciasPerfis, filtro, "")
        .map(({ status: resultado }) => resultado),
      [status],
    );
  }

  assert.deepEqual(
    filterUtils.filtrarDenunciasPerfisModeracao(denunciasPerfis, "arquivadas", ""),
    [],
  );
  assert.equal(
    filterUtils
      .filtrarDenunciasPerfisModeracao(
        denunciasPerfis,
        "todas",
        "conteúdo ofensivo",
      )
      .length,
    1,
  );
  assert.equal(
    filterUtils
      .filtrarDenunciasPerfisModeracao(
        denunciasPerfis,
        "todas",
        "perfil usuario denuncia",
      )
      .length,
    4,
  );
  assert.deepEqual(denunciasPerfis, antes);
});

test("totais de moderação preservam os cinco contadores sem mutar entradas", () => {
  const denunciasAtivas = [
    criarDenuncia({ status: "pendente" }),
    criarDenuncia({ status: "pendente" }),
    criarDenuncia({ status: "em_analise" }),
    criarDenuncia({ status: "resolvida" }),
    criarDenuncia({ status: "rejeitada" }),
  ];
  const denunciasPerfis = [
    criarDenunciaPerfil({ status: "pendente" }),
    criarDenunciaPerfil({ status: "analisada" }),
    criarDenunciaPerfil({ status: "pendente" }),
  ];
  const antes = structuredClone({ denunciasAtivas, denunciasPerfis });

  assert.deepEqual(
    statsUtils.calcularTotaisModeracao(denunciasAtivas, denunciasPerfis),
    {
      totalPendentes: 2,
      totalEmAnalise: 1,
      totalResolvidas: 1,
      totalRejeitadas: 1,
      totalPerfisPendentes: 2,
    },
  );
  assert.deepEqual({ denunciasAtivas, denunciasPerfis }, antes);
});

test("Admin Comunidade preserva useMemo e delega filtros e totais", () => {
  assert.match(
    pageSource,
    /const denunciasAtivas = useMemo\(\s*\(\) => obterDenunciasAtivas\(denuncias\),\s*\[denuncias\]/,
  );
  assert.match(
    pageSource,
    /useAdminComunidadeModerationFilters\(\{\s*denuncias:.*denuncias,\s*denunciasPerfis:.*denunciasPerfis,\s*statusFiltro,\s*setStatusFiltro,\s*setMenuDenunciaAbertoId,\s*\}\)/,
  );
  assert.match(
    pageSource,
    /calcularTotaisModeracao\(denunciasAtivas, denunciasPerfis\)/,
  );
  assert.doesNotMatch(pageSource, /normalizarTexto\(busca\)/);
  assert.doesNotMatch(
    pageSource,
    /denunciasAtivas\.filter\(\s*\(denuncia\) => denuncia\.status ===/,
  );
  assert.doesNotMatch(
    pageSource,
    /denunciasPerfis\.filter\(\s*\(denuncia\) => denuncia\.status ===/,
  );
  assert.match(
    moderationFiltersHookSource,
    /const denunciasFiltradas = useMemo\(\s*\(\) => filtrarDenunciasModeracao\(denuncias, statusFiltro, busca, tipoFiltro, motivoFiltro\),\s*\[busca, denuncias, motivoFiltro, statusFiltro, tipoFiltro\]/,
  );
  assert.match(
    moderationFiltersHookSource,
    /const denunciasPerfisFiltradas = useMemo\([\s\S]*?filtrarDenunciasPerfisModeracao\([\s\S]*?\[busca, denunciasPerfis, motivoFiltro, statusFiltro, tipoFiltro\]/,
  );

  for (const source of [filterSource, statsSource]) {
    assert.doesNotMatch(
      source,
      /useState|useEffect|useMemo|supabase|localStorage|router|(?:^|\n)\s*<(?:[A-Z][A-Za-z0-9]*|[a-z][a-z0-9-]*)(?:\s|\/?>)/,
    );
  }
});
