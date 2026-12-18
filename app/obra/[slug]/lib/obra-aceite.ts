export const avisoAceiteObra =
  "Para avaliar ou comentar, aceite os Termos de Uso e as Diretrizes da Comunidade.";

export function faltaAceiteObra(erro: unknown) {
  return typeof erro === "object" && erro !== null &&
    "message" in erro && erro.message === "ACEITE_TERMOS_PUBLICACAO_OBRIGATORIO";
}
