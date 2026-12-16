import type { HistorietasLanguage } from "../lib/i18n";
import { CLIMAS_HISTORIA, normalizarClimaHistoria, textosClimaHistoria, type ClimaHistoria } from "../lib/climaHistoria";

type Props = {
  id: string;
  idioma: HistorietasLanguage;
  value: string;
  onChange: (value: ClimaHistoria | "") => void;
  disabled?: boolean;
  filtro?: boolean;
};

export function ClimaHistoriaField({ id, idioma, value, onChange, disabled, filtro }: Props) {
  const textos = textosClimaHistoria(idioma);
  return (
    <div data-historietas-i18n-ignore="true" style={{ display: "grid", gap: 8, minWidth: 0 }}>
      <label htmlFor={id}>{filtro ? textos.filtro : textos.label}</label>
      <select id={id} value={value} disabled={disabled}
        onChange={(event) => onChange(normalizarClimaHistoria(event.target.value))}
        style={{ width: "100%", minWidth: 0, padding: 12, borderRadius: 10, color: "inherit", background: "var(--historietas-input-bg, #171923)", border: "1px solid #676b79" }}>
        <option value="">{filtro ? textos.todos : textos.vazio}</option>
        {CLIMAS_HISTORIA.map((clima) => <option key={clima} value={clima}>{textos[clima]}</option>)}
      </select>
    </div>
  );
}
