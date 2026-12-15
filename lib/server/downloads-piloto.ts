import "server-only";

import { createHash } from "node:crypto";
import { obterSnapshotObraPublica, type SnapshotObraPublica } from "../cache/obrasPublicas";
import { carregarTodasPaginasSupabase } from "../supabase/paginacao.mjs";
import { criarSupabasePublicClient } from "../supabase/public";
import { criarSupabaseServerClient } from "../supabase/server";
import { lerProjecaoPublicaObra } from "./agendamento/ler-projecao-publica";
import { downloadsPilotoAtivo } from "../downloads-piloto";
import { normalizarTexto } from "../utils";
import { DownloadExcedeLimite, LIMITE_DOWNLOAD_BYTES } from "./downloads-piloto-pacote.mjs";

type Cliente = Awaited<ReturnType<typeof criarSupabaseServerClient>>;
type Capitulo = { id: string; ordem: number; titulo: string; texto: string };
type Plano = { snapshot: SnapshotObraPublica; capitulos: SnapshotObraPublica["capitulos"]; versao: string };

export function downloadsHabilitadosNoServidor() {
  if (!downloadsPilotoAtivo || process.env.VERCEL) return false;
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch { return false; }
}

export function obraPublicaDeTexto(snapshot: SnapshotObraPublica) {
  const formato = normalizarTexto(snapshot.obra.formato);
  return !/\b(manga|mangas|hq|hqs|quadrinho|quadrinhos|webtoon|webtoons|manhwa|manhua)\b/.test(formato) &&
    snapshot.capitulos.length > 0 && snapshot.capitulos.every(capitulo => capitulo.tipoConteudo === "texto");
}

async function autorPermite(cliente: Cliente, snapshot: SnapshotObraPublica) {
  const { data, error } = await cliente.from("obras").select("download_offline_permitido")
    .eq("id", snapshot.obraId).eq("user_id", snapshot.obra.autorId).eq("publicado", true).maybeSingle();
  if (error) throw error;
  return data?.download_offline_permitido === true;
}

export async function oferecerDownloadPiloto(snapshot: SnapshotObraPublica) {
  if (!downloadsHabilitadosNoServidor() || !obraPublicaDeTexto(snapshot)) return false;
  try {
    const cliente = criarSupabasePublicClient({
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    });
    return await autorPermite(cliente, snapshot);
  }
  catch { return false; }
}

export async function montarPlanoDownloadPiloto(cliente: Cliente, slug: string): Promise<Plano | null> {
  const snapshot = await obterSnapshotObraPublica(slug);
  if (!snapshot || !obraPublicaDeTexto(snapshot) || !(await autorPermite(cliente, snapshot))) return null;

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
  let bytesCapitulos = 0;
  const dados = await carregarTodasPaginasSupabase<Capitulo>({
    nomeColecao: "textos para leitura offline",
    tamanhoPagina: 25,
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
        const item = { id: row.id, ordem: row.ordem, titulo: capitulo?.titulo ?? "", texto: capitulo ? row.texto : "" };
        if (capitulo) {
          bytesCapitulos += Buffer.byteLength(JSON.stringify(item));
          if (bytesCapitulos > LIMITE_DOWNLOAD_BYTES) throw new DownloadExcedeLimite();
        }
        return item;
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

export async function confirmarRevisaoDownloadPiloto(cliente: Cliente, plano: Plano) {
  const atual = await lerProjecaoPublicaObra(plano.snapshot.slug);
  if (atual.estado === "obra_indisponivel" || !(await autorPermite(cliente, plano.snapshot))) return false;
  if (atual.obraId !== plano.snapshot.obraId || atual.geracao !== plano.snapshot.geracao || atual.revisao !== plano.snapshot.revisao) {
    throw new Error("A versão da obra mudou durante a conferência.");
  }
  return true;
}
