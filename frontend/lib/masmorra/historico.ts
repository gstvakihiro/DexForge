/** O que o jogo guardou neste navegador sobre a Masmorra do Dia (pro cartão do hub). */

import { useSyncExternalStore } from "react";
import { hojeNaLiga } from "@/lib/liga/modo";

const CHAVE_DIA = "dexforge:masmorra:dia";
const CHAVE_PARTIDA = "dexforge:masmorra";

export interface MasmorraDeHoje {
  hoje: string;
  /** Andar a que chegou hoje (null = ainda não terminou a do dia) */
  andar: number | null;
  venceu: boolean;
  /** Andar de uma Masmorra do Dia de hoje ainda em andamento */
  emAndamento: number | null;
}

const bruto = () => {
  try {
    return `${localStorage.getItem(CHAVE_DIA) ?? ""}|${localStorage.getItem(CHAVE_PARTIDA) ?? ""}|${hojeNaLiga()}`;
  } catch {
    return `||${hojeNaLiga()}`;
  }
};
function inscrever(aoMudar: () => void) {
  window.addEventListener("storage", aoMudar);
  return () => window.removeEventListener("storage", aoMudar);
}

export function useMasmorraDeHoje(): MasmorraDeHoje | null {
  const texto = useSyncExternalStore(inscrever, bruto, () => null);
  if (texto === null) return null;
  const hoje = hojeNaLiga();
  let andar: number | null = null, venceu = false, emAndamento: number | null = null;
  try {
    const dia = JSON.parse(localStorage.getItem(CHAVE_DIA) ?? "null");
    if (dia?.dia === hoje) {
      andar = dia.andar;
      venceu = !!dia.venceu;
    }
    const partida = JSON.parse(localStorage.getItem(CHAVE_PARTIDA) ?? "null");
    if (partida?.modo === "dia" && partida.dia === hoje && !partida.fim) emAndamento = partida.andar;
  } catch {}
  return { hoje, andar, venceu, emAndamento };
}
