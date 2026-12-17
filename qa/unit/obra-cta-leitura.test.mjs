import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = path => readFileSync(new URL("../../app/obra/[slug]/" + path, import.meta.url), "utf8");
const pagina = read("ObraDinamicaClient.tsx");
const capa = read("components/obra-hero-cover.tsx");
const acoes = read("components/obra-hero-actions.tsx");
const capitulos = read("components/obra-chapters-section.tsx");

test("destaque da obra nao renderiza um atalho de leitura nem o estado editorial", () => {
  const hero = pagina.slice(pagina.indexOf("<ObraHeroCover"), pagina.indexOf("{urlDownloadPiloto"));
  assert.match(hero, /<ObraHeroActions/);
  assert.doesNotMatch(hero, /leituraHref|ariaLabelCapaObra|statusEditorial|textosStatusEditorial/);
  assert.doesNotMatch(capa, /<Link|href=/);
  assert.doesNotMatch(acoes, /<Link|href=/);
});

test("lista de capitulos continua presente no corpo da obra", () => {
  assert.match(pagina, /<ObraChaptersSection/);
  assert.match(capitulos, /href=/);
});
