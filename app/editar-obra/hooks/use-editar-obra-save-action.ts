import { useRef } from "react";
import type { ClimaHistoria } from "../../../lib/climaHistoria";
import type { useEditarObraEditorial } from "./use-editar-obra-editorial";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import type { AvisoConteudo18 } from "../../../lib/historietasAdultContent";
import { carregarBackupArquivosObras } from "../lib/editar-obra-file-backup-storage";
import {
  removerArquivosStorageEdicaoObra,
  type ArquivoStorageEdicaoObra,
} from "../lib/editar-obra-remote-storage";
import { sincronizarDiarioEdicaoObra } from "../lib/editar-obra-diary-sync";
import { validarFormularioEdicaoObra } from "../lib/editar-obra-form-validation";
import { obterIdentidadeSalvamentoEdicaoObra } from "../lib/editar-obra-save-auth-identity";
import { confirmarPropriedadeObraParaSalvamentoEdicao } from "../lib/editar-obra-save-work-ownership";
import { prepararValoresSalvamentoEdicaoObra } from "../lib/editar-obra-save-preparation";
import {
  prepararEEnviarAssetsEdicaoObra,
  type ArquivoAntigoEdicaoObra,
} from "../lib/editar-obra-save-assets-preparation";
import { atualizarObraRemotaEdicaoObra } from "../lib/editar-obra-remote-update";
import { persistirObraLocalEBackupEdicaoObra } from "../lib/editar-obra-local-persistence";
import type { ArquivoObraLocal, ObraLocal } from "../types";

type RouterEditarObra = {
  replace: (href: string) => void;
};

type UseEditarObraSaveActionProps = {
  router: RouterEditarObra;
  editorial: ReturnType<typeof useEditarObraEditorial>;
  climaHistoria?: ClimaHistoria | null;
  onClimaSalvo?: (clima: ClimaHistoria | "") => void;
  processando: boolean;
  titulo: string;
  autor: string;
  autorProfileAtivo: string;
  generoFinal: string;
  generoEhPersonalizado: boolean;
  generoPersonalizadoValido: boolean;
  formatoFinal: string;
  formatoEhPersonalizado: boolean;
  formatoPersonalizadoValido: boolean;
  tagPersonalizadaValida: boolean;
  classificacaoIndicativa: string;
  avisosConteudo18: AvisoConteudo18[];
  sinopse: string;
  tagsTratadas: string[];
  obraId: string;
  obras: ObraLocal[];
  capa: string;
  capaNome: string;
  capaArquivo: File | null;
  capaRemovidaManualmente: boolean;
  arquivoObra: ArquivoObraLocal | null;
  arquivoObraArquivo: File | null;
  arquivoObraRemovidoManualmente: boolean;
  setErro: Dispatch<SetStateAction<string>>;
  setSalvou: Dispatch<SetStateAction<boolean>>;
  setProcessando: Dispatch<SetStateAction<boolean>>;
  setNomeAutorProfile: Dispatch<SetStateAction<string>>;
  setObras: Dispatch<SetStateAction<ObraLocal[]>>;
  setAutor: Dispatch<SetStateAction<string>>;
  setCapa: Dispatch<SetStateAction<string>>;
  setCapaNome: Dispatch<SetStateAction<string>>;
  setCapaArquivo: Dispatch<SetStateAction<File | null>>;
  setCapaRemovidaManualmente: Dispatch<SetStateAction<boolean>>;
  setArquivoObra: Dispatch<SetStateAction<ArquivoObraLocal | null>>;
  setArquivoObraArquivo: Dispatch<SetStateAction<File | null>>;
  setArquivoObraRemovidoManualmente: Dispatch<SetStateAction<boolean>>;
};

