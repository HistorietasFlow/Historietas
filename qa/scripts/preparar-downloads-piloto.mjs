import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import "../env.mjs";

const { SUPABASE_TEST_URL: url, SUPABASE_TEST_PUBLIC_KEY: chave, SUPABASE_TEST_SECRET_KEY: segredo } = process.env;
const origem = new URL(url);
assert.ok(origem.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(origem.hostname),
  "Este piloto exige um Supabase local descartável.");
assert.ok(chave && segredo && !process.env.VERCEL);
assert.ok(process.argv[2], "Informe o diretório local descartável para criar as fixtures.");
const pasta = resolve(process.argv[2]);
const permissoes = resolve(pasta, "permissoes-downloads.json");

const cliente = key => createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
const admin = cliente(segredo);

async function obter(operacao) {
  const { data, error } = await operacao;
  assert.ifError(error);
  return data;
}

async function criarConta(letra, tipo) {
  const email = `downloads-${letra.toLowerCase()}@historietas.test`;
  const senha = randomBytes(24).toString("base64url");
  const nome = `Conta ${letra}`;
  const { user } = await obter(admin.auth.admin.createUser({
    email, password: senha, email_confirm: true, user_metadata: { name: nome, nome },
  }));
  const sessao = cliente(chave);
  await obter(sessao.auth.signInWithPassword({ email, password: senha }));
  await obter(sessao.from("profiles").insert({
    id: user.id, user_id: user.id, nome, username: `downloads-${letra.toLowerCase()}`, tipo,
  }));
  return { email, senha, id: user.id, sessao, nome };
}

const autor = await criarConta("A", "autor");
const leitor = await criarConta("B", "leitor");

await obter(autor.sessao.rpc("aceitar_termos_publicacao", {
  p_termos_versao: "2026-08-05", p_diretrizes_versao: "2026-08-05", p_politica_versao: "2026-08-05",
}));

async function criarObra(slug, titulo, formato, publicada) {
  const id = randomUUID();
  const data = new Date().toISOString();
  await obter(autor.sessao.from("obras").insert({
    id, user_id: autor.id, titulo, autor: autor.nome, genero: "Fantasia", formato,
    classificacao_indicativa: "Livre", sinopse: "Obra fictícia do piloto de leitura offline.",
    publicado: false, slug, link: `/obra/${slug}`, criada_em: data, atualizado_em: data,
  }));
  const capitulos = [
    { titulo: "Capítulo 1 — Farol", texto: `O farol ilumina a baía.\n\n${"A tripulação anotou a posição das estrelas.\n\n".repeat(120)}` },
    { titulo: "Capítulo 2 — Travessia", texto: "A travessia começou antes do amanhecer." },
    { titulo: "Capítulo 3 — Rascunho", texto: "MARCADOR PRIVADO DO CAPÍTULO" },
  ];
  await obter(autor.sessao.from("capitulos").insert(capitulos.map((capitulo, indice) => ({
    ...capitulo, id: randomUUID(), obra_id: id, user_id: autor.id, ordem: indice + 1,
    publicado: indice < 2, criado_em: data, atualizado_em: data,
  }))));
  if (publicada) await obter(autor.sessao.from("obras").update({ publicado: true }).eq("id", id));
  return { slug, id, autorId: autor.id };
}

const publica = await criarObra("farol-piloto", "O farol do piloto", "Conto", true);
const semPermissao = await criarObra("sem-permissao-piloto", "A ilha reservada", "Conto", true);
const privada = await criarObra("privada-piloto", "O manuscrito privado", "Conto", false);
const hq = await criarObra("hq-piloto", "HQ do piloto", "HQ", true);
const par = [publica, privada, hq].map(({ id, autorId }) => ({ obraId: id, autorId }));
await writeFile(permissoes, JSON.stringify(par), { mode: 0o600, flag: "wx" });

const chaves = {
  NEXT_PUBLIC_HISTORIETAS_DOWNLOADS_LOCAL: "1",
  HISTORIETAS_DOWNLOADS_PERMISSOES_LOCAL: permissoes,
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: chave,
  E2E_DOWNLOADS_OBRA: publica.id,
  E2E_DOWNLOADS_SEM_PERMISSAO: semPermissao.id,
  E2E_DOWNLOADS_A_EMAIL: autor.email,
  E2E_DOWNLOADS_A_SENHA: autor.senha,
  E2E_DOWNLOADS_B_EMAIL: leitor.email,
  E2E_DOWNLOADS_B_SENHA: leitor.senha,
};
await writeFile(resolve(pasta, "downloads-piloto.env"),
  Object.entries(chaves).map(([key, value]) => `${key}=${value}`).join("\n") + "\n", { mode: 0o600, flag: "wx" });
console.log("Preparadas duas contas fictícias e quatro obras descartáveis.");
