import { carregarMetricasConteudos } from "../../../../lib/metricas";
import { supabase } from "../../../../lib/supabase/client";
import type { ObraDinamica } from "./obra-data-utils";
import type { CarregarMetricasObra } from "./obra-work-metrics-request-coordinator";

export async function carregarSnapshotRemotoAvaliacaoObra({
  obra,
  usuarioIdLogado,
  somentePessoal = false,
  carregarMetricasObra = (obraId) =>
    carregarMetricasConteudos({ obraIds: [obraId] }),
}: {
  obra: Pick<ObraDinamica, "id" | "autorId">;
  usuarioIdLogado: string;
  somentePessoal?: boolean;
  carregarMetricasObra?: CarregarMetricasObra;
}) {
  if (somentePessoal) return carregarNotaPessoal(obra, usuarioIdLogado);
  const { data: usuarioData } = await supabase.auth.getUser();
  const userId = usuarioData.user?.id || usuarioIdLogado || "";
  const autorIdObraAtual = obra.autorId?.trim() || "";
  const usuarioEhAutorDaObraAtual = Boolean(
    userId &&
      autorIdObraAtual &&
      userId === autorIdObraAtual,
  );
  const contrato = await carregarMetricasObra(obra.id);
  const metrica = contrato.obras.get(obra.id);

  if (!contrato.carregado || !metrica) {
    return null;
  }

  const minhaNotaRemota =
    userId && !usuarioEhAutorDaObraAtual
      ? metrica.avaliacao.minhaNota
      : 0;
  const minhaNota = usuarioEhAutorDaObraAtual ? 0 : minhaNotaRemota;

  return {
    userId,
    usuarioEhAutorDaObraAtual,
    minhaNotaRemota,
    minhaNota,
    total: metrica.avaliacao.total,
    media: metrica.avaliacao.media,
  };
}

async function carregarNotaPessoal(
  obra: Pick<ObraDinamica, "id" | "autorId">,
  usuarioIdLogado: string,
) {
  // Somente a própria nota. A média filtrada por RLS não é uma média global.
  const userId = usuarioIdLogado;
  const usuarioEhAutorDaObraAtual = !!userId && obra.autorId?.trim() === userId;
  if (!userId || usuarioEhAutorDaObraAtual) {
    return { userId, usuarioEhAutorDaObraAtual, minhaNota: 0, minhaNotaRemota: 0 };
  }
  const { data: sessao, error: falha } = await supabase.auth.getUser();
  if (falha || sessao.user?.id !== userId) return null;
  const { data, error } = await supabase
    .from("obra_avaliacoes")
    .select("nota")
    .eq("obra_id", obra.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return null;
  const nota = data === null ? 0 : Number(data.nota);
  if (data !== null && (!Number.isInteger(nota * 2) || nota < 0.5 || nota > 5)) return null;
  return { userId, usuarioEhAutorDaObraAtual, minhaNota: nota, minhaNotaRemota: nota };
}

export async function resumoPublico(id: string) {
  const falha = { estadoResumo: "indisponivel" as const, media: 0, total: 0 };
  try {
    const { data, error } = await supabase.rpc("nota_lab_resumo", { p_obra: id });
    if (error || !data || !Number.isSafeInteger(data.total)) return falha;
    const { total, media } = data;
    if (total === 0 && media === null) return { estadoResumo: undefined, total: 0, media: 0 };
    if (total < 1 || media === null || !Number.isFinite(media) || media < 0.5 || media > 5) return falha;
    return { estadoResumo: undefined, total, media };
  } catch {
    return falha;
  }
}
