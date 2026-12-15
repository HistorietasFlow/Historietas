import { normalizarTexto } from "../../../../lib/utils";
import { TIPOS_DENUNCIA_PLAGIO } from "../../../../components/denuncia-types";
import {
  formatarMotivoDenunciaPerfil,
  MOTIVOS_DENUNCIA_CONTEUDO_LABEL,
  MOTIVOS_DENUNCIA_PERFIL_LABEL,
  type TipoAlvoDenuncia,
} from "./admin-comunidade-report-label-utils";
import type {
  StatusDenuncia,
  StatusDenunciaPerfil,
} from "./admin-comunidade-status-utils";

export type StatusFiltroDenuncia =
  | StatusDenuncia
  | "todas"
  | "arquivadas";

export const TIPOS_FILTRO_DENUNCIA = {
  todos: "Todos os tipos",
  obra: "Obras",
  capitulo: "Capítulos",
  comentarios: "Comentários",
  perfil: "Perfis",
  post: "Publicações da Comunidade",
  diario_anotacao: "Anotações do Diário",
};

export type TipoFiltroDenuncia = keyof typeof TIPOS_FILTRO_DENUNCIA;

export function combinarDenunciasCarregadas<T extends { id: string }>(primeira: T[], segunda: T[] = []) {
  return Array.from(new Map([...primeira, ...segunda].map((denuncia) => [denuncia.id, denuncia])).values());
}

const TIPOS_COMENTARIO = new Set<TipoAlvoDenuncia>([
  "comentario",
  "comentario_obra",
  "comentario_capitulo",
  "comentario_diario",
]);

export function obterMotivosFiltroDenuncia(tipo: TipoFiltroDenuncia) {
  if (tipo === "todos") {
    return Object.entries({ ...MOTIVOS_DENUNCIA_CONTEUDO_LABEL, ...MOTIVOS_DENUNCIA_PERFIL_LABEL });
  }

  if (tipo === "perfil") return Object.entries(MOTIVOS_DENUNCIA_PERFIL_LABEL);

  return Object.entries(MOTIVOS_DENUNCIA_CONTEUDO_LABEL).filter(
    ([codigo]) => codigo !== "plagio_direitos_autorais" ||
      TIPOS_DENUNCIA_PLAGIO.some((alvo) => alvo === tipo),
  );
}

function motivoCombina(motivo: string, filtro: string, rotulos: Record<string, string>) {
  if (!filtro) return true;
  if (!Object.hasOwn(rotulos, filtro)) return false;

  const normalizado = normalizarTexto(motivo);
  return normalizado === filtro || normalizado === normalizarTexto(rotulos[filtro]);
}

type DenunciaModeracaoFiltravel = {
  arquivada: boolean;
  status: StatusDenuncia;
  motivo: string;
  detalhe: string;
  denuncianteNome: string;
  alvoTipo: TipoAlvoDenuncia;
  alvoResumo: string;
  alvoAutor: string;
  alvoAutorId: string;
  alvoPostId: string;
  alvoCategoria?: string;
  alvoTipoPublicacao?: string;
  alvoTemSpoiler?: boolean;
  alvoObra?: string;
  alvoCapituloTitulo?: string;
  alvoCapituloId?: string;
  alvoObraId?: string;
  alvoObraSlug?: string;
  alvoPerfilUserId?: string;
  alvoAnotacaoId?: string;
};

type DenunciaPerfilFiltravel = {
  status: StatusDenunciaPerfil;
  motivo: string;
  descricao: string;
  denuncianteNome: string;
  denunciadoNome: string;
  denunciadoId: string;
  perfilUrl: string;
};

export function obterDenunciasAtivas<
  T extends { arquivada: boolean },
>(denuncias: readonly T[]) {
  return denuncias.filter((denuncia) => !denuncia.arquivada);
}

export function filtrarDenunciasModeracao<
  T extends DenunciaModeracaoFiltravel,
