/**
 * Partidas da Grade do Dia neste navegador, pra continuar de onde parou.
 * (Com login, o servidor guarda o resultado final e calcula a raridade.)
 */

import { useSyncExternalStore } from "react";
import { hojeNaLiga } from "@/lib/liga/modo";

const CHAVE = "dexforge:grade-do-dia";
const EVENTO = "dexforge:grade-do-dia";
const DIAS_GUARDADOS = 30;

export interface PartidaGrade {
  /** Pokémon de cada casa (0 = vazia) */
  respostas: number[];
  /** Palpites gastos */
  palpites: number;
  /** Ids dos palpites errados, na ordem */
  erros: number[];
  terminou: boolean;
}

export const partidaNova = (): PartidaGrade => ({ respostas: Array(9).fill(0), palpites: 0, erros: [], terminou: false });

function ler(): Record<string, PartidaGrade> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? "{}");
  } catch {
    return {};
  }
}

export function salvarPartida(dia: string, partida: PartidaGrade): void {
  try {
    const tudo = { ...ler(), [dia]: partida };
    const recentes = Object.keys(tudo).sort().slice(-DIAS_GUARDADOS);
    localStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(recentes.map((d) => [d, tudo[d]]))));
    window.dispatchEvent(new Event(EVENTO));
  } catch {
    // Sem armazenamento: o jogo segue, só não lembra
  }
}

function inscrever(aoMudar: () => void) {
  window.addEventListener("storage", aoMudar);
  window.addEventListener(EVENTO, aoMudar);
  return () => {
    window.removeEventListener("storage", aoMudar);
    window.removeEventListener(EVENTO, aoMudar);
  };
}

function bruto(): string {
  try {
    return localStorage.getItem(CHAVE) ?? "{}";
  } catch {
    return "{}";
  }
}

/** Hoje e a partida de hoje; null no servidor, antes de abrir no navegador. */
export function useGradeDeHoje(): { hoje: string; partida: PartidaGrade } | null {
  const texto = useSyncExternalStore(inscrever, bruto, () => null);
  const hoje = useSyncExternalStore(inscrever, () => hojeNaLiga(), () => null);
  if (texto === null || hoje === null) return null;
  let tudo: Record<string, PartidaGrade> = {};
  try {
    tudo = JSON.parse(texto);
  } catch {}
  return { hoje, partida: tudo[hoje] ?? partidaNova() };
}
