"use client";

import HistorietasLogoMark from "../../components/HistorietasLogoMark";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { historietasThemeCss, useHistorietasTheme } from "../../lib/historietasTheme";
import LanguageSelect from "../../components/LanguageSelect";
import { useHistorietasLanguage } from "../../components/HistorietasLanguageProvider";
import { usePasskeysDisponiveis } from "../../lib/supabase/passkeys";
import { useLoginDesktopMode } from "./hooks/useLoginDesktopMode";
import { useLoginExistingSessionRedirect } from "./hooks/useLoginExistingSessionRedirect";
import { useLoginPasswordChangedNotice } from "./hooks/useLoginPasswordChangedNotice";
import { useLoginSubmitAction } from "./hooks/useLoginSubmitAction";
import {
  type LoginTranslationKey,
  traduzirLogin,
} from "./lib/login-translations";
import { loginPageCss } from "./lib/login-page-css";
import {
  containerStyle,
  consentGroupStyle,
  consentLabelStyle,
  checkboxStyle,
  descriptionStyle,
  desktopTopWaterFadeStyle,
  errorStyle,
  fieldStyle,
  formPanelStyle,
  formStyle,
  helperTextStyle,
  heroContentStyle,
  heroGlowStyle,
  heroStyle,
  inputStyle,
  introStyle,
  labelStyle,
  languageSelectShellStyle,
  languageSelectStyle,
  languageSelectWrapperStyle,
  legalLinkStyle,
  logoMarkStyle,
  logoStyle,
  logoTextStyle,
  mobileTopWaterFadeStyle,
  pageStyle,
  primaryButtonStyle,
  secondaryButtonStyle,
  successStyle,
  tabActiveStyle,
  tabStyle,
  tabsStyle,
  textButtonStyle,
  titleStyle,
  topStyle,
} from "./lib/login-styles";
import { sincronizarProfileLogin } from "./actions/sincronizar-profile-login";

type ModoAuth = "entrar" | "criar" | "recuperar";

