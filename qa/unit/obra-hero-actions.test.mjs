import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const acoesHero = readFileSync(
  new URL(
    "../../app/obra/[slug]/components/obra-hero-actions.tsx",
    import.meta.url,
  ),
  "utf8",
);
const paginaObra = readFileSync(
  new URL("../../app/obra/[slug]/ObraDinamicaClient.tsx", import.meta.url),
  "utf8",
);
const interacoesObra = readFileSync(
  new URL(
    "../../app/obra/[slug]/hooks/use-obra-work-interactions.ts",
    import.meta.url,
  ),
  "utf8",
);

test("acoes do hero preservam props e estilos responsivos sem CTA de leitura", () => {
  for (const trecho of [
    "isDesktop: boolean;",
    "seguindo: boolean;",
    "acoesAbertas: boolean;",
    "onAlternarSeguir: () => void | Promise<void>;",
    "onAlternarAcoes: () => void;",
    "style={isDesktop ? desktopHeroActionsStyle : heroActionsStyle}",
  ]) {
    assert.ok(acoesHero.includes(trecho), trecho);
  }
});

test("acoes do hero nao incluem atalho de leitura", () => {
  assert.doesNotMatch(acoesHero, /<Link|href=|leituraHref/);
});

test("acoes do hero preservam seguir, estilos na ordem atual e menu acessivel", () => {
  const indiceDesktop = acoesHero.search(/isDesktop\s+\? seguindo/);
  const indiceSeguindoDesktop = acoesHero.indexOf(
    "? desktopFollowedButtonStyle",
  );
  const indiceSecundarioDesktop = acoesHero.indexOf(
    ": desktopSecondaryFollowButtonStyle",
  );
  const indiceSeguindoMobile = acoesHero.indexOf("? followedButtonStyle");
  const indiceSecundarioMobile = acoesHero.indexOf(": secondaryButtonStyle");

  assert.ok(acoesHero.includes('type="button"'));
  assert.ok(acoesHero.includes("onClick={onAlternarSeguir}"));
  assert.ok(indiceDesktop >= 0);
  assert.ok(indiceSeguindoDesktop > indiceDesktop);
  assert.ok(indiceSecundarioDesktop > indiceSeguindoDesktop);
  assert.ok(indiceSeguindoMobile > indiceSecundarioDesktop);
  assert.ok(indiceSecundarioMobile > indiceSeguindoMobile);
  assert.ok(acoesHero.includes('{seguindo ? "✓ Seguindo" : "Seguir obra"}'));
  assert.ok(acoesHero.includes("onClick={onAlternarAcoes}"));
  assert.ok(
    acoesHero.includes(
      "style={isDesktop ? desktopObraAddButtonStyle : obraAddButtonStyle}",
    ),
  );
  assert.ok(acoesHero.includes('aria-label="Abrir ações da obra"'));
  assert.ok(acoesHero.includes("aria-expanded={acoesAbertas}"));
  assert.ok(acoesHero.includes('aria-haspopup="dialog"'));
  assert.match(acoesHero, />\s*\+\s*<\/button>/);
});

test("cliente preserva hooks e callbacks do hero", () => {
  for (const trecho of [
    "const [obraSeguida, setObraSeguida]",
    'import { useObraWorkInteractions } from "./hooks/use-obra-work-interactions"',
    "} = useObraWorkInteractions({",
    'import { useObraActionsSheet } from "./hooks/use-obra-actions-sheet"',
    "} = useObraActionsSheet();",
    "<ObraHeroActions",
    "seguindo={obraSeguida}",
    "acoesAbertas={acoesObraAbertas}",
    "onAlternarSeguir={alternarSeguirObra}",
    "onAlternarAcoes={alternarAcoesObra}",
  ]) {
    assert.ok(paginaObra.includes(trecho), trecho);
  }

  assert.match(interacoesObra, /async function alternarSeguirObra\(\)/);
  assert.match(interacoesObra, /criarGuardIdentidadeAcao\(identidadeAcao\)/);
  assert.doesNotMatch(paginaObra, /async function alternarSeguirObra\(\)/);
});
