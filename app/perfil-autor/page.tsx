"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  historietasThemeCss,
  useHistorietasTheme,
} from "../../lib/historietasTheme";
import { useNotificacoes } from "../../components/NotificacoesProvider";
import { useHistorietasLanguage } from "../../components/HistorietasLanguageProvider";
import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import { usePerfilAutorDesktopMode } from "./hooks/use-perfil-autor-desktop-mode";
import { usePerfilAutorActionMessage } from "./hooks/use-perfil-autor-action-message";
import { usePerfilAutorTabNavigation } from "./hooks/use-perfil-autor-tab-navigation";
import { usePerfilAutorSessionActions } from "./hooks/use-perfil-autor-session-actions";
import { usePerfilAutorAuthIdentitySync } from "./hooks/use-perfil-autor-auth-identity-sync";
import { usePerfilAutorAuthLoadingState } from "./hooks/use-perfil-autor-auth-loading-state";
import { usePerfilAutorTargetProfileState } from "./hooks/use-perfil-autor-target-profile-state";
import { usePerfilAutorWorksMetricsState } from "./hooks/use-perfil-autor-works-metrics-state";
import { usePerfilAutorUserCollectionsState } from "./hooks/use-perfil-autor-user-collections-state";
import { usePerfilAutorProfileLoadSync } from "./hooks/use-perfil-autor-profile-load-sync";
import { usePerfilAutorLoginRedirect } from "./hooks/use-perfil-autor-login-redirect";
import { usePerfilAutorLibraryStorageActions } from "./hooks/use-perfil-autor-library-storage-actions";
import { usePerfilAutorAvatarEditorActions } from "./hooks/use-perfil-autor-avatar-editor-actions";
import { usePerfilAutorShareActions } from "./hooks/use-perfil-autor-share-actions";
import { usePerfilAutorReportActions } from "./hooks/use-perfil-autor-report-actions";
import { usePerfilAutorReportState } from "./hooks/use-perfil-autor-report-state";
import { usePerfilAutorHeaderMenuState } from "./hooks/use-perfil-autor-header-menu-state";
import { usePerfilAutorAboutState } from "./hooks/use-perfil-autor-about-state";
import { usePerfilAutorLibraryState } from "./hooks/use-perfil-autor-library-state";
import { usePerfilAutorActionSheetMenuState } from "./hooks/use-perfil-autor-action-sheet-menu-state";
import { usePerfilAutorAboutActions } from "./hooks/use-perfil-autor-about-actions";
import { usePerfilAutorProfileEditorActions } from "./hooks/use-perfil-autor-profile-editor-actions";
import { usePerfilAutorProfileEditorState } from "./hooks/use-perfil-autor-profile-editor-state";
import { usePerfilAutorLibraryCollectionActions } from "./hooks/use-perfil-autor-library-collection-actions";
import { usePerfilAutorRatingActions } from "./hooks/use-perfil-autor-rating-actions";
import { usePerfilAutorRatingState } from "./hooks/use-perfil-autor-rating-state";
import { usePerfilAutorRatingSync } from "./hooks/use-perfil-autor-rating-sync";
import { usePerfilAutorDiaryRatingActions } from "./hooks/use-perfil-autor-diary-rating-actions";
import { usePerfilAutorDiaryRatingSync } from "./hooks/use-perfil-autor-diary-rating-sync";
import { usePerfilAutorDiarySync } from "./hooks/use-perfil-autor-diary-sync";
import { usePerfilAutorContentState } from "./hooks/use-perfil-autor-content-state";
import { usePerfilAutorBlockActions } from "./hooks/use-perfil-autor-block-actions";
import { usePerfilAutorFollowActions } from "./hooks/use-perfil-autor-follow-actions";
import { usePerfilAutorTopFiveLikeActions } from "./hooks/use-perfil-autor-top-five-like-actions";
import { usePerfilAutorTopFiveStorageSync } from "./hooks/use-perfil-autor-top-five-storage-sync";
import { usePerfilAutorTopFiveLikesSync } from "./hooks/use-perfil-autor-top-five-likes-sync";
import { usePerfilAutorTopFiveState } from "./hooks/use-perfil-autor-top-five-state";
import { usePerfilAutorPrivacySync } from "./hooks/use-perfil-autor-privacy-sync";
import { usePerfilAutorVisibleTabSync } from "./hooks/use-perfil-autor-visible-tab-sync";
import { usePerfilAutorCommunitySync } from "./hooks/use-perfil-autor-community-sync";
import { usePerfilAutorBlockStateSync } from "./hooks/use-perfil-autor-block-state-sync";
import { usePerfilAutorBlockState } from "./hooks/use-perfil-autor-block-state";
import { usePerfilAutorFollowStateSync } from "./hooks/use-perfil-autor-follow-state-sync";
import { usePerfilAutorFollowRelationshipState } from "./hooks/use-perfil-autor-follow-relationship-state";
import { usePerfilAutorTabPrivacyState } from "./hooks/use-perfil-autor-tab-privacy-state";
import { usePerfilAutorInteractionTotalsSync } from "./hooks/use-perfil-autor-interaction-totals-sync";
import { usePerfilAutorNotificationCountSync } from "./hooks/use-perfil-autor-notification-count-sync";
import { usePerfilAutorProfileSaveActions } from "./hooks/use-perfil-autor-profile-save-actions";
import { usePerfilAutorProfileEditorSaveActions } from "./hooks/use-perfil-autor-profile-editor-save-actions";
import { usePerfilAutorHighlightRenderer } from "./hooks/use-perfil-autor-highlight-renderer";
import { usePerfilAutorDiaryItemRenderer } from "./hooks/use-perfil-autor-diary-item-renderer";
import { usePerfilAutorWorkItemRenderer } from "./hooks/use-perfil-autor-work-item-renderer";
import { usePerfilAutorCommunityPostRenderer } from "./hooks/use-perfil-autor-community-post-renderer";
import { usePerfilAutorLibraryItemRenderer } from "./hooks/use-perfil-autor-library-item-renderer";
import type {
  AbaPerfilAutor,
  PerfisAutoresSalvos,
} from "./types";
import {
  BIO_MAX_LENGTH,
  SOBRE_BIO_MAX_LENGTH,
  avaliacaoAutorVazia,
  avaliacaoDiarioVazia,
  comunidadePerfilVazia,
  diarioPerfilVazio,
} from "./constants";
import { PerfilAutorLanguageBridge } from "./translations";
import {
  compactarNumeroPerfilAutor,
  normalizarAbaPerfilAutor,
  normalizarUsernamePerfilAutor,
} from "./lib/profile-formatters";
import { obterEstadoVisualComunidadePerfilAutor } from "./lib/profile-community-view-state";
import { obterEstadoVisualBibliotecaPerfilAutor } from "./lib/profile-library-view-state";
import {
  type IdentidadeAutenticadaPerfilAutor,
} from "./lib/profile-auth-identity";
import {
  obterMensagemDiarioVazioPerfilAutor,
} from "./lib/profile-diary-local-utils";
import {
  criarHrefListaDiarioPerfilAutor,
  diarioSemItensPerfilAutor,
} from "./lib/profile-diary-item-utils";
import {
  obterEstadoVisualAcessoPerfilAutor,
} from "./lib/profile-access-view-state";
import { obterEstadoAlvoPerfilAutor } from "./lib/profile-target-view-state";
import { obterEstadoVisualSeguimentoPerfilAutor } from "./lib/profile-follow-view-state";
import {
  limitarTextoPerfilAutor,
  obterTituloSobrePerfilAutor,
} from "./lib/profile-display-utils";
import { obterEstadoVisualAvaliacaoPerfilAutor } from "./lib/profile-rating-view-state";
import {
  obrasSemResultadosPerfilAutor,
} from "./lib/profile-work-display-utils";
import { obterEstadoVisualDestaquesPerfilAutor } from "./lib/profile-highlights-view-state";
import { obterEstadoVisualConteudoPerfilAutor } from "./lib/profile-content-view-state";
import { obterEstadoVisualShellPerfilAutor } from "./lib/profile-shell-view-state";
import { obterEstadoVisualExibicaoAutorPerfil } from "./lib/profile-author-display-view-state";
import {
  bibliotecaSemItensAtivosPerfilAutor,
} from "./lib/profile-library-display-utils";
import { obterEstadoVisualActionSheetsPerfilAutor } from "./lib/profile-action-sheets-view-state";
import { obterEstadoVisualEditorPerfilAutor } from "./lib/profile-editor-view-state";
import { obterEstadoVisualDenunciasPerfilAutor } from "./lib/profile-report-view-state";
import { obterEstadoVisualNotificacoesPerfilAutor } from "./lib/profile-notification-view-state";
import { obterEstadoVisualPaginaPerfilAutor } from "./lib/profile-page-view-state";
import { ProfileMenu } from "./components/profile-menu";
import { LoadingSpinner } from "./components/loading-spinner";
import { ProfilePageState } from "./components/profile-page-state";
import { ProfileRatingsPanel } from "./components/profile-ratings-panel";
import { ProfileCommonStoriesSection } from "./components/profile-common-stories-section";
import { ProfileNavigationPanel } from "./components/profile-navigation-panel";
import { ProfileHero } from "./components/profile-hero";
import { ProfileHighlightsLikeButton } from "./components/profile-highlights-like-button";
import { ProfileHighlightsEditLink } from "./components/profile-highlights-edit-link";
import { ProfileHighlightsPanel } from "./components/profile-highlights-panel";
import { ProfileLibraryPanel } from "./components/profile-library-panel";
import { ProfileCommunityTab } from "./components/profile-community-tab";
import { ProfileTabContent } from "./components/profile-tab-content";
import { ProfileAboutSection } from "./components/profile-about-section";
import { ProfileDiaryPanel } from "./components/profile-diary-panel";
import { ProfileWorksPanel } from "./components/profile-works-panel";
import { ProfileActionSheets } from "./components/profile-action-sheets";
import { ProfileEditor } from "./components/profile-editor";
import { ProfileHeader } from "./components/profile-header";
import { ProfileReportModals } from "./components/profile-report-modals";
import {
  perfilAutorThemeCss,
  pageStyle,
  menuItemStyle,
  menuDangerItemStyle,
  profilePrimaryButtonStyle,
  profileActiveButtonStyle,
} from "./styles";



function PerfilAutorPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { language } = useHistorietasLanguage();
  const queryPerfilAtual = searchParams.toString();
  const {
    obras,
    setObras,
    totaisInteracoesObras,
    setTotaisInteracoesObras,
  } = usePerfilAutorWorksMetricsState();
  const {
    autorSelecionado,
    setAutorSelecionado,
    autorIdSelecionado,
    setAutorIdSelecionado,
    perfilUsuarioRemoto,
    setPerfilUsuarioRemoto,
  } = usePerfilAutorTargetProfileState();
  const {
    autoresSeguidos,
    setAutoresSeguidos,
    obrasFavoritas,
    setObrasFavoritas,
    obrasConcluidas,
    setObrasConcluidas,
  } = usePerfilAutorUserCollectionsState();
  const {
    topFiveObraIds,
    setTopFiveObraIds,
    topFiveCurtidasTotal,
    setTopFiveCurtidasTotal,
    topFiveCurtidoPorMim,
    setTopFiveCurtidoPorMim,
    topFiveCurtidaSalvando,
    setTopFiveCurtidaSalvando,
    mostrarDestaquesVisitante,
    setMostrarDestaquesVisitante,
    alternarMostrarDestaquesVisitante,
  } = usePerfilAutorTopFiveState();
  const [perfisAutoresSalvos, setPerfisAutoresSalvos] =
    useState<PerfisAutoresSalvos>({});
  const { mensagemAcao, setMensagemAcao } = usePerfilAutorActionMessage();
  const {
    usuarioIdLogado,
    setUsuarioIdLogado,
    autenticacaoCarregada,
    setAutenticacaoCarregada,
    carregando,
    setCarregando,
  } = usePerfilAutorAuthLoadingState();
  const { salvarObrasBibliotecaPerfil } =
    usePerfilAutorLibraryStorageActions({
      usuarioIdLogado,
      setObras,
    });
  const {
    menuPerfilAberto,
    setMenuPerfilAberto,
    usernameCabecalhoVisivel,
    setUsernameCabecalhoVisivel,
    abrirMenuPerfil,
    fecharMenuPerfil,
    alternarUsernameCabecalho,
  } = usePerfilAutorHeaderMenuState();
  const {
    editorPerfilAberto,
    setEditorPerfilAberto,
    nomePerfilEditor,
    setNomePerfilEditor,
    usernamePerfilEditor,
    setUsernamePerfilEditor,
    bioPerfilEditor,
    setBioPerfilEditor,
    avatarPerfilEditor,
    setAvatarPerfilEditor,
    avatarNomePerfilEditor,
    setAvatarNomePerfilEditor,
    avatarArquivoPerfilEditor,
    setAvatarArquivoPerfilEditor,
    avatarErro,
    setAvatarErro,
    salvandoEditorPerfil,
    setSalvandoEditorPerfil,
  } = usePerfilAutorProfileEditorState();
  const {
    editorSobreAberto,
    atividadeSobreAberta,
    alternarEditorSobre,
    alternarAtividadeSobre,
  } = usePerfilAutorAboutState();
  const [abaPerfil, setAbaPerfil] = useState<AbaPerfilAutor>(() =>
    normalizarAbaPerfilAutor(searchParams.get("aba")),
  );
  const { selecionarAbaPerfil } = usePerfilAutorTabNavigation({
    setAbaPerfil,
  });
  const { avisarLoginNecessario, sairDaConta } =
    usePerfilAutorSessionActions({
      router,
      setMensagemAcao,
      setMenuPerfilAberto,
    });
  const {
    abaBibliotecaPerfil,
    setAbaBibliotecaPerfil,
    obrasSeguidasBiblioteca,
    setObrasSeguidasBiblioteca,
    versaoSincronizacaoBiblioteca,
    setVersaoSincronizacaoBiblioteca,
  } = usePerfilAutorLibraryState();
  const {
    alternarFavoritoObra,
    alternarConcluidoObra,
    alternarObraSeguindoBibliotecaPerfil,
    removerItemBibliotecaPerfil,
  } = usePerfilAutorLibraryCollectionActions({
    abaBibliotecaPerfil,
    obras,
    obrasFavoritas,
    obrasConcluidas,
    obrasSeguidasBiblioteca,
    usuarioIdLogado,
    avisarLoginNecessario,
    salvarObrasBibliotecaPerfil,
    setMensagemAcao,
    setObrasFavoritas,
    setObrasConcluidas,
    setObrasSeguidasBiblioteca,
    setVersaoSincronizacaoBiblioteca,
  });
  const {
    obraMenuAbertoId,
    setObraMenuAbertoId,
    bibliotecaMenuAbertoChave,
    setBibliotecaMenuAbertoChave,
    fecharMenuObra,
    fecharMenuBiblioteca,
  } = usePerfilAutorActionSheetMenuState();
  const {
    avaliacaoAutor,
    setAvaliacaoAutor,
    avaliacaoDiario,
    setAvaliacaoDiario,
  } = usePerfilAutorRatingState();
  const {
    diarioPerfil,
    setDiarioPerfil,
    comunidadePerfil,
    setComunidadePerfil,
  } = usePerfilAutorContentState();
  const {
    seguindoUsuarioPerfil,
    setSeguindoUsuarioPerfil,
    seguidoresUsuarioPerfilTotal,
    setSeguidoresUsuarioPerfilTotal,
    seguindoUsuarioPerfilTotal,
    setSeguindoUsuarioPerfilTotal,
    seguirUsuarioSalvando,
    setSeguirUsuarioSalvando,
    estadoRelacionamentoPerfil,
    setEstadoRelacionamentoPerfil,
  } = usePerfilAutorFollowRelationshipState();
  const {
    permissoesAbasPerfil,
    setPermissoesAbasPerfil,
    privacidadePerfilCarregando,
    setPrivacidadePerfilCarregando,
  } = usePerfilAutorTabPrivacyState();
  const {
    denunciaPerfilAberta,
    setDenunciaPerfilAberta,
    alvoDenunciaConteudoPerfil,
    setAlvoDenunciaConteudoPerfil,
    fecharDenunciaPerfil,
    fecharDenunciaConteudo,
  } = usePerfilAutorReportState();
  const {
    estadoBloqueioPerfil,
    setEstadoBloqueioPerfil,
    bloqueioPerfilSalvando,
    setBloqueioPerfilSalvando,
  } = usePerfilAutorBlockState();
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const { selecionarAvatarAutor, removerAvatarAutor } =
    usePerfilAutorAvatarEditorActions({
      avatarInputRef,
      setAvatarErro,
      setAvatarPerfilEditor,
      setAvatarNomePerfilEditor,
      setAvatarArquivoPerfilEditor,
    });
  const identidadeAutenticadaPerfilRef =
    useRef<IdentidadeAutenticadaPerfilAutor>({
      usuarioId: "",
      versao: 0,
    });
  const versaoConsultaAutenticacaoPerfilRef = useRef(0);
  const isDesktop = usePerfilAutorDesktopMode();
  const { pageThemeStyle } = useHistorietasTheme(pageStyle);
  const {
    usuarioId: usuarioNotificacoesId,
    notificacoesNaoLidas: notificacoesNaoLidasContexto,
  } = useNotificacoes();
  const [notificacoesNaoLidasPerfil, setNotificacoesNaoLidasPerfil] =
    useState<number | null>(null);
  const {
    notificacoesNaoLidasFormatadas,
    ariaLabelNotificacoes,
    ariaLabelBadgeNotificacoes,
    temNotificacoesNaoLidas,
  } = obterEstadoVisualNotificacoesPerfilAutor({
    notificacoesNaoLidasPerfil,
    notificacoesNaoLidasContexto,
  });

  const limparEstadoPerfilAnterior = useCallback(() => {
    setDiarioPerfil(diarioPerfilVazio);
    setComunidadePerfil(comunidadePerfilVazia);
    setAvaliacaoAutor(avaliacaoAutorVazia);
    setAvaliacaoDiario(avaliacaoDiarioVazia);
    setTopFiveObraIds([]);
    setTopFiveCurtidasTotal(0);
    setTopFiveCurtidoPorMim(false);
    setSeguindoUsuarioPerfil(false);
    setSeguidoresUsuarioPerfilTotal(0);
    setSeguindoUsuarioPerfilTotal(0);
    setEstadoRelacionamentoPerfil("nenhum");
    setEstadoBloqueioPerfil({ bloqueadoPorMim: false, bloqueadoPeloPerfil: false, existeBloqueio: false });
  }, [setDiarioPerfil, setComunidadePerfil, setAvaliacaoAutor, setAvaliacaoDiario,
    setTopFiveObraIds, setTopFiveCurtidasTotal, setTopFiveCurtidoPorMim,
    setSeguindoUsuarioPerfil, setSeguidoresUsuarioPerfilTotal, setSeguindoUsuarioPerfilTotal,
    setEstadoRelacionamentoPerfil, setEstadoBloqueioPerfil]);

  const versaoIdentidade = usePerfilAutorAuthIdentitySync({
    avatarInputRef,
    identidadeAutenticadaPerfilRef,
    versaoConsultaAutenticacaoPerfilRef,
    setPerfilUsuarioRemoto,
    setObras,
    setTotaisInteracoesObras,
    setAutoresSeguidos,
    setObrasFavoritas,
    setObrasConcluidas,
    setObrasSeguidasBiblioteca,
    setPerfisAutoresSalvos,
    setEditorPerfilAberto,
    setNomePerfilEditor,
    setUsernamePerfilEditor,
    setBioPerfilEditor,
    setAvatarPerfilEditor,
    setAvatarNomePerfilEditor,
    setAvatarArquivoPerfilEditor,
    setAvatarErro,
    setSalvandoEditorPerfil,
    setTopFiveCurtidaSalvando,
    setAvaliacaoDiario,
    setMensagemAcao,
    setCarregando,
    setUsuarioIdLogado,
    setAutenticacaoCarregada,
  });

  usePerfilAutorNotificationCountSync({
    usuarioNotificacoesId,
    usuarioIdLogado,
    setNotificacoesNaoLidasPerfil,
  });

  usePerfilAutorInteractionTotalsSync({
    obras,
    setTotaisInteracoesObras,
  });


  const { carregamentoAtual, erroCarregamento } = usePerfilAutorProfileLoadSync({
    autenticacaoCarregada,
    queryPerfilAtual,
    usuarioIdLogado,
    versaoIdentidade,
    limparEstadoPerfilAnterior,
    identidadeAutenticadaPerfilRef,
    setAbaPerfil,
    setAutorSelecionado,
    setAutorIdSelecionado,
    setMostrarDestaquesVisitante,
    setUsernameCabecalhoVisivel,
    setPerfilUsuarioRemoto,
    setObras,
    setAutoresSeguidos,
    setObrasFavoritas,
    setObrasConcluidas,
    setObrasSeguidasBiblioteca,
    setPerfisAutoresSalvos,
    setCarregando,
  });

  const {
    autorNaoEncontrado,
    perfilDoUsuarioLogado,
    perfilParaMostrar,
    perfilPertenceAoUsuario,
    redirecionandoParaLogin,
    perfilAutorId,
    perfilNome,
    obrasPerfil,
    totalObrasPerfil,
  } = useMemo(
    () =>
      obterEstadoAlvoPerfilAutor({
        obras,
        totaisInteracoesObras,
        perfilUsuarioRemoto,
        autorSelecionado,
        autorIdSelecionado,
        usuarioIdLogado,
        autenticacaoCarregada,
        carregamentoAtual,
      }),
    [
      obras,
      totaisInteracoesObras,
      perfilUsuarioRemoto,
      autorSelecionado,
      autorIdSelecionado,
      usuarioIdLogado,
      autenticacaoCarregada,
      carregamentoAtual,
    ],
  );
  const {
    temAvatarPerfilEditor,
    rotuloAcaoAvatar,
    rotuloSalvarEditor,
    inicialAvatarPerfilEditor,
    caracteresRestantesBioPerfil,
  } = obterEstadoVisualEditorPerfilAutor({
    avatarPerfilEditor,
    salvandoEditorPerfil,
    nomePerfilEditor,
    perfilNome,
    bioPerfilEditor,
  });

  usePerfilAutorLoginRedirect({
    redirecionandoParaLogin,
  });

  usePerfilAutorTopFiveStorageSync({
    perfilAutorId,
    usuarioIdLogado: carregamentoAtual ? usuarioIdLogado : "",
    setTopFiveObraIds,
  });

  usePerfilAutorTopFiveLikesSync({
    perfilAutorId,
    usuarioIdLogado: carregamentoAtual ? usuarioIdLogado : "",
    setTopFiveCurtidasTotal,
    setTopFiveCurtidoPorMim,
  });

  const { privacidadeAtual, erroPrivacidade } = usePerfilAutorPrivacySync({
    perfilAutorId,
    perfilPertenceAoUsuario,
    estadoRelacionamentoPerfil,
    usuarioIdLogado,
    versaoIdentidade,
    identidadeAutenticadaPerfilRef,
    setPermissoesAbasPerfil,
    setPrivacidadePerfilCarregando,
  });

  const {
    podeEditarPerfil,
    perfilVisitante,
    editorPerfilVisivel,
    editorSobreVisivel,
    bloqueadoPorMim,
    existeBloqueioPerfil,
    rotuloAcaoBloqueioPerfil,
    perfilBloqueadoEntreUsuarios,
    obrasPerfilVisivel,
    sobrePerfilVisivel,
    diarioPerfilVisivel,
    comunidadePerfilVisivel,
    bibliotecaPerfilVisivel,
    atividadesPerfilVisivel,
    totalAbasPerfilVisiveis,
    temAbasPerfilVisiveis,
    conteudoPrivadoBloqueado,
    primeiraAbaPerfilVisivel,
    bibliotecaPerfilAtiva,
    diarioPerfilAtivo,
    comunidadePerfilAtiva,
    sobrePerfilAtivo,
    obrasPerfilAtivo,
  } = obterEstadoVisualAcessoPerfilAutor({
    perfilPertenceAoUsuario,
    editorPerfilAberto,
    editorSobreAberto,
    estadoBloqueioPerfil,
    bloqueioPerfilSalvando,
    privacidadePerfilCarregando: privacidadePerfilCarregando || !privacidadeAtual,
    permissoesAbasPerfil,
    abaPerfil,
  });
  const menuBloqueioStyle = bloqueadoPorMim
    ? menuItemStyle
    : menuDangerItemStyle;

  usePerfilAutorCommunitySync({
    perfilAutorId,
    comunidadePerfilVisivel,
    perfilPertenceAoUsuario,
    setComunidadePerfil,
  });

  usePerfilAutorVisibleTabSync({
    abaPerfil,
    obrasPerfilVisivel,
    diarioPerfilVisivel,
    comunidadePerfilVisivel,
    sobrePerfilVisivel,
    bibliotecaPerfilVisivel,
    primeiraAbaPerfilVisivel,
    setAbaPerfil,
  });

  usePerfilAutorBlockStateSync({
    perfilAutorId,
    usuarioIdLogado,
    setEstadoBloqueioPerfil,
  });

  usePerfilAutorFollowStateSync({
    perfilAutorId,
    usuarioIdLogado,
    setEstadoRelacionamentoPerfil,
    setSeguindoUsuarioPerfil,
    setSeguidoresUsuarioPerfilTotal,
    setSeguindoUsuarioPerfilTotal,
  });

  const {
    autorChavePerfil,
    autorNormalizadoParaSeguir,
    seguindoAutor,
    seguidoresTotal,
    seguindoTotalPerfil,
    seguidoresPerfilHref,
    seguindoPerfilHref,
    obrasSeguidasPerfilHref,
    ariaLabelSeguimento,
    titleSeguimento,
    rotuloSeguimento,
    botaoSeguimentoAtivo,
    opacidadeBotaoSeguimento,
    cursorBotaoSeguimento,
  } = obterEstadoVisualSeguimentoPerfilAutor({
    perfilParaMostrar,
    autoresSeguidos,
    estadoRelacionamentoPerfil,
    seguindoUsuarioPerfil,
    seguidoresUsuarioPerfilTotal,
    seguindoUsuarioPerfilTotal,
    podeEditarPerfil,
    seguirUsuarioSalvando,
  });
  const estiloBaseBotaoSeguimento = botaoSeguimentoAtivo
    ? profileActiveButtonStyle
    : profilePrimaryButtonStyle;

  const {
    obrasConcluidasPerfilPorObrasDoAutor,
    perfilSalvoAutor,
    perfilUsuarioRemotoAtivo,
    bioPadraoAutor,
    bioAutorPersonalizada,
    bioAutor,
    bioSobrePersonalizada,
    entradaHistorietasPerfil,
    caracteresRestantesBioSobre,
    autorHandlePerfil,
    avatarAutor,
    mostrarDestaquesAutor,
    bioSobreAutorExibido,
    bioSobreAutorUserContent,
  } = obterEstadoVisualExibicaoAutorPerfil({
    perfilParaMostrar,
    totaisInteracoesObras,
    obrasConcluidas,
    perfilUsuarioRemoto,
    perfisAutoresSalvos,
    autorChavePerfil,
    autorNormalizadoParaSeguir,
    language,
  });

  const {
    publicacoesRecentesComunidade,
    comunidadeSemPublicacoesRecentes,
    erroComunidadePerfil,
    avisoComunidadeVazia,
    tituloComunidadePerfil,
    ariaLabelsEstatisticasComunidade,
    valoresEstatisticasComunidade,
    paddingInferiorPublicacaoComunidade,
  } = obterEstadoVisualComunidadePerfilAutor({
    comunidadePerfil,
    podeEditarPerfil,
    perfilNome,
    language,
  });
  const {
    dadosDenunciaPerfil,
    dadosDenunciaConteudoPerfil,
    denunciaPerfilVisivel,
    denunciaConteudoVisivel,
  } = obterEstadoVisualDenunciasPerfilAutor({
    perfilParaMostrar,
    alvoDenunciaConteudoPerfil,
    denunciaPerfilAberta,
    podeEditarPerfil,
  });

  const {
    compartilharObraPerfilAutor,
    copiarLinkPerfil,
    copiarUsernameCabecalho,
  } = usePerfilAutorShareActions({
    autorHandlePerfil,
    perfilParaMostrar,
    perfilUsuarioRemotoAtivo,
    setMensagemAcao,
    setMenuPerfilAberto,
    setObraMenuAbertoId,
  });
  const { abrirDenunciaPerfil, abrirDenunciaConteudoPerfil } =
    usePerfilAutorReportActions({
      podeEditarPerfil,
      perfilParaMostrar,
      setMensagemAcao,
      setMenuPerfilAberto,
      setDenunciaPerfilAberta,
      setObraMenuAbertoId,
      setAlvoDenunciaConteudoPerfil,
    });

  const { renderizarPublicacaoRecenteComunidade } =
    usePerfilAutorCommunityPostRenderer({
      paddingInferiorPublicacaoComunidade,
      perfilVisitante,
      abrirDenunciaConteudoPerfil,
    });
  const { abrirEditorPerfil, fecharEditorPerfil } =
    usePerfilAutorProfileEditorActions({
      podeEditarPerfil,
      perfilParaMostrar,
      perfilUsuarioRemotoAtivo,
      bioAutorPersonalizada,
      avatarAutor,
      avatarNomePerfil: perfilSalvoAutor.avatarNome || "",
      salvandoEditorPerfil,
      avatarInputRef,
      setNomePerfilEditor,
      setUsernamePerfilEditor,
      setBioPerfilEditor,
      setAvatarPerfilEditor,
      setAvatarNomePerfilEditor,
      setAvatarArquivoPerfilEditor,
      setAvatarErro,
      setMenuPerfilAberto,
      setEditorPerfilAberto,
    });
  const { salvarPerfilAutor } = usePerfilAutorProfileSaveActions({
    autorChavePerfil,
    perfisAutoresSalvos,
    usuarioIdLogado,
    perfilParaMostrar,
    podeEditarPerfil,
    perfilUsuarioRemotoAtivo,
    setPerfisAutoresSalvos,
    setPerfilUsuarioRemoto,
    setMensagemAcao,
  });

  const { atualizarBioSobreAutor, alternarDestaquesPerfil } =
    usePerfilAutorAboutActions({
      avatarAutor,
      perfilSalvoAutor,
      bioAutorPersonalizada,
      bioSobrePersonalizada,
      salvarPerfilAutor,
    });
  const {
    autorPodeReceberAvaliacao,
    perfilUsaAvaliacaoDiario,
    avaliacaoDiarioPrivada,
    avaliacaoResumoPerfilVisivel,
    avaliacaoResumoPerfil,
    avaliacaoResumoEhDiario,
    avaliacaoAutorAcaoVisivel,
    avaliacaoDiarioAcaoVisivel,
  } = obterEstadoVisualAvaliacaoPerfilAutor({
    perfilParaMostrar,
    podeEditarPerfil,
    avaliacaoAutor,
    avaliacaoDiario,
    autenticacaoCarregada,
  });

  const {
    obrasEmDestaque,
    temObrasEmDestaque,
    exibirSecaoDestaques,
    dadosCurtidaTopFive,
    mensagemTopFiveVazio,
  } = obterEstadoVisualDestaquesPerfilAutor({
    topFiveObraIds,
    obras,
    obrasPerfil,
    perfilPertenceAoUsuario,
    obrasPerfilVisivel,
    podeEditarPerfil,
    mostrarDestaquesAutor,
    mostrarDestaquesVisitante,
    topFiveCurtidoPorMim,
    topFiveCurtidasTotal,
    perfilNome,
  });

  const { alternarCurtidaTopFivePerfil } =
    usePerfilAutorTopFiveLikeActions({
      identidadeAutenticadaPerfilRef,
      perfilParaMostrar,
      usuarioIdLogado,
      topFiveCurtidaSalvando,
      topFiveCurtidoPorMim,
      setMensagemAcao,
      setTopFiveCurtidaSalvando,
      setTopFiveCurtidoPorMim,
      setTopFiveCurtidasTotal,
    });
  const botaoCurtidaTopFive = temObrasEmDestaque ? (
    <ProfileHighlightsLikeButton
      onClick={() => void alternarCurtidaTopFivePerfil()}
      salvando={topFiveCurtidaSalvando}
      curtido={topFiveCurtidoPorMim}
      totalFormatado={dadosCurtidaTopFive.totalFormatado}
      ariaLabel={dadosCurtidaTopFive.ariaLabel}
    />
  ) : null;
  const acoesTituloTopFive = podeEditarPerfil ? botaoCurtidaTopFive : null;
  const acoesCabecalhoTopFive = podeEditarPerfil ? (
    <ProfileHighlightsEditLink href="/perfil-autor/top-5" />
  ) : (
    botaoCurtidaTopFive
  );

  const { renderizarObraDestaquePerfilAutor } =
    usePerfilAutorHighlightRenderer();

  usePerfilAutorDiarySync({
    perfilParaMostrar,
    obras,
    obrasFavoritas,
    obrasConcluidas,
    obrasSeguidasBiblioteca,
    podeEditarPerfil,
    bibliotecaPerfilVisivel,
    abaPerfil,
    usuarioIdLogado,
    versaoSincronizacaoBiblioteca,
    permissoesAbasPerfil,
    diarioPerfilVisivel,
    atividadesPerfilVisivel,
    setDiarioPerfil,
  });

  const { renderizarItemDiarioPerfil } =
    usePerfilAutorDiaryItemRenderer(perfilAutorId);

  usePerfilAutorRatingSync({
    perfilParaMostrar,
    autorPodeReceberAvaliacao,
    usuarioIdLogado,
    perfilPertenceAoUsuario,
    setAvaliacaoAutor,
  });

  usePerfilAutorDiaryRatingSync({
    perfilParaMostrar,
    perfilUsuarioRemotoUserId: perfilUsuarioRemotoAtivo?.userId || "",
    perfilUsaAvaliacaoDiario,
    podeEditarPerfil,
    usuarioIdLogado,
    setAvaliacaoDiario,
  });

  const {
    obrasDoPerfilFiltradas,
    mensagemObrasVazias,
    tituloDiarioPerfil,
    itensDiarioTudo,
    atividadesDiarioPerfil,
    diarioPerfilCarregando,
    generosEspecialidadesPerfil,
    totalVisualizacoesPerfil,
    totalRascunhosPerfil,
    totalObrasSemCapitulosPerfil,
    temObrasSemCapitulosPerfil,
    obraMenuAberta,
  } = obterEstadoVisualConteudoPerfilAutor({
    perfilParaMostrar,
    perfilPertenceAoUsuario,
    totalObrasPerfil,
    podeEditarPerfil,
    perfilNome,
    diarioPerfil,
    obraMenuAbertoId,
  });

  const { renderizarObraPerfilAutor } = usePerfilAutorWorkItemRenderer({
    isDesktop,
    obraMenuAbertoId,
    setObraMenuAbertoId,
    totaisInteracoesObras,
  });


  const {
    obrasSeguidasPerfilTotal,
    obrasConcluidasPerfilTotal,
    itensBibliotecaAtivos,
    bibliotecaMenuAberto,
    mensagemBibliotecaVazia,
  } = obterEstadoVisualBibliotecaPerfilAutor({
    bibliotecaPerfilVisivel,
    diarioPerfil,
    atividadesDiarioPerfil,
    obras,
    obrasSeguidasBiblioteca,
    obrasConcluidas,
    obrasConcluidasPerfilPorObrasDoAutor,
    abaBibliotecaPerfil,
    bibliotecaMenuAbertoChave,
  });
  const { renderizarItemBiblioteca } = usePerfilAutorLibraryItemRenderer({
    isDesktop,
    totaisInteracoesObras,
    bibliotecaMenuAbertoChave,
    setBibliotecaMenuAbertoChave,
  });

  const {
    containerAtualStyle,
    heroAtualStyle,
    authorTopRowAtualStyle,
    avatarActionsAtualStyle,
    avatarSmallButtonAtualStyle,
    avatarRemoveButtonAtualStyle,
    profileHeaderAtualStyle,
    topWaterFadeAtualStyle,
    menuSheetAtualStyle,
    profileActionsExibicaoStyle,
    ariaLabelAlternarUsernameCabecalho,
    ariaLabelCopiarUsernameCabecalho,
    usernameExibidoCabecalho,
    comunidadeAutorHref,
    comunidadeAutorTeoriasHref,
    comunidadeAutorReviewsHref,
  } = obterEstadoVisualShellPerfilAutor({
    isDesktop,
    podeEditarPerfil,
    usernameCabecalhoVisivel,
    autorHandlePerfil,
    perfilNome,
  });

  const { salvarEdicaoPerfilAutor } =
    usePerfilAutorProfileEditorSaveActions({
      identidadeAutenticadaPerfilRef,
      perfilParaMostrar,
      usuarioIdLogado,
      podeEditarPerfil,
      nomePerfilEditor,
      usernamePerfilEditor,
      perfilUsuarioRemotoAtivo,
      avatarPerfilEditor,
      avatarArquivoPerfilEditor,
      avatarNomePerfilEditor,
      bioPerfilEditor,
      bioSobrePersonalizada,
      perfilSalvoAutor,
      perfisAutoresSalvos,
      autorChavePerfil,
      avatarInputRef,
      setMensagemAcao,
      setSalvandoEditorPerfil,
      setPerfisAutoresSalvos,
      setPerfilUsuarioRemoto,
      setObras,
      setAvatarPerfilEditor,
      setAvatarArquivoPerfilEditor,
      setEditorPerfilAberto,
    });


  const { avaliarAutor } = usePerfilAutorRatingActions({
    identidadeAutenticadaPerfilRef,
    perfilParaMostrar,
    autorPodeReceberAvaliacao,
    perfilPertenceAoUsuario,
    usuarioIdLogado,
    avaliacaoAutor,
    avisarLoginNecessario,
    setAvaliacaoAutor,
    setMensagemAcao,
  });

  const { avaliarDiarioPerfil } = usePerfilAutorDiaryRatingActions({
    identidadeAutenticadaPerfilRef,
    perfilParaMostrar,
    perfilUsaAvaliacaoDiario,
    perfilUsuarioRemotoAtivo,
    perfilPertenceAoUsuario,
    usuarioIdLogado,
    avaliacaoDiario,
    avisarLoginNecessario,
    setAvaliacaoDiario,
    setMensagemAcao,
  });

  const { alternarBloqueioPerfil } = usePerfilAutorBlockActions({
    podeEditarPerfil,
    perfilParaMostrar,
    bloqueioPerfilSalvando,
    usuarioIdLogado,
    estadoBloqueioPerfil,
    avisarLoginNecessario,
    setMenuPerfilAberto,
    setMensagemAcao,
    setBloqueioPerfilSalvando,
    setEstadoBloqueioPerfil,
    setSeguindoUsuarioPerfil,
    setEstadoRelacionamentoPerfil,
    setPermissoesAbasPerfil,
  });

  const { alternarSeguirAutor } = usePerfilAutorFollowActions({
    perfilParaMostrar,
    seguirUsuarioSalvando,
    usuarioIdLogado,
    estadoRelacionamentoPerfil,
    seguindoUsuarioPerfil,
    perfilDoUsuarioLogado,
    seguindoAutor,
    autoresSeguidos,
    avisarLoginNecessario,
    setMensagemAcao,
    setSeguirUsuarioSalvando,
    setEstadoRelacionamentoPerfil,
    setSeguindoUsuarioPerfil,
    setSeguidoresUsuarioPerfilTotal,
    setAutoresSeguidos,
  });

  const {
    dadosSheetObraPerfil,
    rotulosSheetObraPerfil,
    dadosSheetBibliotecaPerfil,
    metaSheetBibliotecaPerfil,
    rotulosSheetBibliotecaPerfil,
    rotuloRemoverSheetBibliotecaPerfil,
  } = obterEstadoVisualActionSheetsPerfilAutor({
    obraMenuAberta,
    totaisInteracoesObras,
    obrasFavoritas,
    obrasConcluidas,
    obrasSeguidasBiblioteca,
    language,
    bibliotecaMenuAberto,
    abaBibliotecaPerfil,
  });

  const estadoVisualPaginaPerfilAutor = obterEstadoVisualPaginaPerfilAutor({
    carregando,
    carregamentoAtual,
    privacidadeAtual: perfilPertenceAoUsuario || privacidadeAtual,
    erroCarregamento,
    erroPrivacidade,
    redirecionandoParaLogin,
    autorNaoEncontrado,
    perfilParaMostrar,
  });

  if (estadoVisualPaginaPerfilAutor === "carregando") {
    return (
      <ProfilePageState
        isDesktop={isDesktop}
        pageThemeStyle={pageThemeStyle}
        loadingLabel="Carregando perfil"
      />
    );
  }

  if (estadoVisualPaginaPerfilAutor === "erro-carregamento") {
    return (
      <ProfilePageState
        isDesktop={isDesktop}
        pageThemeStyle={pageThemeStyle}
        message="Não foi possível carregar o perfil agora."
      />
    );
  }

  if (estadoVisualPaginaPerfilAutor === "autor-nao-encontrado") {
    return (
      <ProfilePageState
        isDesktop={isDesktop}
        pageThemeStyle={pageThemeStyle}
        message="Perfil não encontrado"
      />
    );
  }

  if (estadoVisualPaginaPerfilAutor === "perfil-ausente") {
    return (
      <ProfilePageState
        isDesktop={isDesktop}
        pageThemeStyle={pageThemeStyle}
        message="Nenhum autor encontrado"
      />
    );
  }

  const perfilParaMostrarPronto = perfilParaMostrar!;

  return (
    <main style={pageThemeStyle}>
      <style>{`${historietasThemeCss}${perfilAutorThemeCss}`}</style>

      <div style={topWaterFadeAtualStyle} aria-hidden="true" />
      <section style={containerAtualStyle}>
        <ProfileHeader
          ariaLabelCopyUsername={ariaLabelCopiarUsernameCabecalho}
          ariaLabelToggleUsername={ariaLabelAlternarUsernameCabecalho}
          headerStyle={profileHeaderAtualStyle}
          menuOpen={menuPerfilAberto}
          onCopyUsername={copiarUsernameCabecalho}
          onOpenMenu={abrirMenuPerfil}
          onToggleUsername={alternarUsernameCabecalho}
          username={usernameExibidoCabecalho}
          usernameVisible={usernameCabecalhoVisivel}
        />

        {menuPerfilAberto && (
          <ProfileMenu
            ariaLabelNotificationBadge={ariaLabelBadgeNotificacoes}
            ariaLabelNotifications={ariaLabelNotificacoes}
            blockActionLabel={rotuloAcaoBloqueioPerfil}
            blockActionStyle={menuBloqueioStyle}
            blockSaving={bloqueioPerfilSalvando}
            communityHref={comunidadeAutorHref}
            hasUnreadNotifications={temNotificacoesNaoLidas}
            isOwner={podeEditarPerfil}
            notificationsUnreadFormatted={notificacoesNaoLidasFormatadas}
            onBlock={() => void alternarBloqueioPerfil()}
            onClose={fecharMenuPerfil}
            onCopyLink={() => void copiarLinkPerfil()}
            onReport={abrirDenunciaPerfil}
            onSignOut={() => void sairDaConta()}
            profileName={perfilNome}
            sheetStyle={menuSheetAtualStyle}
          />
        )}

        {editorPerfilVisivel && (
          <ProfileEditor
            actionLabel={rotuloAcaoAvatar}
            avatar={avatarPerfilEditor}
            avatarActionsStyle={avatarActionsAtualStyle}
            avatarError={avatarErro}
            avatarRemoveButtonStyle={avatarRemoveButtonAtualStyle}
            avatarSmallButtonStyle={avatarSmallButtonAtualStyle}
            bio={bioPerfilEditor}
            bioPlaceholder={bioPadraoAutor}
            disabled={salvandoEditorPerfil}
            fallbackInitial={inicialAvatarPerfilEditor}
            hasAvatar={temAvatarPerfilEditor}
            maxBioLength={BIO_MAX_LENGTH}
            name={nomePerfilEditor}
            onBioChange={(value) =>
              setBioPerfilEditor(
                limitarTextoPerfilAutor(value, BIO_MAX_LENGTH),
              )
            }
            onCancel={fecharEditorPerfil}
            onChooseImage={() => avatarInputRef.current?.click()}
            onClose={fecharEditorPerfil}
            onNameChange={(value) =>
              setNomePerfilEditor(limitarTextoPerfilAutor(value, 80))
            }
            onRemoveImage={removerAvatarAutor}
            onSave={() => void salvarEdicaoPerfilAutor()}
            onUsernameChange={(value) =>
              setUsernamePerfilEditor(normalizarUsernamePerfilAutor(value))
            }
            remainingBioCharacters={caracteresRestantesBioPerfil}
            saveLabel={rotuloSalvarEditor}
            sheetStyle={menuSheetAtualStyle}
            username={usernamePerfilEditor}
          />
        )}

        <ProfileReportModals
          profileOpen={denunciaPerfilVisivel}
          profileTargetId={dadosDenunciaPerfil.alvoId}
          profileTargetTitle={dadosDenunciaPerfil.alvoTitulo}
          profileTargetUrl={dadosDenunciaPerfil.alvoUrl}
          contentOpen={denunciaConteudoVisivel}
          contentTargetType={dadosDenunciaConteudoPerfil.alvoTipo}
          contentTargetId={dadosDenunciaConteudoPerfil.alvoId}
          contentTargetTitle={dadosDenunciaConteudoPerfil.alvoTitulo}
          onProfileClose={fecharDenunciaPerfil}
          onProfileSent={() => {
            fecharDenunciaPerfil();
            setMensagemAcao("Denúncia enviada para análise.");
          }}
          onContentClose={fecharDenunciaConteudo}
          onContentSent={() => {
            fecharDenunciaConteudo();
            setMensagemAcao("Denúncia enviada para análise.");
          }}
        />

        <ProfileHero
          heroStyle={heroAtualStyle}
          identityRowStyle={authorTopRowAtualStyle}
          avatarInputRef={avatarInputRef}
          onSelectAvatar={selecionarAvatarAutor}
          autorNome={perfilNome}
          avatar={avatarAutor}
          isDesktop={isDesktop}
          podeEditar={podeEditarPerfil}
          onEdit={abrirEditorPerfil}
          avaliacaoDiarioPrivada={avaliacaoDiarioPrivada}
          avaliacaoEhDiario={avaliacaoResumoEhDiario}
          avaliacaoMedia={avaliacaoResumoPerfil.media}
          avaliacaoTotal={avaliacaoResumoPerfil.total}
          avaliacaoVisivel={avaliacaoResumoPerfilVisivel}
          language={language}
          obrasSeguidasHref={obrasSeguidasPerfilHref}
          obrasSeguidasTotal={obrasSeguidasPerfilTotal}
          seguidoresHref={seguidoresPerfilHref}
          seguidoresTotal={seguidoresTotal}
          seguindoHref={seguindoPerfilHref}
          seguindoTotal={seguindoTotalPerfil}
          bioFallback={bioAutor}
          bioPersonalizada={bioAutorPersonalizada}
          actionsStyle={profileActionsExibicaoStyle}
          mostrarDestaquesAutor={mostrarDestaquesAutor}
          onShare={() => void copiarLinkPerfil()}
          onToggleOwnerHighlights={alternarDestaquesPerfil}
          existeBloqueio={existeBloqueioPerfil}
          onFollow={() => void alternarSeguirAutor()}
          followDisabled={seguirUsuarioSalvando}
          followAriaLabel={ariaLabelSeguimento}
          followTitle={titleSeguimento}
          followBaseStyle={estiloBaseBotaoSeguimento}
          followOpacity={opacidadeBotaoSeguimento}
          followCursor={cursorBotaoSeguimento}
          followLabel={rotuloSeguimento}
          mostrarDestaquesVisitante={mostrarDestaquesVisitante}
          obrasVisiveis={obrasPerfilVisivel}
          onToggleVisitorHighlights={alternarMostrarDestaquesVisitante}
          message={mensagemAcao}
        />

        {exibirSecaoDestaques && (
          <ProfileHighlightsPanel
            headerActions={acoesCabecalhoTopFive}
            isDesktop={isDesktop}
            message={mensagemTopFiveVazio}
            obras={obrasEmDestaque}
            renderObra={renderizarObraDestaquePerfilAutor}
            temObras={temObrasEmDestaque}
            titleActions={acoesTituloTopFive}
          />
        )}

        <ProfileRatingsPanel
          avaliacaoAutorAcaoVisivel={avaliacaoAutorAcaoVisivel}
          avaliacaoAutorMinhaNota={avaliacaoAutor.minhaNota}
          avaliacaoDiarioAcaoVisivel={avaliacaoDiarioAcaoVisivel}
          avaliacaoDiarioMinhaNota={avaliacaoDiario.minhaNota}
          avaliacaoDiarioSalvando={avaliacaoDiario.salvando}
          isDesktop={isDesktop}
          onAvaliarAutor={avaliarAutor}
          onAvaliarDiarioPerfil={avaliarDiarioPerfil}
        />

        {carregamentoAtual && autenticacaoCarregada && privacidadeAtual === true &&
          !privacidadePerfilCarregando && !perfilPertenceAoUsuario &&
          bibliotecaPerfilVisivel && !existeBloqueioPerfil &&
          !perfilBloqueadoEntreUsuarios && usuarioIdLogado && perfilAutorId && (
            <ProfileCommonStoriesSection
              key={`${versaoIdentidade}:${usuarioIdLogado}:${perfilAutorId}`}
              usuarioLogadoId={usuarioIdLogado}
              usuarioVisitadoId={perfilAutorId}
              language={language}
              isDesktop={isDesktop}
            />
          )}

        <ProfileNavigationPanel
          abaAtiva={abaPerfil}
          bibliotecaVisivel={bibliotecaPerfilVisivel}
          comunidadeVisivel={comunidadePerfilVisivel}
          conteudoPrivadoBloqueado={conteudoPrivadoBloqueado}
          diarioVisivel={diarioPerfilVisivel}
          obrasVisivel={obrasPerfilVisivel}
          perfilBloqueadoEntreUsuarios={perfilBloqueadoEntreUsuarios}
          sobreVisivel={sobrePerfilVisivel}
          temAbasPerfilVisiveis={temAbasPerfilVisiveis}
          totalAbasVisiveis={totalAbasPerfilVisiveis}
          onSelect={selecionarAbaPerfil}
        />

        <ProfileTabContent
          bibliotecaPerfilAtiva={bibliotecaPerfilAtiva}
          diarioPerfilAtivo={diarioPerfilAtivo}
          comunidadePerfilAtiva={comunidadePerfilAtiva}
          sobrePerfilAtivo={sobrePerfilAtivo}
          obrasPerfilAtivo={obrasPerfilAtivo}
          renderBiblioteca={() => (
            <ProfileLibraryPanel
            key={`${versaoIdentidade}:${usuarioIdLogado}:${perfilAutorId}`}
            abaAtiva={abaBibliotecaPerfil}
            isDesktop={isDesktop}
            perfilProprio={podeEditarPerfil}
            onSelect={setAbaBibliotecaPerfil}
            onFormatChange={() => setBibliotecaMenuAbertoChave("")}
            loading={diarioPerfilCarregando}
            empty={bibliotecaSemItensAtivosPerfilAutor(
              itensBibliotecaAtivos,
            )}
            emptyMessage={mensagemBibliotecaVazia}
            items={itensBibliotecaAtivos}
            renderItem={renderizarItemBiblioteca}
            />
          )}
          renderDiario={() => (
            <ProfileDiaryPanel
            isDesktop={isDesktop}
            title={tituloDiarioPerfil}
            href={criarHrefListaDiarioPerfilAutor(
              perfilAutorId,
            )}
            linkAriaLabel="Abrir tudo na página Listas"
            linkTitle="Ver tudo"
            linkLabel="+"
            getIsLoading={() => diarioPerfilCarregando}
            getIsEmpty={() => diarioSemItensPerfilAutor(itensDiarioTudo)}
            emptyMessage={obterMensagemDiarioVazioPerfilAutor(
              podeEditarPerfil,
            )}
            items={itensDiarioTudo}
            renderItem={renderizarItemDiarioPerfil}
            />
          )}
          renderComunidade={() => (
            <ProfileCommunityTab
            empty={comunidadeSemPublicacoesRecentes}
            emptyDescription={avisoComunidadeVazia.description}
            emptyTitle={avisoComunidadeVazia.title}
            error={erroComunidadePerfil}
            isDesktop={isDesktop}
            loading={comunidadePerfil.carregando}
            publicacoes={{
              href: comunidadeAutorHref,
              ariaLabel: ariaLabelsEstatisticasComunidade.publicacoes,
              value: valoresEstatisticasComunidade.publicacoes,
            }}
            publicacoesRecentes={publicacoesRecentesComunidade}
            renderPost={renderizarPublicacaoRecenteComunidade}
            reviews={{
              href: comunidadeAutorReviewsHref,
              ariaLabel: ariaLabelsEstatisticasComunidade.reviews,
              value: valoresEstatisticasComunidade.reviews,
            }}
            teorias={{
              href: comunidadeAutorTeoriasHref,
              ariaLabel: ariaLabelsEstatisticasComunidade.teorias,
              value: valoresEstatisticasComunidade.teorias,
            }}
            title={tituloComunidadePerfil}
            />
          )}
          renderSobre={() => (
            <ProfileAboutSection
            heroTitle={obterTituloSobrePerfilAutor(perfilNome)}
            heroText={bioSobreAutorExibido}
            heroUserContent={bioSobreAutorUserContent}
            heroCanEdit={podeEditarPerfil}
            onToggleHeroEditor={alternarEditorSobre}
            heroEditorVisible={editorSobreVisivel}
            heroEditorValue={perfilSalvoAutor.sobreBio}
            onHeroEditorChange={(event) =>
              atualizarBioSobreAutor(event.target.value)
            }
            heroEditorPlaceholder={bioAutor}
            heroEditorMaxLength={SOBRE_BIO_MAX_LENGTH}
            heroEditorRemainingCharacters={caracteresRestantesBioSobre}
            generosEspecialidadesPerfil={generosEspecialidadesPerfil}
            totalPublicadas={compactarNumeroPerfilAutor(
              perfilParaMostrarPronto.totalPublicadas,
            )}
            totalCapitulos={compactarNumeroPerfilAutor(
              perfilParaMostrarPronto.totalCapitulos,
            )}
            totalCurtidas={compactarNumeroPerfilAutor(
              perfilParaMostrarPronto.totalCurtidas,
            )}
            totalVisualizacoes={compactarNumeroPerfilAutor(
              totalVisualizacoesPerfil,
            )}
            totalObras={totalObrasPerfil}
            totalRascunhos={totalRascunhosPerfil}
            totalComentarios={perfilParaMostrarPronto.totalComentarios}
            totalConcluidas={obrasConcluidasPerfilTotal}
            mostrarObrasSemCapitulos={temObrasSemCapitulosPerfil}
            totalObrasSemCapitulos={totalObrasSemCapitulosPerfil}
            memberSince={entradaHistorietasPerfil}
            showRecentActivity={atividadesPerfilVisivel}
            recentActivityExpanded={atividadeSobreAberta}
            recentActivityLoading={diarioPerfilCarregando}
            recentActivityItems={atividadesDiarioPerfil}
            onToggleRecentActivity={alternarAtividadeSobre}
            />
          )}
          renderObras={() => (
            <ProfileWorksPanel
            empty={obrasSemResultadosPerfilAutor(obrasDoPerfilFiltradas)}
            emptyMessage={mensagemObrasVazias}
            isDesktop={isDesktop}
            obras={obrasDoPerfilFiltradas}
            renderObra={renderizarObraPerfilAutor}
            />
          )}
        />

        <ProfileActionSheets
          bibliotecaMenuAberto={bibliotecaMenuAberto}
          dadosSheetBibliotecaPerfil={dadosSheetBibliotecaPerfil}
          dadosSheetObraPerfil={dadosSheetObraPerfil}
          exibirAcoesVisitante={perfilVisitante}
          metaSheetBibliotecaPerfil={metaSheetBibliotecaPerfil}
          obraMenuAberta={obraMenuAberta}
          rotuloRemoverSheetBibliotecaPerfil={rotuloRemoverSheetBibliotecaPerfil}
          rotulosSheetBibliotecaPerfil={rotulosSheetBibliotecaPerfil}
          rotulosSheetObraPerfil={rotulosSheetObraPerfil}
          onCloseBiblioteca={fecharMenuBiblioteca}
          onCloseObra={fecharMenuObra}
          onReadBiblioteca={fecharMenuBiblioteca}
          onReadObra={fecharMenuObra}
          onRemoveBiblioteca={() => {
            fecharMenuBiblioteca();
            void removerItemBibliotecaPerfil(bibliotecaMenuAberto!);
          }}
          onReportObra={() =>
            abrirDenunciaConteudoPerfil(
              "obra",
              obraMenuAberta!.id,
              obraMenuAberta!.titulo,
            )
          }
          onShareBiblioteca={() => {
            fecharMenuBiblioteca();
            void compartilharObraPerfilAutor(bibliotecaMenuAberto!.obra);
          }}
          onShareObra={() => void compartilharObraPerfilAutor(obraMenuAberta!)}
          onToggleBibliotecaCompleted={() => {
            fecharMenuBiblioteca();
            void alternarConcluidoObra(bibliotecaMenuAberto!.obra.id);
          }}
          onToggleBibliotecaFavorite={() => {
            fecharMenuBiblioteca();
            void alternarFavoritoObra(bibliotecaMenuAberto!.obra.id);
          }}
          onToggleBibliotecaWantToRead={() => {
            fecharMenuBiblioteca();
            void alternarObraSeguindoBibliotecaPerfil(
              bibliotecaMenuAberto!.obra,
              !dadosSheetBibliotecaPerfil!.obraNoQueroLer,
            );
          }}
          onToggleObraCompleted={() => {
            fecharMenuObra();
            void alternarConcluidoObra(obraMenuAberta!.id);
          }}
          onToggleObraFavorite={() => {
            fecharMenuObra();
            void alternarFavoritoObra(obraMenuAberta!.id);
          }}
        />

      </section>
    </main>
  );
}

export default function PerfilAutorPage() {
  return (
    <>
      <PerfilAutorLanguageBridge />
      <Suspense
      fallback={
        <main style={pageStyle}>
          <style>{`${historietasThemeCss}${perfilAutorThemeCss}`}</style>
          <LoadingSpinner label="Carregando perfil" />
        </main>
      }
    >
      <PerfilAutorPageContent />
      </Suspense>
    </>
  );
}
