export type TipoAlvoDenuncia =
  | "post"
  | "comentario"
  | "comentario_capitulo"
  | "obra"
  | "capitulo"
  | "comentario_obra"
  | "diario_anotacao"
  | "comentario_diario"
  | "perfil";

export const TIPOS_DENUNCIA_PLAGIO: readonly TipoAlvoDenuncia[] = ["obra", "capitulo"];

export type MotivoDenuncia =
  | "conteudo_inadequado"
  | "spam"
  | "assedio"
  | "odio_discriminacao"
  | "ameaca_violencia"
  | "conteudo_sexual"
  | "risco_menor"
  | "plagio_direitos_autorais"
  | "informacoes_pessoais"
  | "fraude"
  | "perfil_falso"
  | "outro";
