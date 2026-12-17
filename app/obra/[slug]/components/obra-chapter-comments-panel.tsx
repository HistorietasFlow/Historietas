"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { usePathname, useRouter } from "next/navigation";
import DenunciaModal from "../../../../components/DenunciaModal";
import { supabase } from "../../../../lib/supabase/client";
import type { HistorietasLanguage } from "../../../../lib/i18n";
import ComentariosCapituloSheet, { type ComentarioCapituloPublico } from "../../../ler-capitulo/components/ler-capitulo-comments-sheet";
import { LerCapituloLanguageBridge } from "../../../ler-capitulo/components/ler-capitulo-language-bridge";
import { useLerCapituloCommentsBodyLock } from "../../../ler-capitulo/hooks/use-ler-capitulo-comments-body-lock";
import { useLerCapituloCommentsSpoilerAccess } from "../../../ler-capitulo/hooks/use-ler-capitulo-comments-spoiler-access";
import { criarAcoesComentariosCapitulo } from "../../../ler-capitulo/lib/ler-capitulo-comment-actions";
import {
  carregarComentariosCapituloSupabase, carregarPerfilComentarioLeitor, obterTextoRegistroLeitor,
  type PerfilComentarioLeitor,
} from "../../../ler-capitulo/lib/ler-capitulo-comments-read-loader";
import {
  salvarComentarioCapituloSupabase, TABELA_COMENTARIOS_CAPITULOS_CURTIDAS,
} from "../../../ler-capitulo/lib/ler-capitulo-comment-persistence";
import {
  aplicarCurtidasComentariosCapitulosLocais, salvarCurtidaComentarioCapituloLocal,
} from "../../../ler-capitulo/lib/ler-capitulo-local-storage";
import type { AlvoDenunciaLeitor } from "../../../ler-capitulo/lib/ler-capitulo-report-actions";
import { criarRegistrarNotificacaoInteracaoCapituloSupabase } from "../../../ler-capitulo/lib/ler-capitulo-social-persistence";
import { execucaoIdentidadeObraEstaAtual, type IdentidadeAutenticadaObra } from "../lib/obra-auth-identity";
import { textosComentariosCapitulo } from "../lib/obra-chapter-comments-text";
import type { ObraDinamica } from "../lib/obra-data-utils";
import type { CapituloDinamico } from "../lib/obra-reading-utils";

type Props = {
  obra: Pick<ObraDinamica, "id" | "autorId">;
  capitulo: CapituloDinamico;
  usuarioId: string;
  versaoIdentidade: number;
  identidadeRef: RefObject<IdentidadeAutenticadaObra>;
  perfilUsuario: { nome: string; avatar: string } | null;
  language: HistorietasLanguage;
  isDesktop: boolean;
  onFechar: () => void;
  onQuantidadeAlterada: () => void;
};

