"use client";

import { useState } from "react";
import { INTERVALO_PALAVRAS_VAZIO, type IntervaloPalavrasTexto } from "../../../lib/catalogo-palavras";
import type { ModoConteudoExplorar } from "../components/explorar-section-components";
import type {
  FiltroColecaoExplorar,
  OrdenacaoExplorar,
} from "../lib/explorar-derived-utils";

export function useExplorarNavigationFilterState() {
  const [intervaloPalavras, setIntervaloPalavras] = useState<IntervaloPalavrasTexto>(INTERVALO_PALAVRAS_VAZIO);
  const [modoConteudo, setModoConteudo] =
    useState<ModoConteudoExplorar>("obras");
  const [categoriaSelecionada, setCategoriaSelecionada] = useState("");
  const [busca, setBusca] = useState("");
  const [filtroFormato, setFiltroFormato] = useState("todos");
  const [filtroTag, setFiltroTag] = useState("");
  const [tagExcluida, setTagExcluida] = useState("");
  const [generoExcluido, setGeneroExcluido] = useState("");
  const [statusEditorial, setStatusEditorial] = useState("");
  const [clima, setClima] = useState("");
  const [notaMinima, setNotaMinima] = useState<number | null>(null);
  const [filtroClassificacao, setFiltroClassificacao] = useState("todos");
  const [filtroCapitulos, setFiltroCapitulos] = useState("todos");
  const [filtroColecao, setFiltroColecao] =
    useState<FiltroColecaoExplorar>("todos");
  const [ordenacao, setOrdenacao] = useState<OrdenacaoExplorar>("relevancia");

  return {
    intervaloPalavras,
    setIntervaloPalavras,
    modoConteudo,
    setModoConteudo,
    categoriaSelecionada,
    setCategoriaSelecionada,
    busca,
    setBusca,
    filtroFormato,
    setFiltroFormato,
    filtroTag,
    setFiltroTag,
    tagExcluida,
    generoExcluido,
    statusEditorial,
    setStatusEditorial,
    clima,
    setClima,
    setTagExcluida,
    setGeneroExcluido,
    notaMinima,
    setNotaMinima,
    filtroClassificacao,
    setFiltroClassificacao,
    filtroCapitulos,
    setFiltroCapitulos,
    filtroColecao,
    setFiltroColecao,
    ordenacao,
    setOrdenacao,
  };
}
