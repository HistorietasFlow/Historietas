import assert from "node:assert/strict";
import test from "node:test";
import { loadApplicationModule } from "../helpers/load-application-module.mjs";

const { criarItemAtividadeDiarioPerfil } = loadApplicationModule(
  "app/perfil-autor/lib/profile-diary-item-utils.ts",
);
const { mesclarDiarioPerfilComLocal } = loadApplicationModule(
  "app/perfil-autor/lib/profile-diary-merge-utils.ts",
);

function atividades(tipos) {
  const obra = { id: "obra", titulo: "Farol", slug: "farol" };
  const itens = tipos.map((tipo) =>
    criarItemAtividadeDiarioPerfil(
      { tipo, id: tipo, obra_id: obra.id, visibilidade: "publico" },
      new Map([[obra.id, obra]]),
      new Map(),
    ),
  );
  const diario = {
    lendoAgora: [], queroLer: [], favoritas: [], concluidas: [],
    avaliacoes: [], reviews: [], atividades: itens,
  };
  return mesclarDiarioPerfilComLocal(diario, diario).atividades;
}

test("o Diário sem evento de obra continua exibindo apenas o capítulo", () => {
  const itens = atividades(["publicou_capitulo"]);
  assert.deepEqual(itens.map((item) => item.descricao), ["Publicou um capítulo."]);
});

test("a publicação da obra e a do capítulo ficam separadas e sem duplicatas", () => {
  const itens = atividades(["publicou_obra", "publicou_capitulo"]);
  assert.deepEqual(itens.map((item) => item.descricao).sort(), [
    "Publicou um capítulo.",
    "Publicou uma nova obra",
  ]);
  assert(itens.every((item) => item.href === "/obra/farol"));
});