export default function LoginPage() {
  const router = useRouter();
  const { language } = useHistorietasLanguage();
  const t = useCallback(
    (key: LoginTranslationKey) => traduzirLogin(language, key),
    [language],
  );

  const [modo, setModo] = useState<ModoAuth>("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [cientePrivacidade, setCientePrivacidade] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const criandoConta = modo === "criar";
  const recuperandoSenha = modo === "recuperar";
  const { pageThemeStyle } = useHistorietasTheme(pageStyle);

  const salvarProfile = useCallback(
    (
      userId: string,
      nomeInformado: string,
      emailInformado: string,
      userMetadata?: Record<string, unknown> | null,
    ) =>
      sincronizarProfileLogin(
        userId,
        nomeInformado,
        emailInformado,
        userMetadata,
      ),
    [],
  );

  useLoginPasswordChangedNotice({
    t,
    setModo,
    setErro,
    setAviso,
  });
  const isDesktop = useLoginDesktopMode();
  const passkeyDisponivel = usePasskeysDisponiveis();
  const { enviarFormulario, entrarComPasskey, passkeyEmAndamento, capturarNavegacao, finalizarLogin, prepararContinuacao, continuacaoPendente, continuarLogin } = useLoginSubmitAction({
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
    passkeyDisponivel,
    salvarProfile,
    setModo,
    setSenha,
    setAceitouTermos,
    setCientePrivacidade,
    setCarregando,
    setErro,
    setAviso,
  });
  useLoginExistingSessionRedirect({
    capturarNavegacao, finalizarLogin, prepararContinuacao, salvarProfile, t, setErro,
  });

  return (
    <main style={pageThemeStyle}>
      <style>{`${historietasThemeCss}${loginPageCss}`}</style>

      {isDesktop && <div style={desktopTopWaterFadeStyle} aria-hidden="true" />}
      {!isDesktop && <div style={mobileTopWaterFadeStyle} aria-hidden="true" />}

      <section style={containerStyle}>
        <header style={topStyle}>
          <Link href="/" style={logoStyle} aria-label={t("backHome")}>
            <span style={logoMarkStyle}><HistorietasLogoMark /></span>
            <span className="historietas-theme-logo-text" style={logoTextStyle}>
              istorietas
            </span>
          </Link>

          <div style={languageSelectShellStyle}>
            <LanguageSelect
              showLabel={false}
              style={languageSelectWrapperStyle}
              selectStyle={languageSelectStyle}
            />
          </div>
        </header>

        <section style={heroStyle}>
          <div style={heroGlowStyle} />

          <div style={heroContentStyle}>
            <div style={introStyle}>
              <h1 className="historietas-theme-title" style={titleStyle}>
                {recuperandoSenha
                  ? t("recoveryTitle")
                  : criandoConta
                    ? t("createAccountTitle")
                    : t("signInTitle")}
              </h1>

              <p style={descriptionStyle}>
                {recuperandoSenha
                  ? t("recoveryDescription")
                  : t("description")}
              </p>
            </div>

            <div style={formPanelStyle}>
              {!recuperandoSenha && (
                <div style={tabsStyle}>
                  <button
                    type="button"
                    disabled={passkeyEmAndamento}
                    onClick={() => {
                      setModo("entrar");
                      setErro("");
                      setAviso("");
                    }}
                    style={modo === "entrar" ? tabActiveStyle : tabStyle}
                    aria-pressed={modo === "entrar"}
                  >
                    {t("signInTab")}
                  </button>

                  <button
                    type="button"
                    disabled={passkeyEmAndamento}
                    onClick={() => {
                      setModo("criar");
                      setErro("");
                      setAviso("");
                    }}
                    style={modo === "criar" ? tabActiveStyle : tabStyle}
                    aria-pressed={modo === "criar"}
                  >
                    {t("createAccountTab")}
                  </button>
                </div>
              )}

              <form onSubmit={enviarFormulario} style={formStyle}>
                {criandoConta && (
                  <label style={fieldStyle}>
                    <span style={labelStyle}>{t("displayName")}</span>

                    <input
                      value={nome}
                      onChange={(event) => {
                        setNome(event.target.value.slice(0, 80));
                        setErro("");
                        setAviso("");
                      }}
                      placeholder={t("displayNamePlaceholder")}
                      style={inputStyle}
                      type="text"
                      autoComplete="name"
                      maxLength={80}
                      required
                    />
                  </label>
                )}

                <label style={fieldStyle}>
                  <span style={labelStyle}>{t("email")}</span>

                  <input
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value.slice(0, 254));
                      setErro("");
                      setAviso("");
                    }}
                    placeholder="seuemail@email.com"
                    style={inputStyle}
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    maxLength={254}
                    required
                  />
                </label>

                {!recuperandoSenha && (
                  <label style={fieldStyle}>
                    <span style={labelStyle}>{t("password")}</span>

                    <input
                      value={senha}
                      onChange={(event) => {
                        setSenha(event.target.value);
                        setErro("");
                        setAviso("");
                      }}
                      placeholder={
                        criandoConta
                          ? t("signupPasswordPlaceholder")
                          : t("passwordPlaceholder")
                      }
                      style={inputStyle}
                      type="password"
                      autoComplete={
                        criandoConta ? "new-password" : "current-password"
                      }
                      minLength={criandoConta ? 8 : 6}
                      required
                    />
                  </label>
                )}

                {criandoConta && (
                  <div style={consentGroupStyle}>
                    <label style={consentLabelStyle}>
                      <input
                        type="checkbox"
                        checked={aceitouTermos}
                        onChange={(event) => {
                          setAceitouTermos(event.target.checked);
                          setErro("");
                          setAviso("");
                        }}
                        style={checkboxStyle}
                        required
                      />
                      <span>
                        {t("acceptTermsPrefix")} {" "}
                        <Link href="/termos-de-uso" target="_blank" style={legalLinkStyle}>
                          {t("termsLink")}
                        </Link>{" "}
                        {t("and")} {" "}
                        <Link
                          href="/diretrizes-da-comunidade"
                          target="_blank"
                          style={legalLinkStyle}
                        >
                          {t("guidelinesLink")}
                        </Link>.
                      </span>
                    </label>

                    <label style={consentLabelStyle}>
                      <input
                        type="checkbox"
                        checked={cientePrivacidade}
                        onChange={(event) => {
                          setCientePrivacidade(event.target.checked);
                          setErro("");
                          setAviso("");
                        }}
                        style={checkboxStyle}
                        required
                      />
                      <span>
                        {t("privacyPrefix")} {" "}
                        <Link
                          href="/politica-de-privacidade"
                          target="_blank"
                          style={legalLinkStyle}
                        >
                          {t("privacyLink")}
                        </Link>.
                      </span>
                    </label>
                  </div>
                )}

                {!criandoConta && !recuperandoSenha && (
                  <button
                    type="button"
                    disabled={passkeyEmAndamento}
                    onClick={() => {
                      setModo("recuperar");
                      setSenha("");
                      setErro("");
                      setAviso("");
                    }}
                    style={textButtonStyle}
                  >
                    {t("forgotPassword")}
                  </button>
                )}

                {aviso && (
                  <span role="status" aria-live="polite" style={successStyle}>
                    {aviso}
                  </span>
                )}

                {erro && (
                  <span role="alert" aria-live="assertive" style={errorStyle}>
                    {erro}
                  </span>
                )}

                <button
                  type="submit"
                  disabled={carregando}
                  style={{
                    ...primaryButtonStyle,
                    opacity: carregando ? 0.72 : 1,
                    cursor: carregando ? "not-allowed" : "pointer",
                  }}
                >
                  {carregando && !passkeyEmAndamento
                    ? t("wait")
                    : recuperandoSenha
                      ? t("sendRecoveryLink")
                      : criandoConta
                        ? t("create")
                        : t("signIn")}
                </button>

                {modo === "entrar" && passkeyDisponivel && !continuacaoPendente && (
                  <button
                    type="button"
                    onClick={entrarComPasskey}
                    disabled={carregando}
                    style={secondaryButtonStyle}
                  >
                    {passkeyEmAndamento ? t("wait") : t("signInWithPasskey")}
                  </button>
                )}

                {continuacaoPendente && (
                  <button type="button" onClick={continuarLogin} style={secondaryButtonStyle}>
                    {t("continueWithSession")}
                  </button>
                )}

                {recuperandoSenha && (
                  <button
                    type="button"
                    onClick={() => {
                      setModo("entrar");
                      setErro("");
                      setAviso("");
                    }}
                    style={secondaryButtonStyle}
                  >
                    {t("backToSignIn")}
                  </button>
                )}
              </form>

              <p style={helperTextStyle}>
                {recuperandoSenha
                  ? t("recoveryHelperText")
                  : t("helperText")}
              </p>
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
