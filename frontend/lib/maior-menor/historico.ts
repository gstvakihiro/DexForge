/** Recordes do Maior ou Menor neste navegador (com login, a conta guarda também). */

import { useSyncExternalStore } from "react";
import type { ModoMaiorMenor } from "./regras";

const CHAVE = "dexforge:maior-menor";
const EVENTO = "dexforge:maior-menor";
export type Recordes = Partial<Record<ModoMaiorMenor, number>>;

function ler(): Recordes {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? "{}");
  } catch {
    return {};
  }
}

/** Junta com os recordes que vieram de outro lugar (a conta), ficando com o maior de cada modo. */
export function juntarRecordes(novos: Recordes): void {
  try {
    const atual = ler();
    const junto: Recordes = { ...atual };
    for (const [modo, valor] of Object.entries(novos) as [ModoMaiorMenor, number][]) {
      junto[modo] = Math.max(atual[modo] ?? 0, valor);
    }
    localStorage.setItem(CHAVE, JSON.stringify(junto));
    window.dispatchEvent(new Event(EVENTO));
  } catch {
    // Sem armazenamento: o recorde vale só pra esta visita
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

export function useRecordes(): Recordes {
  const texto = useSyncExternalStore(inscrever, bruto, () => "{}");
  try {
    return JSON.parse(texto);
  } catch {
    return {};
  }
}
