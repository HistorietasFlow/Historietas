"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  historietasThemeCss,
  useHistorietasTheme,
} from "../../../lib/historietasTheme";
import { useNotificacoes } from "../../../components/NotificacoesProvider";
import { useHistorietasLanguage } from "../../../components/HistorietasLanguageProvider";
import { useAdminComunidadeDesktopMode } from "./hooks/use-admin-comunidade-desktop-mode";
import { AdminComunidadeFiltersSheet } from "./components/admin-comunidade-filters-sheet";
import { adminComunidadePageCss } from "./lib/admin-comunidade-page-css";
import {
  pageStyle,
  containerStyle,
  desktopContainerStyle,
  titleHeaderStyle,
  desktopTitleHeaderStyle,
  titleHeaderActionsStyle,
  desktopTechnicalSupportButtonStyle,
  mobileTechnicalSupportButtonStyle,
  desktopNotificationButtonStyle,
  desktopNotificationBadgeStyle,
  titleSearchButtonStyle,
  mobileTopWaterFadeStyle,
  desktopTopWaterFadeStyle,
  statsGridStyle,
  statCardStyle,
  statNumberStyle,
  statLabelStyle,
  toolsStyle,
  adminSearchShellStyle,
  adminSearchIconStyle,
  adminSearchInputStyle,
  adminFilterLabelButtonStyle,
  adminFilterActionIconStyle,
  statusFilterWrapStyle,
  filterButtonsStyle,
  filterButtonStyle,
  activeFilterButtonStyle,
  feedbackWrapStyle,
  errorStyle,
  successStyle,
  summaryStyle,
  summaryTitleStyle,
  clearButtonStyle,
  listStyle,
  reportGroupSummaryStyle,
  reportGroupExcerptStyle,
  adminFiltersSheetSelectStyle,
} from "./lib/admin-comunidade-styles";
import {
  STATUS_DENUNCIAS,
  STATUS_LABEL,
} from "./lib/admin-comunidade-status-utils";
import { conteudoDenunciadoIndisponivel } from "./lib/admin-comunidade-content-utils";
import { rotuloTipoAlvoDenuncia } from "./lib/admin-comunidade-report-label-utils";
import { agruparDenunciasPorAlvo } from "./lib/admin-comunidade-target-id-utils";
import {
  combinarDenunciasCarregadas,
  obterDenunciasAtivas,
  type StatusFiltroDenuncia,
} from "./lib/admin-comunidade-filter-utils";
import { calcularTotaisModeracao } from "./lib/admin-comunidade-stats-utils";
import { AdminComunidadeLanguageBridge } from "./components/admin-comunidade-language-bridge";
import { AdminComunidadeProfileReportCard } from "./components/admin-comunidade-profile-report-card";
import { AdminComunidadeContentReportCard } from "./components/admin-comunidade-content-report-card";
import { AdminComunidadeModerationHistory } from "./components/admin-comunidade-moderation-history";
import { useAdminComunidadeProfileReportActions } from "./hooks/use-admin-comunidade-profile-report-actions";
import { useAdminComunidadeContentReportActions } from "./hooks/use-admin-comunidade-content-report-actions";
import { useAdminComunidadeInitialData } from "./hooks/use-admin-comunidade-initial-data";
import { useAdminComunidadeOldestReports } from "./hooks/use-admin-comunidade-oldest-reports";
import { useAdminComunidadeModerationFilters } from "./hooks/use-admin-comunidade-moderation-filters";
import { useAdminComunidadeModerationActionState } from "./hooks/use-admin-comunidade-moderation-action-state";

