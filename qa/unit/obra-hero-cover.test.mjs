import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const capaHero = readFileSync(
  new URL(
    "../../app/obra/[slug]/components/obra-hero-cover.tsx",
    import.meta.url,
  ),
  "utf8",
);
const paginaObra = readFileSync(
  new URL("../../app/obra/[slug]/ObraDinamicaClient.tsx", import.meta.url),
  "utf8",
);

test("capa do hero preserva arte e acessibilidade, sem link", () => {
  for (const trecho of [
    "isDesktop: boolean;",
    "capa: string;",
    "capaOtimizada: boolean;",
    "iniciais: string;",
    "style={isDesktop ? desktopHeroCoverLinkStyle : heroCoverLinkStyle}",
    "style={isDesktop ? desktopCoverArtStyle : coverArtStyle}",
    'aria-hidden="true"',
    "{capa ? (",
    "<Image",
    "src={capa}",
    'alt=""',
    "fill",
    'sizes="(min-width: 1300px) 650px, (min-width: 1024px) 50vw, 100vw"',
    "preload",
    "unoptimized={!capaOtimizada}",
    'objectFit: "cover"',
    'objectPosition: isDesktop ? "center" : "center top"',
    "<strong style={coverTitleStyle}>{iniciais}</strong>",
  ]) {
    assert.ok(capaHero.includes(trecho), trecho);
  }
});

test("capa da obra não é um atalho clicável", () => {
  assert.doesNotMatch(capaHero, /<Link|<(?:a|button)\b|tabIndex/);
});

test("cliente prepara os valores da capa sem atalho de leitura", () => {
  for (const trecho of [
    "capaObraPodeSerOtimizada(obra.capa)",
    "obterIniciaisCapaObra(obra.titulo)",
    "<ObraHeroCover",
  ]) {
    assert.ok(paginaObra.includes(trecho), trecho);
  }
});
