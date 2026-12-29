/**
 * O Duelo do Dia em andamento neste navegador, pra continuar de onde parou
 * (e pra não dar pra recomeçar o do dia recarregando a página).
 */

import { useSyncExternalStore } from "react";
import { hojeNaLiga } from "@/lib/liga/modo";
import type { Partida } from "./regras";

const CHAVE = "dexforge:duelo-do-dia";
const EVENTO = "dexforge:duelo-do-dia";
const DIAS_GUARDADOS = 14;

function ler(): Record<string, Partida> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? "{}");
  } catch {
    return {};
  }
}

export function salvarDueloDoDia(dia: string, partida: Partida): void {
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

const bruto = () => {
  try {
    return localStorage.getItem(CHAVE) ?? "{}";
  } catch {
    return "{}";
  }
};

/** Hoje e a partida do Duelo do Dia de hoje (null se não começou); null no servidor. */
export function useDueloDoDia(): { hoje: string; partida: Partida | null } | null {
  const texto = useSyncExternalStore(inscrever, bruto, () => null);
  const hoje = useSyncExternalStore(inscrever, () => hojeNaLiga(), () => null);
  if (texto === null || hoje === null) return null;
  let tudo: Record<string, Partida> = {};
  try {
    tudo = JSON.parse(texto);
  } catch {}
  return { hoje, partida: tudo[hoje] ?? null };
}
