import "server-only";

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { obterSnapshotObraPublica, type SnapshotObraPublica } from "../cache/obrasPublicas";
import { carregarTodasPaginasSupabase } from "../supabase/paginacao.mjs";
import { criarSupabaseServerClient } from "../supabase/server";
import { lerProjecaoPublicaObra } from "./agendamento/ler-projecao-publica";
import { downloadsPilotoAtivo } from "../downloads-piloto";
import { idObraSupabaseValido, normalizarTexto } from "../utils";

type Cliente = Awaited<ReturnType<typeof criarSupabaseServerClient>>;
type Capitulo = { id: string; ordem: number; titulo: string; texto: string };
type Plano = { snapshot: SnapshotObraPublica; capitulos: SnapshotObraPublica["capitulos"]; versao: string };

export function downloadsHabilitadosNoServidor() {
  if (!downloadsPilotoAtivo || process.env.VERCEL || !process.env.HISTORIETAS_DOWNLOADS_PERMISSOES_LOCAL) return false;
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch { return false; }
}

function obraDeTexto(snapshot: SnapshotObraPublica) {
  const formato = normalizarTexto(snapshot.obra.formato);
  return !/\b(manga|mangas|hq|hqs|quadrinho|quadrinhos|webtoon|webtoons|manhwa|manhua)\b/.test(formato) &&
    snapshot.capitulos.length > 0 && snapshot.capitulos.every(capitulo => capitulo.tipoConteudo === "texto");
}

async function autorPermite(snapshot: SnapshotObraPublica) {
  const caminho = process.env.HISTORIETAS_DOWNLOADS_PERMISSOES_LOCAL;
  if (!caminho) throw new Error("Arquivo de permissões do piloto ausente.");
  const lista: unknown = JSON.parse(await readFile(caminho, "utf8"));
  if (!Array.isArray(lista) || !lista.every(item => item &&
    typeof item.obraId === "string" && idObraSupabaseValido(item.obraId) &&
    typeof item.autorId === "string" && idObraSupabaseValido(item.autorId))) {
    throw new Error("Arquivo de permissões do piloto inválido.");
  }
  return lista.some(item => item.obraId === snapshot.obraId && item.autorId === snapshot.obra.autorId);
}

export async function oferecerDownloadPiloto(snapshot: SnapshotObraPublica) {
  if (!downloadsHabilitadosNoServidor() || !obraDeTexto(snapshot)) return false;
  try { return await autorPermite(snapshot); }
  catch { return false; }
}

export async function montarPlanoDownloadPiloto(cliente: Cliente, slug: string): Promise<Plano | null> {
  const snapshot = await obterSnapshotObraPublica(slug);
  if (!snapshot || !obraDeTexto(snapshot) || !(await autorPermite(snapshot))) return null;
  const obra = await cliente.from("obras").select("id").eq("id", snapshot.obraId).eq("publicado", true).maybeSingle();
  if (obra.error) throw obra.error;
  if (!obra.data) return null;

  // A projeção anônima estabelece o conjunto público. A sessão atual só pode
  // baixar a interseção com a leitura permitida pela RLS do próprio leitor.
  const visiveis = await carregarTodasPaginasSupabase<{ id: string }>({
    nomeColecao: "capítulos disponíveis ao leitor",
    buscarPagina: async (inicio, fim) => await cliente.from("capitulos").select("id")
      .eq("obra_id", snapshot.obraId).eq("publicado", true)
      .order("id").range(inicio, fim),
  });
  const idsVisiveis = new Set(visiveis.map(capitulo => capitulo.id));
  const capitulos = snapshot.capitulos.filter(capitulo => idsVisiveis.has(capitulo.id));
  if (!capitulos.length) return null;
  const versao = createHash("sha256").update(JSON.stringify([
    snapshot.obraId, snapshot.geracao, snapshot.revisao, capitulos.map(c => c.id),
  ])).digest("hex");
  return { snapshot, capitulos, versao };
}

export async function lerPacoteDownloadPiloto(cliente: Cliente, plano: Plano) {
  const { snapshot, capitulos, versao } = plano;
  const autorizados = new Map(capitulos.map(capitulo => [capitulo.id, capitulo]));
  const dados = await carregarTodasPaginasSupabase<Capitulo>({
    nomeColecao: "textos para leitura offline",
    buscarPagina: async (inicio, fim) => {
      const { data, error } = await cliente.rpc("listar_capitulos_projecao_publica", {
        p_slug: snapshot.slug, p_geracao: snapshot.geracao, p_revisao: snapshot.revisao,
        p_inicio: inicio, p_limite: fim - inicio + 1,
      });
      if (error) throw error;
      if (!data || typeof data !== "object" || Array.isArray(data) || data.valida !== true || !Array.isArray(data.capitulos)) {
        throw new Error("A leitura autorizada mudou durante o download.");
      }
      // Preserva a paginação original da RPC e valida todos os registros.
      return { data: data.capitulos.map(row => {
        if (!row || typeof row !== "object" || Array.isArray(row) || row.publicado !== true ||
          typeof row.id !== "string" || typeof row.ordem !== "number" || typeof row.texto !== "string") {
          throw new Error("Capítulo inesperado no download.");
        }
        const capitulo = autorizados.get(row.id);
        return { id: row.id, ordem: row.ordem, titulo: capitulo?.titulo ?? "", texto: capitulo ? row.texto : "" };
      }), error: null };
    },
  });
  const selecionados = dados.filter(capitulo => autorizados.has(capitulo.id));
  const esperado = JSON.stringify(capitulos.map(c => [c.id, c.ordem]));
  if (JSON.stringify(selecionados.map(c => [c.id, c.ordem])) !== esperado) {
    throw new Error("O conjunto de capítulos mudou durante o download.");
  }
  const atual = await montarPlanoDownloadPiloto(cliente, snapshot.slug);
  if (!atual) return null;
  if (atual.versao !== versao) throw new Error("A obra mudou durante o download.");
  return { id: snapshot.obraId, slug: snapshot.slug, titulo: snapshot.obra.titulo,
    autor: snapshot.obra.autor, versao, capitulos: selecionados };
}

export async function confirmarRevisaoDownloadPiloto(plano: Plano) {
  const atual = await lerProjecaoPublicaObra(plano.snapshot.slug);
  if (atual.estado === "obra_indisponivel" || !(await autorPermite(plano.snapshot))) return false;
  if (atual.obraId !== plano.snapshot.obraId || atual.geracao !== plano.snapshot.geracao || atual.revisao !== plano.snapshot.revisao) {
    throw new Error("A versão da obra mudou durante a conferência.");
  }
  return true;
}
