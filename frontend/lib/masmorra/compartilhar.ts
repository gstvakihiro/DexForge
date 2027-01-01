/**
 * O resultado da Masmorra num texto curto, pra ir na URL do link compartilhado
 * (/jogos/masmorra?r=...). A prévia do link lê esse código e monta a imagem.
 *
 * Formato: <modo>.<andar>.<venceu>.<passos>.<time>
 * Ex.: "d-2026-12-31.7.0.164-6-130-94" (Masmorra do Dia) ou "l.10.1.290.149-248-445" (livre)
 */

import { ANDARES, P, POKE, type Estado, type Modo } from "./regras";

export interface ResultadoCompartilhado {
  modo: Modo;
  dia: string | null;
  andar: number;
  venceu: boolean;
  passos: number;
  time: number[];
}

export function codificarResultado(e: Pick<Estado, "modo" | "dia" | "andar" | "venceu" | "passos" | "time">): string {
  const modo = e.modo === "dia" ? `d-${e.dia}` : "l";
  return `${modo}.${e.andar}.${e.venceu ? 1 : 0}.${e.passos}.${e.time.map((m) => m.id).join("-")}`;
}

export function decodificarResultado(codigo: string | null | undefined): ResultadoCompartilhado | null {
  if (!codigo) return null;
  const m = /^(l|d-(\d{4}-\d{2}-\d{2}))\.(\d{1,2})\.([01])\.(\d{1,4})\.(\d{1,4}(?:-\d{1,4}){0,3})$/.exec(codigo);
  if (!m) return null;
  const andar = Number(m[3]), venceu = m[4] === "1", time = m[6].split("-").map(Number);
  if (andar < 1 || andar > ANDARES || (venceu && andar !== ANDARES)) return null;
  if (time.some((id) => id < 1 || id > POKE.length)) return null;
  return { modo: m[2] ? "dia" : "livre", dia: m[2] ?? null, andar, venceu, passos: Number(m[5]), time };
}

/** "Cheguei no andar 7" / "Conquistei os 10 andares!" */
export const frase = (r: Pick<ResultadoCompartilhado, "andar" | "venceu">) =>
  r.venceu ? "Conquistei os 10 andares!" : `Cheguei no andar ${r.andar} de ${ANDARES}`;

export const nomesDoTime = (time: number[]) => time.map((id) => P(id).nome).join(", ");
