import {
  desktopFollowedButtonStyle,
  desktopHeroActionsStyle,
  desktopObraAddButtonStyle,
  desktopSecondaryFollowButtonStyle,
  followedButtonStyle,
  heroActionsStyle,
  obraAddButtonStyle,
  secondaryButtonStyle,
} from "../lib/obra-style-utils";

type ObraHeroActionsProps = {
  isDesktop: boolean;
  seguindo: boolean;
  acoesAbertas: boolean;
  onAlternarSeguir: () => void | Promise<void>;
  onAlternarAcoes: () => void;
};

export default function ObraHeroActions({
  isDesktop,
  seguindo,
  acoesAbertas,
  onAlternarSeguir,
  onAlternarAcoes,
}: ObraHeroActionsProps) {
  return (
    <div style={isDesktop ? desktopHeroActionsStyle : heroActionsStyle} data-obra-responsive="actions">
      <button
        type="button"
        onClick={onAlternarSeguir}
        data-obra-responsive={seguindo ? "followed" : "follow"}
        style={
          isDesktop
            ? seguindo
              ? desktopFollowedButtonStyle
              : desktopSecondaryFollowButtonStyle
            : seguindo
              ? followedButtonStyle
              : secondaryButtonStyle
        }
      >
        {seguindo ? "✓ Seguindo" : "Seguir obra"}
      </button>

      <button
        type="button"
        onClick={onAlternarAcoes}
        data-obra-responsive="more"
        style={isDesktop ? desktopObraAddButtonStyle : obraAddButtonStyle}
        aria-label="Abrir ações da obra"
        aria-expanded={acoesAbertas}
        aria-haspopup="dialog"
      >
        +
      </button>
    </div>
  );
}
