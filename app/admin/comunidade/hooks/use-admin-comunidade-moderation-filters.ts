import { useEffect, useMemo, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { DenunciaComContexto } from "../lib/admin-comunidade-report-context-utils";
import {
  filtrarDenunciasModeracao,
  filtrarDenunciasPerfisModeracao,
  obterMotivosFiltroDenuncia,
  type StatusFiltroDenuncia,
  type TipoFiltroDenuncia,
} from "../lib/admin-comunidade-filter-utils";
import type { DenunciaPerfilComContexto } from "../loaders/carregar-denuncias-perfis-moderacao";

type UseAdminComunidadeModerationFiltersParams = {
  denuncias: DenunciaComContexto[];
  denunciasPerfis: DenunciaPerfilComContexto[];
  statusFiltro: StatusFiltroDenuncia;
  setStatusFiltro: Dispatch<SetStateAction<StatusFiltroDenuncia>>;
  setMenuDenunciaAbertoId: Dispatch<SetStateAction<string>>;
};

export function useAdminComunidadeModerationFilters({
  denuncias,
  denunciasPerfis,
  statusFiltro,
  setStatusFiltro,
  setMenuDenunciaAbertoId,
}: UseAdminComunidadeModerationFiltersParams) {
  const [busca, setBusca] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState<TipoFiltroDenuncia>("todos");
  const [motivoFiltro, setMotivoFiltro] = useState("");
  const [buscaModeracaoAberta, setBuscaModeracaoAberta] = useState(false);
  const [mostrarFiltrosModeracao, setMostrarFiltrosModeracao] = useState(false);

  const denunciasFiltradas = useMemo(
    () => filtrarDenunciasModeracao(denuncias, statusFiltro, busca, tipoFiltro, motivoFiltro),
    [busca, denuncias, motivoFiltro, statusFiltro, tipoFiltro]
  );

  const denunciasPerfisFiltradas = useMemo(
    () =>
      filtrarDenunciasPerfisModeracao(
        denunciasPerfis,
        statusFiltro,
        busca,
        tipoFiltro,
        motivoFiltro,
      ),
    [busca, denunciasPerfis, motivoFiltro, statusFiltro, tipoFiltro]
  );

  useEffect(() => {
    const fecharMenuTimer = window.setTimeout(() => {
      setMenuDenunciaAbertoId("");
    }, 0);

    return () => {
      window.clearTimeout(fecharMenuTimer);
    };
  }, [busca, motivoFiltro, setMenuDenunciaAbertoId, statusFiltro, tipoFiltro]);

  function selecionarTipoFiltro(tipo: TipoFiltroDenuncia) {
    setTipoFiltro(tipo);
    if (!obterMotivosFiltroDenuncia(tipo).some(([codigo]) => codigo === motivoFiltro)) {
      setMotivoFiltro("");
    }
  }

  function limparFiltros() {
    setStatusFiltro("todas");
    setTipoFiltro("todos");
    setMotivoFiltro("");
    setBusca("");
    setBuscaModeracaoAberta(false);
    setMostrarFiltrosModeracao(false);
  }

  return {
    tipoFiltro,
    selecionarTipoFiltro,
    motivoFiltro,
    setMotivoFiltro,
    filtrosAtivos: Boolean(busca || statusFiltro !== "todas" || tipoFiltro !== "todos" || motivoFiltro),
    busca,
    setBusca,
    buscaModeracaoAberta,
    setBuscaModeracaoAberta,
    mostrarFiltrosModeracao,
    setMostrarFiltrosModeracao,
    denunciasFiltradas,
    denunciasPerfisFiltradas,
    limparFiltros,
  };
}
