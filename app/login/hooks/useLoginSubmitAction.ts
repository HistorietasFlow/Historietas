import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { HistorietasLanguage } from "../../../lib/i18n";
import { registrarAceiteTermosPublicacao } from "../../../lib/aceiteTermos";
import { criarContaLogin } from "../actions/criar-conta-login";
import { entrarComPasskeyLogin } from "../actions/entrar-com-passkey-login";
import { entrarComSenhaLogin } from "../actions/entrar-com-senha-login";
import { finalizarAutenticacaoLogin } from "../actions/finalizar-autenticacao-login";
import { solicitarRecuperacaoSenhaLogin } from "../actions/solicitar-recuperacao-senha-login";
import { formatarErroAuth } from "../lib/login-auth-error-formatter";
import { prepararFormularioLogin } from "../lib/login-form-preparation";
import { validarFormularioLogin } from "../lib/login-form-validation";
import type { LoginTranslationKey } from "../lib/login-translations";

type UseLoginSubmitActionParams = {
  router: {
    replace: (href: string) => void;
    refresh: () => void;
  };
  language: HistorietasLanguage;
  t: (key: LoginTranslationKey) => string;
  email: string;
  nome: string;
  senha: string;
  criandoConta: boolean;
  recuperandoSenha: boolean;
  aceitouTermos: boolean;
  cientePrivacidade: boolean;
  carregando: boolean;
  passkeyDisponivel?: boolean;
  salvarProfile: (
    userId: string,
    nomeInformado: string,
    emailInformado: string,
    userMetadata?: Record<string, unknown> | null,
  ) => Promise<{ ok: boolean }>;
  setModo: (modo: "entrar" | "criar" | "recuperar") => void;
  setSenha: (senha: string) => void;
  setAceitouTermos: (aceitouTermos: boolean) => void;
  setCientePrivacidade: (cientePrivacidade: boolean) => void;
  setCarregando: (carregando: boolean) => void;
  setErro: (erro: string) => void;
  setAviso: (aviso: string) => void;
};

