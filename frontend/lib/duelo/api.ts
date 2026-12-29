/** Duelo de stats na conta: guarda as partidas e traz o resumo. */

import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";
import type { NivelRival } from "./regras";

export interface ResumoDuelo {
  hoje: string;
  duelo_do_dia: { dia: string; venceu: boolean; cartas: number; rodadas: number } | null;
  vitorias: number;
  vitorias_livres_hoje: number;
}

async function ler<T>(r: Response): Promise<T> {
  if (r.status === 401 || r.status === 403) throw new NaoAutenticadoError();
  if (!r.ok) throw new Error("Não deu pra falar com o servidor");
  return r.json();
}

export async function obterResumoDuelo(): Promise<ResumoDuelo> {
  return ler(await authFetch("/me/duelo"));
}

export async function registrarDuelo(dados: {
  modo: "dia" | "livre";
  dia?: string;
  nivel: NivelRival;
  venceu: boolean;
  cartas: number;
  rodadas: number;
  usou_truques: boolean;
}): Promise<{ registrado: boolean; xp_ganho: number; resumo: ResumoDuelo }> {
  return ler(
    await authFetch("/me/duelo/partidas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}
