"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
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
} from "./lib/admin-comunidade-styles";
import {
  STATUS_DENUNCIAS,
  STATUS_LABEL,
} from "./lib/admin-comunidade-status-utils";
import { conteudoDenunciadoIndisponivel } from "./lib/admin-comunidade-content-utils";
import { obterDenunciasAtivas } from "./lib/admin-comunidade-filter-utils";
import { calcularTotaisModeracao } from "./lib/admin-comunidade-stats-utils";
import { AdminComunidadeLanguageBridge } from "./components/admin-comunidade-language-bridge";
import { AdminComunidadeProfileReportCard } from "./components/admin-comunidade-profile-report-card";
import { AdminComunidadeContentReportCard } from "./components/admin-comunidade-content-report-card";
import { AdminComunidadeModerationHistory } from "./components/admin-comunidade-moderation-history";
import { useAdminComunidadeProfileReportActions } from "./hooks/use-admin-comunidade-profile-report-actions";
import { useAdminComunidadeContentReportActions } from "./hooks/use-admin-comunidade-content-report-actions";
import { useAdminComunidadeInitialData } from "./hooks/use-admin-comunidade-initial-data";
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
  } = useAdminComunidadeInitialData({
    router,
    controleModeracao,
    setErro,
    setSucesso,
    setAcaoEmAndamento,
    setMenuDenunciaAbertoId,
  });

  const denunciasAtivas = useMemo(
    () => obterDenunciasAtivas(denuncias),
    [denuncias]
  );

  const {
    statusFiltro,
    setStatusFiltro,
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
    denuncias,
    denunciasPerfis,
    setMenuDenunciaAbertoId,
  });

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
    denunciasPerfis,
    setDenunciasPerfis,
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
    denuncias,
    observacoes,
    setDenuncias,
    setObservacoes,
    setAcaoEmAndamento,
    setErro,
    setSucesso,
    setMenuDenunciaAbertoId,
  });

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
              <button type="button" onClick={limparFiltros} style={clearButtonStyle}>
                Limpar filtros
              </button>
            )}
          </div>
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
            onLimparFiltros={limparFiltros}
          />
        )}

        {(erro || sucesso) && (
          <section style={feedbackWrapStyle}>
            {erro && <span style={errorStyle}>{erro}</span>}
            {sucesso && <span style={successStyle}>{sucesso}</span>}
          </section>
        )}

        <AdminComunidadeModerationHistory />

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

        {tipoFiltro !== "perfil" && (
          <section style={summaryStyle}>
            <strong style={summaryTitleStyle}>
              {denunciasFiltradas.length === 1
                ? "1 denúncia de conteúdo encontrada"
                : `${denunciasFiltradas.length} denúncias de conteúdo encontradas`}
            </strong>
          </section>
        )}

        <section style={listStyle}>
          {denunciasFiltradas.length > 0 ? (
            denunciasFiltradas.map((denuncia) => {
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
            })
          ) : denunciasPerfisFiltradas.length === 0 && (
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