export default function ObraChapterCommentsPanel({
  obra, capitulo, usuarioId, versaoIdentidade, identidadeRef, perfilUsuario,
  language, isDesktop, onFechar, onQuantidadeAlterada,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [comentarios, setComentarios] = useState<ComentarioCapituloPublico[]>([]);
  const [carregamento, setCarregamento] = useState<"pronto" | "falhou" | null>(null);
  const [status, setStatus] = useState("");
  const [perfil, setPerfil] = useState<PerfilComentarioLeitor | null>(null);
  const [denuncia, setDenuncia] = useState<AlvoDenunciaLeitor | null>(null);
  const acoes = useRef(new Set<string>());
  const aberto = useRef(false);
  const identidade = useMemo(() => ({ usuarioId, versao: versaoIdentidade }), [usuarioId, versaoIdentidade]);
  const textos = textosComentariosCapitulo(language, capitulo.numero);

  useLayoutEffect(() => {
    aberto.current = true;
    return () => { aberto.current = false; };
  }, []);

  function vigente() {
    return aberto.current && window.location.pathname === pathname &&
      execucaoIdentidadeObraEstaAtual({
        cancelada: false, identidadeEsperada: identidade, identidadeAtual: identidadeRef.current,
      });
  }

  useLerCapituloCommentsBodyLock(true);
  const { comentariosLiberados, revelarComentarios } = useLerCapituloCommentsSpoilerAccess({
    obraId: obra.id, capituloId: capitulo.id, aberto: true,
    lidoCapituloSalvando: false, dadosDaIdentidadeAtual: true, versaoConta: versaoIdentidade,
    identidadeDadosAplicada: identidade, identidadeAutenticadaLeitorRef: identidadeRef,
  });

  useEffect(() => {
    if (!comentariosLiberados) return;
    let cancelada = false;
    const atual = () => window.location.pathname === pathname && execucaoIdentidadeObraEstaAtual({
      cancelada, identidadeEsperada: identidade, identidadeAtual: identidadeRef.current,
    });

    void carregarComentariosCapituloSupabase(capitulo.id, usuarioId, {
      aplicarCurtidasComentariosCapitulosLocais, TABELA_COMENTARIOS_CAPITULOS_CURTIDAS, propagarFalha: true,
    }).then(dados => {
      if (!atual()) return;
      setComentarios(dados);
      setCarregamento("pronto");
    }).catch(() => {
      if (!atual()) return;
      setComentarios([]);
      setCarregamento("falhou");
    });

    return () => { cancelada = true; };
  }, [capitulo.id, comentariosLiberados, identidade, identidadeRef, pathname, usuarioId]);

  async function obterUsuarioLogadoIdAtual() {
    if (!usuarioId) return "";
    const { data, error } = await supabase.auth.getUser();
    return !error && vigente() && data.user?.id === usuarioId ? usuarioId : "";
  }

  // Ações do Leitor, com o destino público do capítulo para notificações e a obra como retorno do login.
  const criarHrefCapitulo = () => capitulo.href;
  function criarAcoes() {
    return criarAcoesComentariosCapitulo({
      supabase, obraId: obra.id, capituloId: capitulo.id, obraAtual: obra, capituloAtual: capitulo,
      comentariosCapitulo: comentarios, router,
      iniciarAcaoComentariosCapitulo: chave => {
        if (!comentariosLiberados || acoes.current.has(chave)) return false;
        acoes.current.add(chave);
        return true;
      },
      finalizarAcaoComentariosCapitulo: chave => { acoes.current.delete(chave); },
      obterUsuarioLogadoIdAtual,
      execucaoIdentidadeAcaoEstaAtual: vigente,
      criarLoginHrefLeitor: () => `/login?${new URLSearchParams({ redirectTo: pathname })}`,
      criarHrefLeituraCapituloLeitor: criarHrefCapitulo,
      carregarPerfilComentarioLeitor, salvarComentarioCapituloSupabase, obterTextoRegistroLeitor,
      registrarNotificacaoInteracaoCapituloSupabase: criarRegistrarNotificacaoInteracaoCapituloSupabase(criarHrefCapitulo),
      salvarCurtidaComentarioCapituloLocal, TABELA_COMENTARIOS_CAPITULOS_CURTIDAS,
      setComentarioStatus: setStatus, setMensagemAcao: setStatus,
      setPerfilComentarioLeitor: setPerfil, setComentariosCapitulo: setComentarios,
      onQuantidadeAlterada,
    });
  }

  function denunciarComentario(comentarioId: string) {
    const comentario = comentarios.find(item => item.id === comentarioId);
    if (!comentariosLiberados || !vigente() || !usuarioId || !comentario) return;
    setDenuncia({
      alvoTipo: "comentario_capitulo", alvoId: comentario.id, alvoTitulo: `Comentário de ${comentario.nome}`,
    });
  }

  return (
    <>
      <LerCapituloLanguageBridge />
      <ComentariosCapituloSheet
        titulo={textos.titulo}
        erroCarregamento={carregamento === "falhou" ? textos.erro : undefined}
        post={denuncia ? null : { id: capitulo.id, comentarios: comentariosLiberados ? comentarios : [] }}
        comentariosLiberados={comentariosLiberados}
        onRevelarComentarios={revelarComentarios}
        podeComentar={Boolean(usuarioId && comentariosLiberados && carregamento === "pronto")}
        usuarioId={usuarioId}
        obraAutorId={obra.autorId || ""}
        usuarioNome={perfil?.nome || perfilUsuario?.nome || ""}
        usuarioAvatar={perfil?.avatar || perfilUsuario?.avatar || ""}
        erroInteracao={status}
        carregando={comentariosLiberados && carregamento === null}
        isDesktop={isDesktop}
        onFechar={onFechar}
        onEnviar={(...args) => criarAcoes().enviarComentarioCapitulo(...args)}
        onCurtirComentario={(...args) => criarAcoes().alternarCurtidaComentarioCapitulo(...args)}
        onRemoverComentario={(...args) => criarAcoes().removerComentarioCapitulo(...args)}
        onDenunciarComentario={denunciarComentario}
      />
      {denuncia ? (
        <DenunciaModal aberto alvoTipo={denuncia.alvoTipo} alvoId={denuncia.alvoId}
          alvoTitulo={denuncia.alvoTitulo} onFechar={() => setDenuncia(null)} />
      ) : null}
    </>
  );
}
