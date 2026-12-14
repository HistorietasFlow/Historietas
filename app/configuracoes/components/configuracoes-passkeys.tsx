import { useEffect, useRef, useState } from "react";
import type { PasskeyListItem } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase/client";
import { usePasskeysDisponiveis } from "../../../lib/supabase/passkeys";
import type { SairDaContaConfiguracoes, TraduzirTextoConfiguracoes } from "../lib/configuracoes-callback-types";
import { preferenciasDaContaEstaoAtuais, type ReferenciaIdentidadePreferenciasConfiguracoes } from "../lib/configuracoes-preference-identity";
import { rowTitleStyle, safeTextStyle } from "../lib/configuracoes-settings-primitives-styles";
import { securityActionsStyle, securitySecondaryButtonStyle } from "../lib/configuracoes-security-styles";

type ConfiguracoesPasskeysProps = {
  usuarioId: string;
  identidadeContaRef: ReferenciaIdentidadePreferenciasConfiguracoes;
  traduzirTexto: TraduzirTextoConfiguracoes;
  onSairDaConta: SairDaContaConfiguracoes;
};

export function ConfiguracoesPasskeys({ usuarioId, identidadeContaRef, traduzirTexto: t, onSairDaConta }: ConfiguracoesPasskeysProps) {
  const permiteCadastrar = usePasskeysDisponiveis();
  const [chaves, setChaves] = useState<PasskeyListItem[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const componente = useRef<AbortController | null>(null);
  const emAndamento = useRef(false);
  const resumo = useRef<HTMLElement>(null);

  useEffect(() => {
    const controle = new AbortController();
    componente.current = controle;
    return () => controle.abort();
  }, []);

  async function executar(
    acao: (vigente: () => boolean, signal: AbortSignal) => Promise<void>,
    mensagemErro: string,
  ) {
    const signal = componente.current?.signal;
    const identidade = identidadeContaRef.current;
    const vigente = () => !signal?.aborted && preferenciasDaContaEstaoAtuais(identidadeContaRef, identidade);
    if (!signal || !vigente() || identidade.usuarioId !== usuarioId || emAndamento.current) return;

    emAndamento.current = true;
    setOcupado(true);
    setErro("");
    setAviso("");

    try {
      const sessao = await supabase.auth.getUser();
      if (!vigente()) return;
      if (sessao.error || sessao.data.user?.id !== usuarioId) throw new Error("Sessão indisponível");
      await acao(vigente, signal);
    } catch {
      if (vigente()) setErro(mensagemErro);
    } finally {
      emAndamento.current = false;
      if (vigente()) setOcupado(false);
    }
  }

  function carregar() {
    return executar(async (vigente) => {
      const { data, error } = await supabase.auth.passkey.list();
      if (error) throw error;
      if (vigente()) setChaves(data);
    }, t("Não foi possível carregar suas chaves de acesso.", "Could not load your passkeys.", "No se pudieron cargar tus claves de acceso."));
  }

  function cadastrar() {
    if (!permiteCadastrar || chaves === null) return;
    return executar(async (vigente, signal) => {
      const { data, error } = await supabase.auth.registerPasskey({ options: { signal } });
      if (error) throw error;
      if (!data) throw new Error("Cadastro de chave sem confirmação");
      if (!vigente()) return;
      setChaves(atuais => [...(atuais ?? []).filter(chave => chave.id !== data.id), data]);
      setAviso(t("Chave de acesso cadastrada.", "Passkey added.", "Clave de acceso registrada."));
    }, t("Não foi possível cadastrar a chave. Tente novamente.", "Could not add the passkey. Try again.", "No se pudo registrar la clave. Inténtalo de nuevo."));
  }

  function remover(chave: PasskeyListItem) {
    if (!window.confirm(t(
      "Remover esta chave de acesso? A sessão atual continuará aberta.",
      "Remove this passkey? Your current session will stay signed in.",
      "¿Eliminar esta clave de acceso? Tu sesión actual seguirá abierta.",
    ))) return;

    return executar(async (vigente) => {
      const { error } = await supabase.auth.passkey.delete({ passkeyId: chave.id });
      if (error) throw error;
      if (!vigente()) return;
      setChaves(atuais => atuais?.filter(item => item.id !== chave.id) ?? null);
      setAviso(t("Chave de acesso removida.", "Passkey removed.", "Clave de acceso eliminada."));
      resumo.current?.focus();
    }, t("Não foi possível remover a chave. Tente novamente.", "Could not remove the passkey. Try again.", "No se pudo eliminar la clave. Inténtalo de nuevo."));
  }

  function encerrarSessoes() {
    if (!window.confirm(t(
      "Encerrar todas as sessões da conta, incluindo a atual?",
      "Sign out of all sessions, including this one?",
      "¿Cerrar todas las sesiones, incluida la actual?",
    ))) return;

    return executar(async () => { await onSairDaConta(); }, t(
      "Não foi possível encerrar as sessões.", "Could not sign out of all sessions.", "No se pudieron cerrar todas las sesiones.",
    ));
  }

  return (
    <details onToggle={event => { if (event.currentTarget.open) void carregar(); }}>
      <summary ref={resumo} style={{ ...rowTitleStyle, padding: "14px 12px", cursor: "pointer" }}>
        {t("Chaves de acesso", "Passkeys", "Claves de acceso")}
      </summary>
      <div style={{ padding: "0 12px 12px" }}>
        {ocupado && <p role="status">{t("Aguarde…", "Please wait…", "Espera…")}</p>}
        {erro && <p role="alert">{erro}</p>}
        {aviso && <p role="status">{aviso}</p>}
        {chaves?.length === 0 && <p>{t("Nenhuma chave cadastrada.", "No passkeys added.", "No hay claves registradas.")}</p>}
        {Boolean(chaves?.length) && (
          <ul style={{ display: "grid", gap: "8px", paddingInlineStart: "20px" }}>
            {chaves?.map((chave, indice) => {
              const nome = chave.friendly_name?.trim() || `${t("Chave de acesso", "Passkey", "Clave de acceso")} ${indice + 1}`;
              return <li key={chave.id} style={safeTextStyle}>
                <span>{nome}</span>{" "}
                <button type="button" style={securitySecondaryButtonStyle} disabled={ocupado}
                  aria-label={`${t("Remover", "Remove", "Eliminar")} ${nome}`} onClick={() => remover(chave)}>
                  {t("Remover", "Remove", "Eliminar")}
                </button>
              </li>;
            })}
          </ul>
        )}
        {!permiteCadastrar && <p>{t(
          "Use um navegador compatível para cadastrar uma chave de acesso.",
          "Use a compatible browser to add a passkey.",
          "Usa un navegador compatible para registrar una clave de acceso.",
        )}</p>}
        <div style={securityActionsStyle}>
          {chaves === null && erro && (
            <button type="button" style={securitySecondaryButtonStyle} onClick={carregar} disabled={ocupado}>
              {t("Tentar novamente", "Try again", "Inténtalo de nuevo")}
            </button>
          )}
          {permiteCadastrar && (
            <button type="button" style={securitySecondaryButtonStyle} onClick={cadastrar} disabled={ocupado || chaves === null}>
              {t("Cadastrar chave de acesso", "Add a passkey", "Registrar clave de acceso")}
            </button>
          )}
          <button type="button" style={securitySecondaryButtonStyle} onClick={encerrarSessoes} disabled={ocupado}>
            {t("Encerrar todas as sessões", "Sign out of all sessions", "Cerrar todas las sesiones")}
          </button>
        </div>
        <p>{t(
          "Se perdeu um dispositivo, remova a chave dele e encerre todas as sessões.",
          "If you lost a device, remove its passkey and sign out of all sessions.",
          "Si perdiste un dispositivo, elimina su clave y cierra todas las sesiones.",
        )}</p>
      </div>
    </details>
  );
}
