import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadApplicationModule as load } from "../helpers/load-application-module.mjs";

const base = "app/obra/[slug]/";
const { avisoAceiteObra, faltaAceiteObra } = load(base + "lib/obra-aceite.ts");
const pendente = { message: "ACEITE_TERMOS_PUBLICACAO_OBRIGATORIO" };
const noop = () => {};

function renderHook(useActions, props) {
  let actions;
  function Probe() {
    actions = useActions(props);
    return null;
  }
  renderToStaticMarkup(React.createElement(Probe));
  return actions;
}
const acao = {
  obra: { id: "10000000-0000-4000-8000-000000000010" },
  obterIdentidadeLogadaParaAcao: async () => ({ usuarioId: "leitor" }),
  criarGuardIdentidadeAcao: () => () => true,
};
const mocks = { "../../../../lib/utils": { idObraSupabaseValido: () => true } };

test("apenas o erro de aceite obrigatório aciona o aviso", () => {
  assert.equal(faltaAceiteObra(pendente), true);
  for (const erro of [null, {}, "erro", { message: "timeout" }]) {
    assert.equal(faltaAceiteObra(erro), false);
  }
});

test("comentário preserva rascunho e resposta até o envio autorizado", async () => {
  let erro = pendente;
  let texto = "Comentário de teste";
  let status = "";
  let resposta = { comentarioPaiId: "pai" };
  let comentarios = [];
  const { useObraCommentMutations } = load(base + "hooks/use-obra-comment-mutations.ts", {
    ...mocks,
    "../../../../lib/historietasCommentModeration": {},
    "../lib/obra-comment-utils": { criarComentarioObraId: () => "temporario" },
    "../lib/obra-local-comment-storage-utils": { salvarComentariosObraLocais: noop },
    "../lib/obra-public-profile-resolver": { carregarPerfilPublicoObra: async () => null },
    "../lib/obra-supabase-comment-normalizer": { normalizarComentariosObraSupabase: async rows => rows },
    "../lib/obra-supabase-comment-like-persistence": {},
    "../lib/obra-supabase-comment-persistence": {
      inserirComentarioObraSupabase: async () => ({ error: erro, data: erro ? null : { id: "salvo", comentarioPaiId: "pai" } }),
    },
  });
  const enviar = () => renderHook(useObraCommentMutations, {
    ...acao, comentarioTexto: texto, respostaComentario: resposta, comentariosObra: comentarios,
    garantirRespostaVisivel: noop, setComentarioEnviando: noop, setTotalComentariosObra: noop,
    setComentarioStatus: v => { status = v; },
    setComentarioTexto: v => { texto = v; },
    setRespostaComentario: v => { resposta = v; },
    setComentariosObra: fn => { comentarios = fn(comentarios); },
  }).enviarComentarioObra({ preventDefault: noop });
  await enviar();
  assert.equal(status, avisoAceiteObra);
  assert.equal(texto, "Comentário de teste");
  assert.equal(resposta.comentarioPaiId, "pai");
  assert.deepEqual(comentarios, []);
  erro = null;
  await enviar();
  assert.equal(status, "");
  assert.equal(texto, "");
  assert.deepEqual(comentarios.map(c => c.id), ["salvo"]);
});

test("avaliação recusada mantém nota anterior e distingue falha genérica", async t => {
  t.mock.method(console, "warn", noop);
  for (const erro of [pendente, new Error("timeout")]) {
    let mensagem, nota;
    const { useObraRatingLifecycle } = load(base + "hooks/use-obra-rating-lifecycle.ts", {
      ...mocks,
      react: React,
      "../lib/obra-supabase-diary-activity-persistence": {},
      "../lib/obra-local-rating-storage-utils": { salvarAvaliacaoLocal: noop },
      "../lib/obra-supabase-rating-loader": {},
      "../lib/obra-supabase-rating-persistence": { salvarAvaliacaoRemotaObra: async () => { throw erro; } },
    });
    await renderHook(useObraRatingLifecycle, {
      ...acao, avaliacaoObra: { minhaNota: 2, total: 1, media: 2 },
      setMensagemAcao: v => { mensagem = v; },
      setAvaliacaoObra: v => { nota = v; },
    }).avaliarObra(4);
    assert.equal(nota.minhaNota, 2);
    assert.equal(nota.salvando, false);
    assert.equal(mensagem, erro === pendente ? avisoAceiteObra : "Não foi possível salvar a avaliação agora.");
  }
});
