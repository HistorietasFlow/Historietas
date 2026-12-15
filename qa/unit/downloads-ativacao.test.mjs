import assert from "node:assert/strict";
import test from "node:test";
import { loadApplicationModule } from "../helpers/load-application-module.mjs";

const producao = "https://drqqgfxrchnymetmpabd.supabase.co";
const local = "http://127.0.0.1:54321";
const configProducao = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_REF: "main",
  NEXT_PUBLIC_SUPABASE_URL: producao,
  HISTORIETAS_DOWNLOADS_PRODUCAO: "1",
};

function carregarConfig(t, variaveis) {
  const chaves = {
    VERCEL: undefined,
    VERCEL_ENV: undefined,
    VERCEL_GIT_COMMIT_REF: undefined,
    NEXT_PUBLIC_SUPABASE_URL: undefined,
    NEXT_PUBLIC_HISTORIETAS_DOWNLOADS_LOCAL: undefined,
    HISTORIETAS_DOWNLOADS_PRODUCAO: undefined,
    HISTORIETAS_DOWNLOADS_BUILD: undefined,
    ...variaveis,
  };
  const anteriores = Object.keys(chaves).map(chave => [chave, process.env[chave]]);
  t.after(() => {
    for (const [chave, valor] of anteriores) {
      if (valor === undefined) delete process.env[chave];
      else process.env[chave] = valor;
    }
  });
  for (const [chave, valor] of Object.entries(chaves)) {
    if (valor === undefined) delete process.env[chave];
    else process.env[chave] = valor;
  }
  return loadApplicationModule("next.config.ts", {
    "@sentry/nextjs/config": { withSentryConfig: config => config },
  }).default;
}

for (const [nome, variaveis, esperado] of [
  ["configuração padrão", {}, false],
  ["piloto em loopback", { NEXT_PUBLIC_HISTORIETAS_DOWNLOADS_LOCAL: "1", NEXT_PUBLIC_SUPABASE_URL: local }, true],
  ["flag local com banco hospedado", { NEXT_PUBLIC_HISTORIETAS_DOWNLOADS_LOCAL: "1", NEXT_PUBLIC_SUPABASE_URL: producao }, false],
  ["flag local na Vercel", { VERCEL: "1", NEXT_PUBLIC_HISTORIETAS_DOWNLOADS_LOCAL: "1", NEXT_PUBLIC_SUPABASE_URL: local }, false],
  ["main de produção com opt-in e banco correto", configProducao, true],
  ["main na Vercel sem opt-in", { ...configProducao, HISTORIETAS_DOWNLOADS_PRODUCAO: "0" }, false],
  ["preview com flag de produção", { ...configProducao, VERCEL_ENV: "preview" }, false],
  ["outra branch no ambiente de produção", { ...configProducao, VERCEL_GIT_COMMIT_REF: "outro" }, false],
  ["main de produção com outro projeto Supabase", { ...configProducao, NEXT_PUBLIC_SUPABASE_URL: "https://outro.supabase.co" }, false],
  ["flag de produção fora da Vercel", { ...configProducao, VERCEL: undefined }, false],
  ["variável derivada injetada sem autorização", { HISTORIETAS_DOWNLOADS_BUILD: "1" }, false],
]) {
  test(nome, async t => {
    const config = carregarConfig(t, variaveis);
    assert.equal(config.env.HISTORIETAS_DOWNLOADS_BUILD, esperado ? "1" : "0");
    process.env.HISTORIETAS_DOWNLOADS_BUILD = config.env.HISTORIETAS_DOWNLOADS_BUILD;
    assert.equal(loadApplicationModule("lib/downloads-piloto.ts").downloadsAtivos, esperado);
    assert.deepEqual(await config.rewrites?.(), esperado
      ? [{ source: "/downloads", destination: "/downloads-offline/index.html" }]
      : undefined);
  });
}
