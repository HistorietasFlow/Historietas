import {
  STATUS_DENUNCIAS,
  STATUS_LABEL,
} from "../lib/admin-comunidade-status-utils";
import {
  obterMotivosFiltroDenuncia,
  TIPOS_FILTRO_DENUNCIA,
  type StatusFiltroDenuncia,
  type TipoFiltroDenuncia,
} from "../lib/admin-comunidade-filter-utils";
import {
  adminFiltersSheetOverlayStyle,
  adminFiltersSheetBackdropStyle,
  adminFiltersSheetStyle,
  adminFiltersSheetHandleStyle,
  adminFiltersSheetTitleStyle,
  adminFiltersSheetSelectRowStyle,
  adminFiltersSheetSelectStyle,
  adminFiltersSheetSectionLabelStyle,
  adminFiltersSheetOptionStyle,
  adminFiltersSheetOptionActiveStyle,
  adminFiltersSheetRadioStyle,
  adminFiltersSheetRadioActiveStyle,
  adminFiltersSheetClearButtonStyle,
} from "../lib/admin-comunidade-styles";

type AdminComunidadeFiltersSheetProps = {
  statusFiltro: StatusFiltroDenuncia;
  tipoFiltro: TipoFiltroDenuncia;
  motivoFiltro: string;
  filtrosAtivos: boolean;
  onFechar: () => void;
  onSelecionarStatus: (status: StatusFiltroDenuncia) => void;
  onSelecionarTipo: (tipo: TipoFiltroDenuncia) => void;
  onSelecionarMotivo: (motivo: string) => void;
  onLimparFiltros: () => void;
};

export function AdminComunidadeFiltersSheet({
  statusFiltro,
  tipoFiltro,
  motivoFiltro,
  filtrosAtivos,
  onFechar,
  onSelecionarStatus,
  onSelecionarTipo,
  onSelecionarMotivo,
  onLimparFiltros,
}: AdminComunidadeFiltersSheetProps) {
  return (
    <section
      style={adminFiltersSheetOverlayStyle}
      aria-label="Filtrar denúncias"
    >
      <button
        type="button"
        aria-label="Fechar filtros"
        onClick={onFechar}
        style={adminFiltersSheetBackdropStyle}
      />

      <article style={adminFiltersSheetStyle}>
        <div style={adminFiltersSheetHandleStyle} />

        <strong style={adminFiltersSheetTitleStyle}>
          Moderação
        </strong>

        <div style={adminFiltersSheetSelectRowStyle}>
          <label>
            <span>Tipo</span>
            <select
              value={tipoFiltro}
              onChange={(event) => onSelecionarTipo(event.target.value as TipoFiltroDenuncia)}
              style={adminFiltersSheetSelectStyle}
            >
              {Object.entries(TIPOS_FILTRO_DENUNCIA).map(([tipo, rotulo]) => (
                <option key={tipo} value={tipo}>{rotulo}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Motivo</span>
            <select
              value={motivoFiltro}
              onChange={(event) => onSelecionarMotivo(event.target.value)}
              style={adminFiltersSheetSelectStyle}
            >
              <option value="">Todos os motivos</option>
              {obterMotivosFiltroDenuncia(tipoFiltro).map(([codigo, rotulo]) => (
                <option key={codigo} value={codigo}>{rotulo}</option>
              ))}
            </select>
          </label>
        </div>

        <span style={adminFiltersSheetSectionLabelStyle}>Status</span>

        {(["todas", ...STATUS_DENUNCIAS, "arquivadas"] as const).map(
          (status) => (
            <button
              key={status}
              type="button"
              aria-pressed={statusFiltro === status}
              onClick={() => {
                onSelecionarStatus(status);
                onFechar();
              }}
              style={
                statusFiltro === status
                  ? adminFiltersSheetOptionActiveStyle
                  : adminFiltersSheetOptionStyle
              }
            >
              <span>
                {status === "todas"
                  ? "Todas"
                  : status === "arquivadas"
                    ? "Arquivadas"
                    : STATUS_LABEL[status]}
              </span>

              <span
                aria-hidden="true"
                style={
                  statusFiltro === status
                    ? adminFiltersSheetRadioActiveStyle
                    : adminFiltersSheetRadioStyle
                }
              >
                {statusFiltro === status ? "✓" : ""}
              </span>
            </button>
          )
        )}

        <button type="button" onClick={onFechar} style={adminFiltersSheetClearButtonStyle}>
          Ver resultados
        </button>

        {filtrosAtivos && (
          <button
            type="button"
            onClick={onLimparFiltros}
            style={adminFiltersSheetClearButtonStyle}
          >
            Limpar filtros
          </button>
        )}
      </article>
    </section>
  );
}
