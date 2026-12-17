"use client";

import { useId, useRef, type CSSProperties } from "react";
import {
  containerStyle,
  criarEstiloTituloCapitulo,
  focusChapterHeaderStyle,
  focusPageStyle,
  focusTextCardStyle,
} from "../app/ler-capitulo/lib/ler-capitulo-layout-styles";
import { criarTextoLeituraStyle } from "../app/ler-capitulo/lib/ler-capitulo-reading-text-utils";
import { useHistorietasLanguage } from "./HistorietasLanguageProvider";
import styles from "./ChapterMobilePreview.module.css";

const rotulos = {
  "pt-BR": { previa: "Prévia no celular", voltar: "Voltar à edição" },
  en: { previa: "Mobile preview", voltar: "Back to editing" },
  es: { previa: "Vista previa en el móvil", voltar: "Volver a la edición" },
};

type ChapterMobilePreviewProps = {
  titulo: string;
  texto: string;
  buttonStyle: CSSProperties;
};

export function ChapterMobilePreview({ titulo, texto, buttonStyle }: ChapterMobilePreviewProps) {
  const { language } = useHistorietasLanguage();
  const { previa, voltar } = rotulos[language];
  const rotuloId = useId();
  const tituloId = useId();
  const abrirRef = useRef<HTMLButtonElement>(null);
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const leituraRef = useRef<HTMLDivElement>(null);
  const estiloTitulo = criarEstiloTituloCapitulo(titulo, false);
  const tamanhoTitulo = estiloTitulo.fontSize;

  return (
    <>
      <button
        ref={abrirRef}
        type="button"
        aria-haspopup="dialog"
        data-historietas-i18n-ignore="true"
        style={buttonStyle}
        onClick={() => {
          dialogoRef.current?.showModal();
          leituraRef.current?.scrollTo(0, 0);
        }}
      >
        {previa}
      </button>
      <dialog
        ref={dialogoRef}
        aria-labelledby={rotuloId}
        className={styles.dialogo}
        data-historietas-i18n-ignore="true"
        onClose={() => abrirRef.current?.focus()}
      >
        <header className={styles.cabecalho}>
          <span id={rotuloId}>{previa}</span>
          <button type="button" style={buttonStyle} onClick={() => dialogoRef.current?.close()}>
            {voltar}
          </button>
        </header>
        <div
          ref={leituraRef}
          className={styles.leitura}
          role="region"
          aria-labelledby={tituloId}
          tabIndex={0}
          style={{ background: focusPageStyle.background, fontFamily: focusPageStyle.fontFamily }}
        >
          <div style={containerStyle}>
            <div style={focusChapterHeaderStyle}>
              <h2
                id={tituloId}
                style={{
                  ...estiloTitulo,
                  // O título acompanha a largura da prévia mesmo no desktop.
                  fontSize: typeof tamanhoTitulo === "string" ? tamanhoTitulo.replace("vw", "cqw") : tamanhoTitulo,
                }}
              >
                {titulo}
              </h2>
            </div>
            <article style={focusTextCardStyle}>
              <p style={criarTextoLeituraStyle(3)}>{texto}</p>
            </article>
          </div>
        </div>
      </dialog>
    </>
  );
}
