import { normalizarGeneroExcluido } from "../../../lib/catalogo-genero";
import { normalizarTagCatalogo } from "../../../lib/catalogo-tag";
import { lerStorageUsuarioExplorar } from "./explorar-local-storage";

export const EXCLUSOES_SALVAS_STORAGE_KEY = "historietas-explorar-exclusoes-salvas";

export type ExclusoesSalvas = { genero: string; tag: string; aplicarAoAbrir: boolean };

export function lerExclusoesSalvas(usuarioId: string): ExclusoesSalvas | null {
  const texto = lerStorageUsuarioExplorar(EXCLUSOES_SALVAS_STORAGE_KEY, usuarioId);
  if (!texto) return null;

  try {
    const valor: Partial<Record<keyof ExclusoesSalvas, unknown>> | null = JSON.parse(texto);
    const genero = normalizarGeneroExcluido(typeof valor?.genero === "string" ? valor.genero : "");
    const tag = normalizarTagCatalogo(typeof valor?.tag === "string" ? valor.tag : "");
    return genero || tag ? { genero, tag, aplicarAoAbrir: valor?.aplicarAoAbrir === true } : null;
  } catch {
    return null;
  }
}
