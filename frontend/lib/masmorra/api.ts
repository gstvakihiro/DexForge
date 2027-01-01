/** Masmorra na conta: brasas, melhorias do Acampamento e partidas. */

import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";
import { checarConquistas } from "@/lib/dashboard";
import type { Conta } from "./motor";
import type { Estado } from "./regras";

export interface ResumoMasmorra {
  hoje: string;
  masmorra_do_dia: { dia: string; andar: number; venceu: boolean; passos: number; time: number[] } | null;
  recorde_dia: number | null;
  recorde_livre: number | null;
  recorde_infinito: number | null;
  /** Já conquistou os 10 andares alguma vez */
  conquistou: boolean;
  partidas: number;
  partidas_livres_hoje: number;
  brasas: number;
  melhorias: string[];
}

async function ler<T>(r: Response): Promise<T> {
  if (r.status === 401 || r.status === 403) throw new NaoAutenticadoError();
  if (!r.ok) throw new Error("Não deu pra falar com o servidor");
  return r.json();
}

export async function obterResumoMasmorra(): Promise<ResumoMasmorra> {
  return ler(await authFetch("/me/masmorra"));
}

const enviar = (caminho: string, corpo: unknown) =>
  authFetch(caminho, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });

/** A ponte entre o motor do jogo e a API (usada quando a pessoa está logada). */
export const contaDaMasmorra: Conta = {
  async carregar() {
    const r = await obterResumoMasmorra();
    return {
      brasas: r.brasas,
      melhorias: r.melhorias,
      doDia: r.masmorra_do_dia && { andar: r.masmorra_do_dia.andar, venceu: r.masmorra_do_dia.venceu },
      recordes: { dia: r.recorde_dia, livre: r.recorde_livre, infinito: r.recorde_infinito },
      conquistou: r.conquistou,
    };
  },
  async comprar(melhoria) {
    const r = await ler<ResumoMasmorra>(await enviar("/me/masmorra/melhorias", { melhoria }));
    return { brasas: r.brasas, melhorias: r.melhorias };
  },
  async registrar(e: Estado) {
    const r = await ler<{ registrado: boolean; xp_ganho: number; brasas_ganhas: number; resumo: ResumoMasmorra }>(
      await enviar("/me/masmorra/partidas", {
        modo: e.modo,
        dia: e.modo === "dia" ? e.dia : undefined,
        andar: e.andar,
        venceu: e.venceu,
        chefes: e.chefes,
        derrotados: e.derrotados,
        recrutados: e.recrutados,
        evolucoes: e.evolucoes,
        passos: e.passos,
        time: e.time.map((m) => m.id),
      })
    );
    if (r.registrado) void checarConquistas();
    return { registrado: r.registrado, xp: r.xp_ganho, brasas: r.brasas_ganhas, progresso: { brasas: r.resumo.brasas, melhorias: r.resumo.melhorias } };
  },
};
