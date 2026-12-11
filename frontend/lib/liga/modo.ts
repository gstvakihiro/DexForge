/**
 * Modos da Liga e o "código" do resultado compartilhado.
 *
 * - Liga do Dia: a semente vem da data (horário de Brasília), então todo mundo
 *   recebe os mesmos sorteios no mesmo dia. Vale a primeira tentativa.
 * - Liga livre: semente aleatória, pode jogar quantas vezes quiser.
 */

import { hashTexto } from "./aleatorio";
import { POR_ID, type PokemonLiga } from "./dados";

export type Modo = "dia" | "livre";

/** Data de hoje (AAAA-MM-DD) no horário de Brasília. */
export function hojeNaLiga(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

export function sementeDoDia(dia: string): number {
  return hashTexto(`dexforge-liga-do-dia:${dia}`);
}

/** "2026-12-11" → "11/12" */
export function diaCurto(dia: string): string {
  const [, mes, d] = dia.split("-");
  return `${d}/${mes}`;
}

export interface ResultadoCompartilhado {
  modo: Modo;
  dia: string | null;
  vitorias: number;
  rerolls: number;
  time: PokemonLiga[];
}

/** Resultado → texto curto pra URL. Ex: "d-2026-12-11.3.1.6-25-94-130-143-448" */
export function codificarResultado(r: Omit<ResultadoCompartilhado, "time"> & { time: { id: number }[] }): string {
  const modo = r.modo === "dia" ? `d-${r.dia}` : "l";
  return `${modo}.${r.vitorias}.${r.rerolls}.${r.time.map((p) => p.id).join("-")}`;
}

/** Texto da URL → resultado, ou null se estiver estragado. */
export function decodificarResultado(codigo: string | null | undefined): ResultadoCompartilhado | null {
  if (!codigo) return null;
  const m = /^(l|d-(\d{4}-\d{2}-\d{2}))\.([0-5])\.([0-3])\.(\d{1,4}(?:-\d{1,4}){5})$/.exec(codigo);
  if (!m) return null;
  const ids = m[5].split("-").map(Number);
  if (new Set(ids).size !== 6) return null;
  const time = ids.map((id) => POR_ID.get(id));
  if (time.some((p) => !p)) return null;
  return {
    modo: m[2] ? "dia" : "livre",
    dia: m[2] ?? null,
    vitorias: Number(m[3]),
    rerolls: Number(m[4]),
    time: time as PokemonLiga[],
  };
}
