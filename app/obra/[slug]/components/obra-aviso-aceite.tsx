import { usePathname } from "next/navigation";
import { criarHrefAceiteTermos } from "../../../../lib/aceiteTermos";
import { avisoAceiteObra } from "../lib/obra-aceite";

export function ObraAvisoAceite() {
  const caminho = usePathname();
  return (
    <span role="status">
      <span>{avisoAceiteObra}</span>{" "}
      <a
        style={{ color: "inherit", textDecoration: "underline" }}
        href={criarHrefAceiteTermos(caminho || "/")}
        target="_blank"
        rel="noopener noreferrer"
      >
        Ver termos em nova aba
      </a>
    </span>
  );
}