>(
  denuncias: readonly T[],
  statusFiltro: StatusFiltroDenuncia,
  busca: string,
  tipoFiltro: TipoFiltroDenuncia = "todos",
  motivoFiltro = "",
) {
  const buscaNormalizada = normalizarTexto(busca);

  return denuncias.filter((denuncia) => {
    const tipoCombina = tipoFiltro === "todos" || (
      tipoFiltro === "comentarios"
        ? TIPOS_COMENTARIO.has(denuncia.alvoTipo)
        : tipoFiltro === denuncia.alvoTipo
    );
    if (!tipoCombina || !motivoCombina(denuncia.motivo, motivoFiltro, MOTIVOS_DENUNCIA_CONTEUDO_LABEL)) {
      return false;
    }

    const arquivada = denuncia.arquivada;

    if (statusFiltro === "arquivadas") {
      if (!arquivada) {
        return false;
      }
    } else {
      if (arquivada) {
        return false;
      }

      const statusCombina =
        statusFiltro === "todas" || denuncia.status === statusFiltro;

      if (!statusCombina) {
        return false;
      }
    }

    if (!buscaNormalizada) {
      return true;
    }

    const conteudoBusca = normalizarTexto(
      [
        denuncia.motivo,
        denuncia.detalhe,
        denuncia.status,
        denuncia.denuncianteNome,
        denuncia.alvoTipo,
        denuncia.alvoResumo,
        denuncia.alvoAutor,
        denuncia.alvoAutorId,
        denuncia.alvoPostId,
        denuncia.alvoCategoria || "",
        denuncia.alvoTipoPublicacao || "",
        denuncia.alvoTemSpoiler ? "spoiler contem spoiler" : "",
        denuncia.alvoObra || "",
        denuncia.alvoCapituloTitulo || "",
        denuncia.alvoCapituloId || "",
        denuncia.alvoObraId || "",
        denuncia.alvoObraSlug || "",
        denuncia.alvoPerfilUserId || "",
        denuncia.alvoAnotacaoId || "",
        arquivada ? "arquivada ocultada painel" : "",
      ].join(" ")
    );

    return conteudoBusca.includes(buscaNormalizada);
  });
}

export function filtrarDenunciasPerfisModeracao<
  T extends DenunciaPerfilFiltravel,
>(
  denunciasPerfis: readonly T[],
  statusFiltro: StatusFiltroDenuncia,
  busca: string,
  tipoFiltro: TipoFiltroDenuncia = "todos",
  motivoFiltro = "",
) {
  const buscaNormalizada = normalizarTexto(busca);
  const statusPerfilCorrespondente: StatusDenunciaPerfil | null =
    statusFiltro === "pendente"
      ? "pendente"
      : statusFiltro === "em_analise"
        ? "analisada"
        : statusFiltro === "resolvida"
          ? "resolvida"
          : statusFiltro === "rejeitada"
            ? "ignorada"
            : null;

  if (statusFiltro === "arquivadas" || (tipoFiltro !== "todos" && tipoFiltro !== "perfil")) {
    return [];
  }

  return denunciasPerfis.filter((denuncia) => {
    if (!motivoCombina(denuncia.motivo, motivoFiltro, MOTIVOS_DENUNCIA_PERFIL_LABEL)) {
      return false;
    }

    if (
      statusPerfilCorrespondente &&
      denuncia.status !== statusPerfilCorrespondente
    ) {
      return false;
    }

    if (!buscaNormalizada) {
      return true;
    }

    const conteudoBusca = normalizarTexto(
      [
        "perfil usuario denuncia",
        denuncia.motivo,
        formatarMotivoDenunciaPerfil(denuncia.motivo),
        denuncia.descricao,
        denuncia.status,
        denuncia.denuncianteNome,
        denuncia.denunciadoNome,
        denuncia.denunciadoId,
        denuncia.perfilUrl,
      ].join(" ")
    );

    return conteudoBusca.includes(buscaNormalizada);
  });
}
