/**
 * Liga do Dia neste navegador: guarda o resultado de cada dia jogado, pra
 * mostrar "você já jogou hoje" mesmo sem login. (Com login, o servidor também guarda.)
 */

import { useSyncExternalStore } from "react";
import { hojeNaLiga } from "./modo";

const CHAVE = "dexforge:liga-do-dia";
const EVENTO = "dexforge:liga-do-dia";
const DIAS_GUARDADOS = 14;

export interface ResultadoDoDia {
  vitorias: number;
  rerolls: number;
  ids: number[];
}

function lerTudo(): Record<string, ResultadoDoDia> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? "{}");
  } catch {
    return {};
  }
}

/** Grava o resultado do dia, só se ainda não houver (vale a primeira tentativa). */
export function guardarResultadoDoDia(dia: string, r: ResultadoDoDia): void {
  try {
    const tudo = lerTudo();
    if (tudo[dia]) return;
    tudo[dia] = r;
    const recentes = Object.keys(tudo).sort().slice(-DIAS_GUARDADOS);
    localStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(recentes.map((d) => [d, tudo[d]]))));
    window.dispatchEvent(new Event(EVENTO));
  } catch {
    // Sem armazenamento (modo privado, etc.): segue sem lembrar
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

/** Data de hoje e o resultado de hoje (se já jogou). Null no servidor, antes de abrir no navegador. */
export function useLigaDeHoje(): { hoje: string; resultado: ResultadoDoDia | null } | null {
  const texto = useSyncExternalStore(inscrever, bruto, () => null);
  const hoje = useSyncExternalStore(inscrever, () => hojeNaLiga(), () => null);
  if (texto === null || hoje === null) return null;
  let tudo: Record<string, ResultadoDoDia> = {};
  try {
    tudo = JSON.parse(texto);
  } catch {}
  return { hoje, resultado: tudo[hoje] ?? null };
}
