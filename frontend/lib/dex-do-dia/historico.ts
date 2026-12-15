/**
 * Partidas do Dex do Dia neste navegador: os palpites de cada dia e modo,
 * pra continuar de onde parou e mostrar a sequência mesmo sem login.
 * (Com login, o servidor também guarda os acertos e calcula a sequência.)
 */

import { useSyncExternalStore } from "react";
import { hojeNaLiga } from "@/lib/liga/modo";
import type { ModoDex } from "./regras";

const CHAVE = "dexforge:dex-do-dia";
const EVENTO = "dexforge:dex-do-dia";
const DIAS_GUARDADOS = 60;

export interface PartidaDex {
  /** Ids dos palpites, do primeiro ao último */
  palpites: number[];
  acertou: boolean;
}
export type DiaDex = Partial<Record<ModoDex, PartidaDex>>;
export type HistoricoDex = Record<string, DiaDex>;

function ler(): HistoricoDex {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? "{}");
  } catch {
    return {};
  }
}

export function salvarPartida(dia: string, modo: ModoDex, partida: PartidaDex): void {
  try {
    const tudo = ler();
    tudo[dia] = { ...tudo[dia], [modo]: partida };
    const recentes = Object.keys(tudo).sort().slice(-DIAS_GUARDADOS);
    localStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(recentes.map((d) => [d, tudo[d]]))));
    window.dispatchEvent(new Event(EVENTO));
  } catch {
    // Sem armazenamento (modo privado etc.): o jogo segue, só não lembra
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

/** O dia anterior a "AAAA-MM-DD". */
export function diaAnterior(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d - 1)).toISOString().slice(0, 10);
}

/**
 * Dias seguidos com pelo menos um acerto, terminando hoje (ou ontem, se hoje
 * ainda não jogou: a sequência só quebra quando um dia passa em branco).
 */
export function sequenciaDeDias(historico: HistoricoDex, hoje: string): number {
  const acertou = (dia: string) => Object.values(historico[dia] ?? {}).some((p) => p?.acertou);
  let dia = acertou(hoje) ? hoje : diaAnterior(hoje);
  let n = 0;
  while (acertou(dia)) {
    n++;
    dia = diaAnterior(dia);
  }
  return n;
}

/** Hoje (horário de Brasília) e o histórico; null no servidor, antes de abrir no navegador. */
export function useDexDoDia(): { hoje: string; historico: HistoricoDex } | null {
  const texto = useSyncExternalStore(inscrever, bruto, () => null);
  const hoje = useSyncExternalStore(inscrever, () => hojeNaLiga(), () => null);
  if (texto === null || hoje === null) return null;
  let historico: HistoricoDex = {};
  try {
    historico = JSON.parse(texto);
  } catch {}
  return { hoje, historico };
}

/** Tempo até a meia-noite de Brasília, ex: "16h 57min". */
export function tempoAteAmanha(agora = new Date()): string {
  const brasilia = new Date(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const meiaNoite = new Date(brasilia);
  meiaNoite.setHours(24, 0, 0, 0);
  const minutos = Math.max(1, Math.round((meiaNoite.getTime() - brasilia.getTime()) / 60_000));
  const h = Math.floor(minutos / 60);
  return h > 0 ? `${h}h ${minutos % 60}min` : `${minutos}min`;
}
