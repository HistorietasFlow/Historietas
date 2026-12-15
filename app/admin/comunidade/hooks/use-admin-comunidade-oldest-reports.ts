import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { ContextoModeracao } from "../lib/admin-comunidade-action-control";
import { sincronizarObservacoesModeracao } from "../lib/admin-comunidade-observation-utils";
import type { DenunciaComContexto } from "../lib/admin-comunidade-report-context-utils";
import { carregarDenunciasComContextoModeracao } from "../loaders/carregar-denuncias-contexto-moderacao";
import {
  buscarDenunciasPerfisModeracao,
  type DenunciaPerfilComContexto,
} from "../loaders/carregar-denuncias-perfis-moderacao";

type PendenciasAntigas = {
  denuncias: DenunciaComContexto[];
  denunciasPerfis: DenunciaPerfilComContexto[];
};

type ResultadoPendencias = {
  contexto: ContextoModeracao;
  dados: PendenciasAntigas | null;
  erro: boolean;
};

type UseAdminComunidadeOldestReportsParams = {
  ativo: boolean;
  contexto: ContextoModeracao | null;
  acaoEmAndamento: string;
  setObservacoes: Dispatch<SetStateAction<Record<string, string>>>;
};

export function useAdminComunidadeOldestReports({
  ativo,
  contexto,
  acaoEmAndamento,
  setObservacoes,
}: UseAdminComunidadeOldestReportsParams) {
  const [resultado, setResultado] = useState<ResultadoPendencias | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const atual = resultado?.contexto === contexto ? resultado : null;

  useEffect(() => {
    if (!ativo || !contexto?.ativo || acaoEmAndamento) return;

    let cancelado = false;
    const contextoDaLeitura = contexto;
    const leitura = contextoDaLeitura.leitura;
    const leituraVigente = () =>
      !cancelado && contextoDaLeitura.ativo && contextoDaLeitura.leitura === leitura;

    async function carregarPendencias() {
      try {
        const [denuncias, denunciasPerfis] = await Promise.all([
          carregarDenunciasComContextoModeracao(true),
          buscarDenunciasPerfisModeracao(true),
        ]);
        if (!leituraVigente()) return;
        setResultado({ contexto: contextoDaLeitura, dados: { denuncias, denunciasPerfis }, erro: false });
        setObservacoes((observacoes) =>
          leituraVigente() ? sincronizarObservacoesModeracao(observacoes, denuncias) : observacoes,
        );
      } catch {
        if (!leituraVigente()) return;
        setResultado((anterior) => ({
          contexto: contextoDaLeitura,
          dados: anterior?.contexto === contextoDaLeitura ? anterior.dados : null,
          erro: true,
        }));
      }
    }

    void carregarPendencias();
    return () => { cancelado = true; };
  }, [ativo, contexto, acaoEmAndamento, setObservacoes, tentativa]);

  function atualizarPendencias<K extends keyof PendenciasAntigas>(
    chave: K,
    atualizar: SetStateAction<PendenciasAntigas[K]>,
  ) {
    setResultado((anterior) => {
      if (!anterior?.dados || anterior.contexto !== contexto || !contexto?.ativo) return anterior;
      const lista = anterior.dados[chave];
      const proximaLista = typeof atualizar === "function" ? atualizar(lista) : atualizar;
      return { ...anterior, dados: { ...anterior.dados, [chave]: proximaLista } };
    });
  }

  function tentarNovamente() {
    setResultado((anterior) => anterior?.contexto === contexto ? { ...anterior, erro: false } : anterior);
    setTentativa((valor) => valor + 1);
  }

  return {
    pendenciasAntigas: atual?.dados,
    erroPendenciasAntigas: atual?.erro,
    atualizarPendencias,
    tentarNovamente,
  };
}