export default function AdminComunidadePage() {
  const { language } = useHistorietasLanguage();
  const {
    controleModeracao,
    erro,
    setErro,
    sucesso,
    setSucesso,
    acaoEmAndamento,
    setAcaoEmAndamento,
    menuDenunciaAbertoId,
    setMenuDenunciaAbertoId,
    alternarMenuDenuncia,
    fecharMenuDenuncia,
  } = useAdminComunidadeModerationActionState();
  const isDesktop = useAdminComunidadeDesktopMode();
  const router = useRouter();
  const { pageThemeStyle } = useHistorietasTheme(pageStyle);
  const { notificacoesNaoLidas } = useNotificacoes();
  const [statusFiltro, setStatusFiltro] = useState<StatusFiltroDenuncia>("todas");
  const [ordemPendencias, setOrdemPendencias] = useState<"recentes" | "antigas">("recentes");
  const mostrarPendenciasAntigas = statusFiltro === "pendente" && ordemPendencias === "antigas";



  const {
    carregando,
    usuarioId,
    ehAdmin,
    denuncias,
    setDenuncias,
    denunciasPerfis,
    setDenunciasPerfis,
    reincidenciasPorUsuario,
    observacoes,
    setObservacoes,
    contextoAutorizado,
  } = useAdminComunidadeInitialData({
    router,
    controleModeracao,
    setErro,
    setSucesso,
    setAcaoEmAndamento,
    setMenuDenunciaAbertoId,
  });

  const { pendenciasAntigas, erroPendenciasAntigas, atualizarPendencias, tentarNovamente } =
    useAdminComunidadeOldestReports({
      ativo: mostrarPendenciasAntigas && !carregando,
      contexto: contextoAutorizado,
      acaoEmAndamento,
      setObservacoes,
    });
  const aguardandoPendencias = mostrarPendenciasAntigas && !pendenciasAntigas;
  const denunciasParaAcoes = useMemo(
    () => mostrarPendenciasAntigas
      ? combinarDenunciasCarregadas(denuncias, pendenciasAntigas?.denuncias)
      : combinarDenunciasCarregadas(pendenciasAntigas?.denuncias ?? [], denuncias),
    [denuncias, pendenciasAntigas, mostrarPendenciasAntigas],
  );
  const perfisParaAcoes = useMemo(
    () => mostrarPendenciasAntigas
      ? combinarDenunciasCarregadas(denunciasPerfis, pendenciasAntigas?.denunciasPerfis)
      : combinarDenunciasCarregadas(pendenciasAntigas?.denunciasPerfis ?? [], denunciasPerfis),
    [denunciasPerfis, pendenciasAntigas, mostrarPendenciasAntigas],
  );

  const denunciasAtivas = useMemo(
    () => obterDenunciasAtivas(denuncias),
    [denuncias]
  );

  const {
    tipoFiltro,
    selecionarTipoFiltro,
    motivoFiltro,
    setMotivoFiltro,
    filtrosAtivos,
    busca,
    setBusca,
    buscaModeracaoAberta,
    setBuscaModeracaoAberta,
    mostrarFiltrosModeracao,
    setMostrarFiltrosModeracao,
    denunciasFiltradas,
    denunciasPerfisFiltradas,
    limparFiltros,
  } = useAdminComunidadeModerationFilters({
    denuncias: mostrarPendenciasAntigas ? pendenciasAntigas?.denuncias ?? [] : denuncias,
    denunciasPerfis: mostrarPendenciasAntigas ? pendenciasAntigas?.denunciasPerfis ?? [] : denunciasPerfis,
    statusFiltro,
    setStatusFiltro,
    setMenuDenunciaAbertoId,
  });

  const gruposDenuncias = useMemo(
    () => agruparDenunciasPorAlvo(denunciasFiltradas),
    [denunciasFiltradas],
  );

  const {
    totalPendentes,
    totalEmAnalise,
    totalResolvidas,
    totalRejeitadas,
    totalPerfisPendentes,
  } = calcularTotaisModeracao(denunciasAtivas, denunciasPerfis);

  const {
    atualizarStatusDenunciaPerfil,
    removerDenunciaPerfilResolvida,
  } = useAdminComunidadeProfileReportActions({
    controleModeracao,
    usuarioId,
    ehAdmin,
    acaoEmAndamento,
    denunciasPerfis: perfisParaAcoes,
    setDenunciasPerfis: (atualizar) => {
      setDenunciasPerfis(atualizar);
      atualizarPendencias("denunciasPerfis", atualizar);
    },
    setAcaoEmAndamento,
    setErro,
    setSucesso,
    setMenuDenunciaAbertoId,
  });

  const {
    atualizarStatusDenuncia,
    removerConteudoDenunciado,
    arquivarDenuncia,
    restaurarDenunciaArquivada,
    removerDenunciaResolvida,
  } = useAdminComunidadeContentReportActions({
    controleModeracao,
    language,
    usuarioId,
    ehAdmin,
    acaoEmAndamento,
    denuncias: denunciasParaAcoes,
    observacoes,
    setDenuncias: (atualizar) => {
      setDenuncias(atualizar);
      atualizarPendencias("denuncias", atualizar);
    },
    setObservacoes,
    setAcaoEmAndamento,
    setErro,
    setSucesso,
    setMenuDenunciaAbertoId,
  });

  function limparFiltrosModeracao() {
    limparFiltros();
    setOrdemPendencias("recentes");
  }

  if (carregando) {
    return (
      <main data-historietas-admin-comunidade-root="true" style={pageThemeStyle}>
        <AdminComunidadeLanguageBridge />
        <style>{`${historietasThemeCss}${adminComunidadePageCss}`}</style>

        {isDesktop && <div style={desktopTopWaterFadeStyle} aria-hidden="true" />}
        {!isDesktop && <div style={mobileTopWaterFadeStyle} aria-hidden="true" />}
      </main>
    );
  }

  if (!usuarioId) {
    return (
      <main data-historietas-admin-comunidade-root="true" style={pageThemeStyle}>
        <AdminComunidadeLanguageBridge />
        <style>{`${historietasThemeCss}${adminComunidadePageCss}`}</style>

        {isDesktop && <div style={desktopTopWaterFadeStyle} aria-hidden="true" />}
        {!isDesktop && <div style={mobileTopWaterFadeStyle} aria-hidden="true" />}

        <section style={isDesktop ? desktopContainerStyle : containerStyle}>
          <p
            style={{
              margin: "10px 0 0",
              color: "#FFFFFF",
              fontSize: "12px",
              fontWeight: 800,
              textAlign: "center",
            }}
          >
            Área restrita
          </p>

          {erro && <span style={errorStyle}>{erro}</span>}
        </section>
      </main>
    );
  }

  if (!ehAdmin) {
    return (
      <main data-historietas-admin-comunidade-root="true" style={pageThemeStyle}>
        <AdminComunidadeLanguageBridge />
        <style>{`${historietasThemeCss}${adminComunidadePageCss}`}</style>

        {isDesktop && <div style={desktopTopWaterFadeStyle} aria-hidden="true" />}
        {!isDesktop && <div style={mobileTopWaterFadeStyle} aria-hidden="true" />}

        <section style={isDesktop ? desktopContainerStyle : containerStyle}>
          <p
            style={{
              margin: "10px 0 0",
              color: "#FFFFFF",
              fontSize: "12px",
              fontWeight: 800,
              textAlign: "center",
            }}
          >
            Acesso negado
          </p>

          {erro && <span style={errorStyle}>{erro}</span>}
        </section>
      </main>
    );
  }

  return (
    <main data-historietas-admin-comunidade-root="true" style={pageThemeStyle}>
        <AdminComunidadeLanguageBridge />
      <style>{`${historietasThemeCss}${adminComunidadePageCss}`}</style>

      {isDesktop && <div style={desktopTopWaterFadeStyle} aria-hidden="true" />}
      {!isDesktop && <div style={mobileTopWaterFadeStyle} aria-hidden="true" />}

      <section style={isDesktop ? desktopContainerStyle : containerStyle}>
        <header style={isDesktop ? desktopTitleHeaderStyle : titleHeaderStyle}>
          <button
            type="button"
            onClick={() => setMostrarFiltrosModeracao(true)}
            style={adminFilterLabelButtonStyle}
          >
            <span>Moderação</span>
            <span style={adminFilterActionIconStyle}>⇅</span>
          </button>

          <div style={titleHeaderActionsStyle}>
            <Link
              href="/admin/problemas-tecnicos"
              style={
                isDesktop
                  ? desktopTechnicalSupportButtonStyle
                  : mobileTechnicalSupportButtonStyle
              }
              aria-label="Abrir problemas técnicos"
              title="Problemas técnicos"
            >
              {isDesktop ? "Problemas técnicos" : "T"}
            </Link>

            <button
              type="button"
              aria-label={buscaModeracaoAberta ? "Fechar busca" : "Abrir busca"}
              aria-expanded={buscaModeracaoAberta || Boolean(busca.trim())}
              onClick={() => setBuscaModeracaoAberta((aberta) => !aberta)}
              style={titleSearchButtonStyle}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <circle
                  cx="10.85"
                  cy="10.85"
                  r="6.65"
                  stroke="currentColor"
                  strokeWidth="2.15"
                />
                <path
                  d="M16.05 16.05L20.25 20.25"
                  stroke="currentColor"
                  strokeWidth="2.15"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            {isDesktop ? (
              <Link
                href="/notificacoes"
                style={desktopNotificationButtonStyle}
                aria-label={
                  notificacoesNaoLidas > 0
                    ? `Notificações: ${notificacoesNaoLidas} não lidas`
                    : "Notificações"
                }
              >
                N

                {notificacoesNaoLidas > 0 ? (
                  <span style={desktopNotificationBadgeStyle}>
                    {notificacoesNaoLidas > 99
                      ? "99+"
                      : notificacoesNaoLidas}
                  </span>
                ) : null}
              </Link>
            ) : null}
          </div>
        </header>

        <section style={toolsStyle}>
          {(buscaModeracaoAberta || busca.trim()) && (
            <label style={adminSearchShellStyle}>
              <span style={adminSearchIconStyle}>
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <circle
                    cx="10.85"
                    cy="10.85"
                    r="6.65"
                    stroke="currentColor"
                    strokeWidth="2.15"
                  />
                  <path
                    d="M16.05 16.05L20.25 20.25"
                    stroke="currentColor"
                    strokeWidth="2.15"
                    strokeLinecap="round"
                  />
                </svg>
              </span>

              <input
                value={busca}
                onChange={(event) => setBusca(event.target.value)}
                aria-label="Buscar denúncias..."
                placeholder="Buscar denúncias..."
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={100}
                style={adminSearchInputStyle}
              />
            </label>
          )}

          <section className="admin-comunidade-stats" style={statsGridStyle}>
            <div style={statCardStyle}>
              <strong style={statNumberStyle}>{denunciasAtivas.length}</strong>
              <span style={statLabelStyle}>total</span>
            </div>

            <div style={statCardStyle}>
              <strong style={statNumberStyle}>{totalPendentes}</strong>
              <span style={statLabelStyle}>pendentes</span>
            </div>

            <div style={statCardStyle}>
              <strong style={statNumberStyle}>{totalEmAnalise}</strong>
              <span style={statLabelStyle}>em análise</span>
            </div>

            <div style={statCardStyle}>
              <strong style={statNumberStyle}>{totalResolvidas}</strong>
              <span style={statLabelStyle}>resolvidas</span>
            </div>

            <div style={statCardStyle}>
              <strong style={statNumberStyle}>{totalRejeitadas}</strong>
              <span style={statLabelStyle}>rejeitadas</span>
            </div>

            <div style={statCardStyle}>
              <strong style={statNumberStyle}>{denunciasPerfis.length}</strong>
              <span style={statLabelStyle}>perfis</span>
            </div>

            <div style={statCardStyle}>
              <strong style={statNumberStyle}>{totalPerfisPendentes}</strong>
              <span style={statLabelStyle}>perfis pend.</span>
            </div>
          </section>

          <div style={statusFilterWrapStyle}>
            <div className="admin-comunidade-filter-buttons" style={filterButtonsStyle}>
              {(["todas", ...STATUS_DENUNCIAS, "arquivadas"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={statusFiltro === status}
                  onClick={() => setStatusFiltro(status)}
                  style={
                    statusFiltro === status
                      ? activeFilterButtonStyle
                      : filterButtonStyle
                  }
                >
                  {status === "todas"
                    ? "Todas"
                    : status === "arquivadas"
                      ? "Arquivadas"
                      : STATUS_LABEL[status]}
                </button>
              ))}
            </div>

            {filtrosAtivos && (
              <button type="button" onClick={limparFiltrosModeracao} style={clearButtonStyle}>
                Limpar filtros
              </button>
            )}
          </div>
          {statusFiltro === "pendente" && (
            <label style={{ display: "block", maxWidth: 260, marginTop: 12 }}>
              Ordenar pendências
              <select
                id="admin-comunidade-ordem-pendencias"
                value={ordemPendencias}
                onChange={(event) => {
                  setMenuDenunciaAbertoId("");
                  setOrdemPendencias(event.target.value === "antigas" ? "antigas" : "recentes");
                }}
                disabled={Boolean(acaoEmAndamento)}
                style={adminFiltersSheetSelectStyle}
              >
                <option value="recentes">Mais recentes primeiro</option>
                <option value="antigas">Mais antigas primeiro</option>
              </select>
            </label>
          )}
        </section>

        {mostrarFiltrosModeracao && (
          <AdminComunidadeFiltersSheet
            statusFiltro={statusFiltro}
            tipoFiltro={tipoFiltro}
            motivoFiltro={motivoFiltro}
            filtrosAtivos={filtrosAtivos}
            onFechar={() => setMostrarFiltrosModeracao(false)}
            onSelecionarStatus={(status) => setStatusFiltro(status)}
            onSelecionarTipo={selecionarTipoFiltro}
            onSelecionarMotivo={setMotivoFiltro}
            onLimparFiltros={limparFiltrosModeracao}
          />
        )}

        {(erro || sucesso) && (
          <section style={feedbackWrapStyle}>
            {erro && <span style={errorStyle}>{erro}</span>}
            {sucesso && <span style={successStyle}>{sucesso}</span>}
          </section>
        )}

        <AdminComunidadeModerationHistory />

        {mostrarPendenciasAntigas && erroPendenciasAntigas && (
          <section style={feedbackWrapStyle}>
            <p role="alert" style={errorStyle}>Não foi possível carregar as pendências mais antigas.</p>
            <button type="button" style={clearButtonStyle} onClick={tentarNovamente}>Tentar novamente</button>
          </section>
        )}
        {aguardandoPendencias && !erroPendenciasAntigas && (
          <p role="status" style={summaryStyle}>Carregando pendências mais antigas…</p>
        )}

        {denunciasPerfisFiltradas.length > 0 && (
          <section style={listStyle}>
            <section style={summaryStyle}>
              <strong style={summaryTitleStyle}>
                {denunciasPerfisFiltradas.length === 1
                  ? "1 denúncia de perfil encontrada"
                  : `${denunciasPerfisFiltradas.length} denúncias de perfis encontradas`}
              </strong>
            </section>

            {denunciasPerfisFiltradas.map((denuncia) => {
              const totalReincidencias =
                reincidenciasPorUsuario[denuncia.denunciadoId] || 0;

              return (
                <AdminComunidadeProfileReportCard
                  key={denuncia.id}
                  denuncia={denuncia}
                  acaoEmAndamento={acaoEmAndamento}
                  menuDenunciaAbertoId={menuDenunciaAbertoId}
                  totalReincidencias={totalReincidencias}
                  onAlternarMenu={alternarMenuDenuncia}
                  onFecharMenu={fecharMenuDenuncia}
                  onAtualizarStatus={(denunciaId, status) =>
                    void atualizarStatusDenunciaPerfil(denunciaId, status)
                  }
                  onRemoverDenunciaResolvida={(denunciaId) =>
                    void removerDenunciaPerfilResolvida(denunciaId)
                  }
                />
              );
            })}
          </section>
        )}

        {tipoFiltro !== "perfil" && !aguardandoPendencias && (
          <section style={summaryStyle}>
            <strong style={summaryTitleStyle}>
              {denunciasFiltradas.length === 1
                ? "1 denúncia de conteúdo encontrada"
                : `${denunciasFiltradas.length} denúncias de conteúdo encontradas`}
            </strong>
          </section>
        )}

        <section style={listStyle}>
          {gruposDenuncias.length > 0 ? (
            gruposDenuncias.map(({ chave, denuncias: grupo }) => {
              const cartoes = grupo.map((denuncia) => {
                const acaoAtiva = acaoEmAndamento.startsWith(denuncia.id);
                const observacao = observacoes[denuncia.id] || "";
                const menuAberto = menuDenunciaAbertoId === denuncia.id;
                const denunciaArquivada = denuncia.arquivada;
                const conteudoIndisponivel =
                  conteudoDenunciadoIndisponivel(denuncia);
                const denunciaResolvidaComConteudoIndisponivel =
                  denuncia.status === "resolvida" && conteudoIndisponivel;
                const totalReincidencias = denuncia.alvoAutorId
                  ? reincidenciasPorUsuario[denuncia.alvoAutorId] || 0
                  : 0;

                return (
                  <AdminComunidadeContentReportCard
                    key={denuncia.id}
                    denuncia={denuncia}
                    acaoEmAndamento={acaoEmAndamento}
                    acaoAtiva={acaoAtiva}
                    observacao={observacao}
                    menuAberto={menuAberto}
                    denunciaArquivada={denunciaArquivada}
                    conteudoIndisponivel={conteudoIndisponivel}
                    denunciaResolvidaComConteudoIndisponivel={
                      denunciaResolvidaComConteudoIndisponivel
                    }
                    totalReincidencias={totalReincidencias}
                    onAlternarMenu={() => alternarMenuDenuncia(denuncia.id)}
                    onFecharMenu={fecharMenuDenuncia}
                    onArquivarDenuncia={(denunciaId) =>
                      void arquivarDenuncia(denunciaId)
                    }
                    onRestaurarDenunciaArquivada={(denunciaId) =>
                      void restaurarDenunciaArquivada(denunciaId)
                    }
                    onRemoverDenunciaResolvida={(denunciaId) =>
                      void removerDenunciaResolvida(denunciaId)
                    }
                    onAtualizarStatus={(denunciaId, novoStatus) =>
                      void atualizarStatusDenuncia(denunciaId, novoStatus)
                    }
                    onRemoverConteudoDenunciado={(denunciaAtual) =>
                      void removerConteudoDenunciado(denunciaAtual)
                    }
                    onAlterarObservacao={(novoValor) =>
                      setObservacoes((observacoesAtuais) => ({
                        ...observacoesAtuais,
                        [denuncia.id]: novoValor,
                      }))
                    }
                  />
                );
              });

              if (cartoes.length === 1) return cartoes[0];

              const [alvo] = grupo;
              return (
                <details key={chave} style={{ minWidth: 0 }}>
                  <summary style={reportGroupSummaryStyle}>
                    <strong>{rotuloTipoAlvoDenuncia(alvo.alvoTipo)}</strong>
                    {" · "}
                    <span>{grupo.length + " denúncias"}</span>
                    <span style={reportGroupExcerptStyle}>
                      {conteudoDenunciadoIndisponivel(alvo)
                        ? "Conteúdo removido ou indisponível."
                        : alvo.alvoResumo}
                    </span>
                  </summary>
                  {cartoes}
                </details>
              );
            })
          ) : denunciasPerfisFiltradas.length === 0 && !aguardandoPendencias && (
            <p
              style={{
                margin: "10px 0 0",
                color: "#FFFFFF",
                fontSize: "12px",
                fontWeight: 800,
                textAlign: "center",
              }}
            >
              Nenhuma denúncia encontrada
            </p>
          )}
        </section>
      </section>
    </main>
  );
}
