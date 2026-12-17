import type { HistorietasLanguage } from "./i18n";

export const CLIMAS_HISTORIA = ["leve", "tenso", "sombrio"] as const;
export type ClimaHistoria = (typeof CLIMAS_HISTORIA)[number];

export function normalizarClimaHistoria(valor: unknown): ClimaHistoria | "" {
  return CLIMAS_HISTORIA.find((clima) => clima === valor) ?? "";
}

const traducoes = {
  "pt-BR": { label: "Clima da história", filtro: "Clima", todos: "Todos", vazio: "Não informado", leve: "Leve", tenso: "Tenso", sombrio: "Sombrio" },
  en: { label: "Story mood", filtro: "Mood", todos: "All", vazio: "Not specified", leve: "Light", tenso: "Tense", sombrio: "Dark" },
  es: { label: "Clima de la historia", filtro: "Clima", todos: "Todos", vazio: "Sin especificar", leve: "Ligero", tenso: "Tenso", sombrio: "Sombrío" },
};

export function textosClimaHistoria(idioma: HistorietasLanguage) {
  return traducoes[idioma];
}
