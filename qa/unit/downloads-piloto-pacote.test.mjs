import assert from "node:assert/strict";
import test from "node:test";
import {
  LIMITE_DOWNLOAD_BYTES,
  responderPacoteDownload,
} from "../../lib/server/downloads-piloto-pacote.mjs";

const conta = { usuarioId: "conta-teste", cookie: "sessao-teste" };
const headers = { "Cache-Control": "private, no-store" };

function obraNoLimite() {
  const obra = {
    id: "obra-teste",
    titulo: "Maré de verão",
    capitulos: [{ id: "capitulo-teste", titulo: "Amanhã", texto: '"Olá"\n🌊' }],
  };
  const bytesIniciais = Buffer.byteLength(JSON.stringify({ estado: "completo", conta, obra }));
  obra.capitulos[0].texto += "x".repeat(LIMITE_DOWNLOAD_BYTES - bytesIniciais);
  return obra;
}

test("aceita exatamente 4 MB no JSON completo em UTF-8", async () => {
  assert.equal(LIMITE_DOWNLOAD_BYTES, 4_000_000);
  const obra = obraNoLimite();
  const resposta = responderPacoteDownload(conta, obra, headers);

  assert.equal(resposta.status, 200);
  assert.equal(resposta.headers.get("Cache-Control"), headers["Cache-Control"]);
  assert.equal(resposta.headers.get("Content-Type"), "application/json");
  const corpo = await resposta.text();
  assert.equal(Buffer.byteLength(corpo), 4_000_000);
  assert.deepEqual(JSON.parse(corpo), { estado: "completo", conta, obra });
});

test("recusa 4 MB mais um byte, inclusive quando o excesso vem do título", async () => {
  const obra = obraNoLimite();
  obra.titulo += "!";
  const resposta = responderPacoteDownload(conta, obra, headers);

  assert.equal(resposta.status, 413);
  assert.equal(resposta.headers.get("Cache-Control"), headers["Cache-Control"]);
  assert.deepEqual(await resposta.json(), { estado: "limite_excedido", conta, limiteBytes: 4_000_000 });
});