export function useEditarObraSaveAction({
  router,
  editorial,
  climaHistoria,
  onClimaSalvo,
  processando,
  titulo,
  autor,
  autorProfileAtivo,
  generoFinal,
  generoEhPersonalizado,
  generoPersonalizadoValido,
  formatoFinal,
  formatoEhPersonalizado,
  formatoPersonalizadoValido,
  tagPersonalizadaValida,
  classificacaoIndicativa,
  avisosConteudo18,
  sinopse,
  tagsTratadas,
  obraId,
  obras,
  capa,
  capaNome,
  capaArquivo,
  capaRemovidaManualmente,
  arquivoObra,
  arquivoObraArquivo,
  arquivoObraRemovidoManualmente,
  setErro,
  setSalvou,
  setProcessando,
  setNomeAutorProfile,
  setObras,
  setAutor,
  setCapa,
  setCapaNome,
  setCapaArquivo,
  setCapaRemovidaManualmente,
  setArquivoObra,
  setArquivoObraArquivo,
  setArquivoObraRemovidoManualmente,
}: UseEditarObraSaveActionProps) {
  const envioEmAndamento = useRef(false);
  const escritaConfirmada = useRef<{ vigente: () => boolean } | null>(null);
  async function salvarEdicao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const capturaEditorial = editorial.capturar();
    if (processando || envioEmAndamento.current || !capturaEditorial.podeSalvar) {
      return;
    }

    if (escritaConfirmada.current?.vigente()) {
      setErro("A alteração já foi confirmada no servidor. Recarregue a página antes de salvar novamente.");
      setSalvou(false);
      return;
    }
    const erroValidacao = validarFormularioEdicaoObra({
      titulo,
      autor,
      autorProfileAtivo,
      generoFinal,
      generoEhPersonalizado,
      generoPersonalizadoValido,
      formatoFinal,
      formatoEhPersonalizado,
      formatoPersonalizadoValido,
      tagPersonalizadaValida,
      classificacaoIndicativa,
      avisosConteudo18,
      sinopse,
    });

    if (erroValidacao) {
      setErro(erroValidacao);
      setSalvou(false);

      return;
    }

    envioEmAndamento.current = true;
    setProcessando(true);
    setSalvou(false);
    setErro("");

    const valoresSalvamento = prepararValoresSalvamentoEdicaoObra({
      titulo,
      autor,
      autorProfileAtivo,
      generoFinal,
      formatoFinal,
      classificacaoIndicativa,
      avisosConteudo18,
      sinopse,
      tagsTratadas,
    });
    const {
      tituloFinal,
      autorFormularioFinal,
      generoFinalSalvo,
      formatoFinalSalvo,
      classificacaoFinal,
      capaBloqueadaPorClassificacao,
      avisosConteudoFinal,
      sinopseFinal,
      tagsFinais,
    } = valoresSalvamento;
    let autorFinal = valoresSalvamento.autorFinal;
    const agora = new Date().toISOString();

    try {
      const identidadeSalvamento = await obterIdentidadeSalvamentoEdicaoObra({
        obraId,
        autorFormularioFinal,
        router,
        setErro,
      });

      if (!identidadeSalvamento) {
        return;
      }

      const { userId, nomeProfileAtualizado } = identidadeSalvamento;
      if (!capturaEditorial.vigente() || (capturaEditorial.confirmado &&
        (capturaEditorial.confirmado.id !== obraId || capturaEditorial.confirmado.userId !== userId))) return;
      autorFinal = nomeProfileAtualizado || autorFinal;
      setNomeAutorProfile(nomeProfileAtualizado);

      const backupArquivosObras = carregarBackupArquivosObras(userId);
      const confirmacaoPropriedade =
        await confirmarPropriedadeObraParaSalvamentoEdicao({
          obras,
          obraId,
          userId,
          setErro,
          setSalvou,
        });

      if (!confirmacaoPropriedade) {
        return;
      }

      if (!capturaEditorial.vigente()) return;
      const { obraLocalAtual, obraRemotaAtual } = confirmacaoPropriedade;
      let capaFinal = "";
      let capaNomeFinal = "";
      let arquivoObraFinal: ArquivoObraLocal | null = null;
      const arquivosNovosEnviados: ArquivoStorageEdicaoObra[] = [];
      let arquivosAntigosParaRemover: ArquivoAntigoEdicaoObra[] = [];

      try {
        const assetsPreparados = await prepararEEnviarAssetsEdicaoObra({
          capa,
          capaNome,
          arquivoObra,
          obraRemotaAtual,
          obraLocalAtual,
          backupArquivosObras,
          capaRemovidaManualmente,
          arquivoObraRemovidoManualmente,
          capaBloqueadaPorClassificacao,
          capaArquivo,
          arquivoObraArquivo,
          userId,
          agora,
          arquivosNovosEnviados,
        });
        capaFinal = assetsPreparados.capaFinal;
        capaNomeFinal = assetsPreparados.capaNomeFinal;
        arquivoObraFinal = assetsPreparados.arquivoObraFinal;
        arquivosAntigosParaRemover =
          assetsPreparados.arquivosAntigosParaRemover;

      } catch (erroSupabase) {
        await removerArquivosStorageEdicaoObra(
          arquivosNovosEnviados.map((arquivo) => ({
            bucket: arquivo.bucket,
            caminho: arquivo.caminho,
          })),
        );

        const mensagemSupabase =
          erroSupabase instanceof Error
            ? erroSupabase.message
            : "Não consegui atualizar a obra no Supabase.";

        throw new Error(mensagemSupabase);
      }

      if (!capturaEditorial.vigente()) return;
      const resultadoRemoto = await atualizarObraRemotaEdicaoObra({
        climaHistoria,
        obraId,
        userId,
        tituloFinal,
        autorFinal,
        generoFinalSalvo,
        formatoFinalSalvo,
        classificacaoFinal,
        avisosConteudoFinal,
        sinopseFinal,
        tagsFinais,
        capaFinal,
        capaNomeFinal,
        arquivoObraFinal,
        agora,
        arquivosNovosEnviados,
        vigente: capturaEditorial.vigente,
        editorial: capturaEditorial.confirmado && capturaEditorial.escolha !== capturaEditorial.confirmado.status
          ? { confirmado: capturaEditorial.confirmado, escolha: capturaEditorial.escolha } : undefined,
      });
      if (!capturaEditorial.vigente()) return;
      capturaEditorial.concluir(resultadoRemoto);
      if (resultadoRemoto.estado !== "confirmada" || !capturaEditorial.vigente()) {
        setSalvou(false);
        return;
      }

      escritaConfirmada.current = capturaEditorial;
      await removerArquivosStorageEdicaoObra(arquivosAntigosParaRemover);

      if (!capturaEditorial.vigente()) return;
      const novasObrasDoUsuario = persistirObraLocalEBackupEdicaoObra({
        obras,
        obraId,
        tituloFinal,
        autor: autorFinal,
        genero: generoFinalSalvo,
        formato: formatoFinalSalvo,
        classificacaoIndicativa: classificacaoFinal,
        avisosConteudo: avisosConteudoFinal,
        sinopse: sinopseFinal,
        tags: tagsFinais,
        capa: capaFinal,
        capaNome: capaNomeFinal,
        arquivoObra: arquivoObraFinal,
        userId,
        arquivoObraRemovidoManualmente,
        obraLocalAtual,
      });

      await sincronizarDiarioEdicaoObra({
        userId,
        novasObrasDoUsuario,
        obraId,
        atualizadoEm: agora,
      });

      if (!capturaEditorial.vigente()) return;
      setObras(novasObrasDoUsuario);
      setAutor(autorFinal);
      setCapa(capaFinal);
      setCapaNome(capaNomeFinal);
      setCapaArquivo(null);
      setCapaRemovidaManualmente(false);
      setArquivoObra(arquivoObraFinal);
      setArquivoObraArquivo(null);
      setArquivoObraRemovidoManualmente(false);
      escritaConfirmada.current = null;
      if (climaHistoria !== undefined) onClimaSalvo?.(climaHistoria ?? "");
      setSalvou(true);


    } catch (erroDesconhecido) {
      if (!capturaEditorial.vigente()) return;
      const mensagem =
        erroDesconhecido instanceof Error
          ? erroDesconhecido.message
          : "Não consegui salvar as alterações. Tente usar uma capa/arquivo menor ou atualizar a página e salvar novamente.";

      setErro(escritaConfirmada.current?.vigente()
        ? "A alteração foi confirmada no servidor, mas a persistência local falhou. Recarregue a página antes de salvar novamente."
        : mensagem);
      setSalvou(false);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } finally {
      envioEmAndamento.current = false;
      setProcessando(false);
    }
  }

  return { salvarEdicao };
}

