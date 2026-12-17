"use client";

import Link from "next/link";
import type { HistorietasLanguage } from "../../../../lib/i18n";
import { formatarNumeroCompacto, idObraSupabaseValido } from "../../../../lib/utils";
import { textosComentariosCapitulo } from "../lib/obra-chapter-comments-text";
import styles from "./obra-chapter-comments.module.css";
import type { CapituloDinamico } from "../lib/obra-reading-utils";
import {
  accentSectionTitleStyle,
  chapterCardStyle,
  chapterContentStyle,
  chapterCountBadgeStyle,
  chapterMetaStyle,
  chapterNumberStyle,
  chapterTitleStyle,
  chaptersListStyle,
  chaptersSectionStyle,
  desktopChapterCardStyle,
  desktopChaptersListStyle,
  sectionHeaderStyle,
} from "../lib/obra-style-utils";

type ObraChaptersSectionProps = {
  isDesktop: boolean;
  capitulos: CapituloDinamico[];
  textoDisponibilidade: string;
  language: HistorietasLanguage;
  contagens?: ReadonlyMap<string, number>;
  comentariosDisponiveis: boolean;
  onAbrirComentarios: (capituloId: string) => void;
};

export default function ObraChaptersSection({
  isDesktop,
  capitulos,
  textoDisponibilidade,
  language,
  contagens,
  comentariosDisponiveis,
  onAbrirComentarios,
}: ObraChaptersSectionProps) {
  return (
    <section id="capitulos" style={chaptersSectionStyle}>
      <div style={sectionHeaderStyle}>
        <h2 style={accentSectionTitleStyle}>CAPÍTULOS</h2>

        <span style={chapterCountBadgeStyle}>{textoDisponibilidade}</span>
      </div>

      <div style={isDesktop ? desktopChaptersListStyle : chaptersListStyle} data-obra-responsive="chapters">
        {capitulos.map((capitulo) => {
          const textos = textosComentariosCapitulo(language, capitulo.numero);
          const contagem = comentariosDisponiveis ? contagens?.get(capitulo.id) : undefined;
          const temPainel = capitulo.disponivel && idObraSupabaseValido(capitulo.id);
          return (
            <div key={capitulo.id || capitulo.numero} data-obra-responsive="chapter"
              style={isDesktop ? desktopChapterCardStyle : chapterCardStyle}>
              <Link href={capitulo.href} className={styles.leitura} aria-label={`Abrir ${capitulo.titulo}`}>
                <div style={chapterNumberStyle}>{capitulo.numero}</div>
                <div style={chapterContentStyle}>
                  <h3 data-historietas-i18n-ignore="true" style={chapterTitleStyle}>{capitulo.titulo}</h3>
                  {capitulo.descricao ? <p style={chapterMetaStyle}>{capitulo.descricao}</p> : null}
                </div>
              </Link>
              {temPainel ? (
                <button type="button" className={styles.comentarios} disabled={!comentariosDisponiveis}
                  data-historietas-i18n-ignore="true" aria-haspopup="dialog"
                  aria-label={contagem === undefined ? textos.titulo : `${textos.titulo}, ${textos.contagem(contagem)}`}
                  onClick={event => {
                    event.currentTarget.focus({ preventScroll: true });
                    onAbrirComentarios(capitulo.id);
                  }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M7.5 9.25H16.5M7.5 13H13.2M8.2 18.25H7.85C4.98 18.25 3.25 16.72 3.25 14.06V8.94C3.25 6.28 4.98 4.75 7.85 4.75H16.15C19.02 4.75 20.75 6.28 20.75 8.94V14.06C20.75 16.72 19.02 18.25 16.15 18.25H12.1L8.4 20.65C8.07 20.86 7.62 20.63 7.64 20.24L7.75 18.26"
                      stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {contagem !== undefined ? (
                    <span className={styles.contagem} aria-hidden="true">
                      {contagem < 1000 ? contagem : formatarNumeroCompacto(contagem)}
                    </span>
                  ) : null}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
