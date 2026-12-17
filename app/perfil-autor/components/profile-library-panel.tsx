import { useState, type ReactNode } from "react";

import type { AbaBibliotecaPerfil, ItemBibliotecaPerfil } from "../types";
import { formatarFormatoPerfilAutor } from "../lib/profile-formatters";
import { LibraryTabs } from "./library-tabs";
import { ProfileLibraryContentState } from "./profile-library-content-state";
import { ProfileLibrarySection } from "./profile-library-section";
import styles from "./profile-library-panel.module.css";

type ProfileLibraryPanelProps = {
  abaAtiva: AbaBibliotecaPerfil;
  empty: boolean;
  emptyMessage: string;
  isDesktop: boolean;
  items: ItemBibliotecaPerfil[];
  loading: boolean;
  perfilProprio: boolean;
  onSelect: (aba: AbaBibliotecaPerfil) => void;
  onFormatChange: () => void;
  renderItem: (item: ItemBibliotecaPerfil) => ReactNode;
};

export function ProfileLibraryPanel({
  abaAtiva,
  empty,
  emptyMessage,
  isDesktop,
  items,
  loading,
  perfilProprio,
  onSelect,
  onFormatChange,
  renderItem,
}: ProfileLibraryPanelProps) {
  const [formatoSelecionado, setFormatoSelecionado] = useState("");
  const formatos = Array.from(new Set(items
    .map(({ obra }) => formatarFormatoPerfilAutor(obra.formato))
    .filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, "pt-BR"));
  const formatoAtivo = formatos.includes(formatoSelecionado) ? formatoSelecionado : "";

  if (!loading && formatoAtivo !== formatoSelecionado) {
    setFormatoSelecionado(formatoAtivo);
  }

  const itensFiltrados = formatoAtivo
    ? items.filter(({ obra }) => formatarFormatoPerfilAutor(obra.formato) === formatoAtivo)
    : items;

  return (
    <ProfileLibrarySection isDesktop={isDesktop}>
      <LibraryTabs
        abaAtiva={abaAtiva}
        isDesktop={isDesktop}
        perfilProprio={perfilProprio}
        onSelect={onSelect}
      />

      {!loading && !empty && (
        <div role="group" aria-label="Formatos da Biblioteca" className={styles.formatos}>
          {["", ...formatos].map((formato) => (
            <button
              key={formato}
              type="button"
              aria-pressed={formatoAtivo === formato}
              data-historietas-user-content={formato ? "true" : undefined}
              onClick={() => {
                setFormatoSelecionado(formato);
                onFormatChange();
              }}
            >
              {formato || "Todos"}
            </button>
          ))}
        </div>
      )}

      <ProfileLibraryContentState
        loading={loading}
        empty={empty}
        emptyMessage={emptyMessage}
        isDesktop={isDesktop}
        items={itensFiltrados}
        renderItem={renderItem}
      />
    </ProfileLibrarySection>
  );
}
