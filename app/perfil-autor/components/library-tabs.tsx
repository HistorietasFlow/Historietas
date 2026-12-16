import type { AbaBibliotecaPerfil } from "../types";
import { downloadsAtivos } from "../../../lib/downloads-piloto";
import {
  desktopProfileLibraryTabsStyle,
  profileLibraryTabActiveStyle,
  profileLibraryTabsStyle,
  profileLibraryTabStyle,
} from "../styles";

const ABAS_BIBLIOTECA: Array<[AbaBibliotecaPerfil, string]> = [
  ["tudo", "Tudo"],
  ["quero-ler", "Quero ler"],
  ["favoritas", "Na lista"],
  ["salvos", "Salvos"],
  ["lendo-agora", "Lendo"],
  ["concluidas", "Concluídas"],
  ["historico", "Histórico"],
];

type LibraryTabsProps = {
  abaAtiva: AbaBibliotecaPerfil;
  isDesktop: boolean;
  perfilProprio: boolean;
  onSelect: (aba: AbaBibliotecaPerfil) => void;
};

export function LibraryTabs({
  abaAtiva,
  isDesktop,
  perfilProprio,
  onSelect,
}: LibraryTabsProps) {
  return (
    <div
      role="group"
      aria-label="Biblioteca"
      style={
        isDesktop ? desktopProfileLibraryTabsStyle : profileLibraryTabsStyle
      }
    >
      {perfilProprio && downloadsAtivos && (
        <a
          href="/downloads"
          style={{
            ...profileLibraryTabStyle,
            display: "inline-flex",
            alignItems: "center",
            textDecoration: "none",
          }}
        >
          Downloads
        </a>
      )}
      {ABAS_BIBLIOTECA.map(([valor, rotulo]) => (
        <button
          key={valor}
          type="button"
          aria-pressed={abaAtiva === valor}
          onClick={() => onSelect(valor)}
          style={
            abaAtiva === valor
              ? profileLibraryTabActiveStyle
              : profileLibraryTabStyle
          }
        >
          {rotulo}
        </button>
      ))}
    </div>
  );
}