export function useLoginSubmitAction({
  router,
  language,
  t,
  email,
  nome,
  senha,
  criandoConta,
  recuperandoSenha,
  aceitouTermos,
  cientePrivacidade,
  carregando,
  passkeyDisponivel = false,
  salvarProfile,
  setModo,
  setSenha,
  setAceitouTermos,
  setCientePrivacidade,
  setCarregando,
  setErro,
  setAviso,
}: UseLoginSubmitActionParams) {
  const fluxo = useRef({ ativo: false, versao: 0, enviando: false, redirecionado: false, perfilPendente: "" });
  const passkeyAbort = useRef<AbortController | null>(null);
  const [continuacaoPendente, setContinuacaoPendente] = useState(false);
  const [passkeyEmAndamento, setPasskeyEmAndamento] = useState(false);

  useEffect(() => {
    const atual = fluxo.current;
    atual.ativo = true;
    return () => {
      atual.ativo = false;
      atual.versao += 1;
      passkeyAbort.current?.abort();
    };
  }, []);

  const capturarNavegacao = useCallback(() => {
    const versao = fluxo.current.versao;
    return () => fluxo.current.ativo && fluxo.current.versao === versao &&
      !fluxo.current.enviando && !fluxo.current.redirecionado && !fluxo.current.perfilPendente;
  }, []);

  const finalizarLogin = useCallback((userId: string) => {
    if (!fluxo.current.ativo || fluxo.current.redirecionado) return;
    fluxo.current.redirecionado = true;
    fluxo.current.perfilPendente = "";
    setContinuacaoPendente(false);
    finalizarAutenticacaoLogin({ userId, router });
  }, [router]);

  const prepararContinuacao = useCallback((userId: string) => {
    if (!fluxo.current.ativo || fluxo.current.redirecionado) return;
    fluxo.current.perfilPendente = userId;
    setContinuacaoPendente(true);
  }, []);

  function continuarLogin() {
    const userId = fluxo.current.perfilPendente;
    if (userId) finalizarLogin(userId);
  }

  async function enviarFormulario(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await autenticar();
  }

  async function entrarComPasskey() {
    if (!passkeyDisponivel || criandoConta || recuperandoSenha) return;
    await autenticar(new AbortController());
  }

  async function autenticar(passkey?: AbortController) {
    if (carregando) {
      return;
    }
    if (!fluxo.current.ativo || fluxo.current.enviando || fluxo.current.redirecionado) return;

    setErro("");
    setAviso("");

    const { emailFinal, nomeFinal } = prepararFormularioLogin(email, nome);
    const chaveErro = passkey ? null : validarFormularioLogin({
      emailFinal,
      nomeFinal,
      senha,
      criandoConta,
      recuperandoSenha,
      aceitouTermos,
      cientePrivacidade,
    });

    if (chaveErro) {
      setErro(t(chaveErro));
      return;
    }

    const versao = ++fluxo.current.versao;
    const vigente = () => fluxo.current.ativo && fluxo.current.versao === versao;
    fluxo.current.perfilPendente = "";
    setContinuacaoPendente(false);
    fluxo.current.enviando = true;
    setCarregando(true);
    if (passkey) {
      passkeyAbort.current = passkey;
      setPasskeyEmAndamento(true);
    }

    try {
      if (recuperandoSenha) {
        const resultadoRecuperacao =
          await solicitarRecuperacaoSenhaLogin(emailFinal);
        if (!vigente()) return;

        if (!resultadoRecuperacao.ok) {
          setErro(t("genericFailure"));
          return;
        }

        setAviso(t("recoveryEmailSent"));
        return;
      }

      if (criandoConta) {
        const { data, error } = await criarContaLogin({
          emailFinal,
          senha,
          nomeFinal,
        });
        if (!vigente()) return;

        if (error) {
          setErro(formatarErroAuth(error, language));
          return;
        }

        if (!data.user) {
          setErro(t("accountCreationNotConfirmed"));
          return;
        }

        if (data.session) {
          const resultadoPerfil = await salvarProfile(
            data.user.id,
            nomeFinal,
            data.user.email || emailFinal,
            data.user.user_metadata,
          );
          if (!vigente()) return;

          if (!resultadoPerfil.ok) {
            setErro(t("profileSyncWarning"));
            prepararContinuacao(data.user.id);
            return;
          } else {
            const resultadoAceite =
              await registrarAceiteTermosPublicacao();
            if (!vigente()) return;

            if (!resultadoAceite.aceito) {
              setErro(
                resultadoAceite.erro ||
                  "Nao foi possivel registrar o aceite dos termos.",
              );
              return;
            }
          }

          finalizarLogin(data.user.id);
          return;
        }

        setModo("entrar");
        setSenha("");
        setAceitouTermos(false);
        setCientePrivacidade(false);
        setAviso(t("accountCreatedNotice"));
        return;
      }

      const { data, error } = passkey
        ? await entrarComPasskeyLogin(passkey.signal)
        : await entrarComSenhaLogin({
            emailFinal,
            senha,
          });
      if (!vigente()) return;

      if (error) {
        setErro(passkey ? t("passkeyFailure") : formatarErroAuth(error, language));
        return;
      }

      if (!data?.user || (passkey && !data.session)) {
        setErro(t("sessionNotConfirmed"));
        return;
      }

      const resultadoPerfil = await salvarProfile(
        data.user.id,
        "",
        data.user.email || (passkey ? "" : emailFinal),
        data.user.user_metadata,
      );
      if (!vigente()) return;

      if (!resultadoPerfil.ok) {
        setErro(t("profileSyncWarning"));
        prepararContinuacao(data.user.id);
        return;
      }

      finalizarLogin(data.user.id);
    } catch (error) {
      if (vigente()) setErro(passkey ? t("passkeyFailure") : formatarErroAuth(error, language));
    } finally {
      if (vigente()) {
        fluxo.current.enviando = false;
        setCarregando(false);
        if (passkey) {
          passkeyAbort.current = null;
          setPasskeyEmAndamento(false);
        }
      }
    }
  }

  return { enviarFormulario, entrarComPasskey, passkeyEmAndamento, capturarNavegacao, finalizarLogin, prepararContinuacao, continuacaoPendente, continuarLogin };
}
