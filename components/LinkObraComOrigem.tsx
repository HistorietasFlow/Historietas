"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import {
  adicionarOrigemAoHrefObra,
  registrarNavegacaoInternaObra,
  type OrigemVisualizacaoObra,
} from "../lib/origem-visualizacao-obra";

type Props = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & {
  href: string;
  origem: OrigemVisualizacaoObra;
};

export function LinkObraComOrigem({ href, origem, ...props }: Props) {
  const hrefComOrigem = adicionarOrigemAoHrefObra(href, origem);
  return (
    <Link
      {...props}
      href={hrefComOrigem}
      onNavigate={hrefComOrigem !== href ? () => registrarNavegacaoInternaObra(hrefComOrigem) : undefined}
    />
  );
}
