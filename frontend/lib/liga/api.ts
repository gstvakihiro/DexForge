/**
 * Recorde da Liga na conta (só pra quem está logado).
 */

import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";
import type { Modo } from "./modo";

export interface ResultadoLiga {
  modo: Modo;
  dia: string | null;
  vitorias: number;
  rerolls_usados: number;
  pokemon_ids: number[];
  criado_em: string;
}

export interface RecordeLiga {
  ligas_jogadas: number;
  melhor: number;
  titulos: number;
  hoje: string;
  resultado_de_hoje: ResultadoLiga | null;
}

async function ler<T>(r: Response): Promise<T> {
  if (r.status === 401 || r.status === 403) throw new NaoAutenticadoError();
  if (!r.ok) throw new Error("Não deu pra falar com o servidor");
  return r.json();
}

export async function obterRecorde(): Promise<RecordeLiga> {
  return ler(await authFetch("/me/liga"));
}

export async function registrarResultado(dados: {
  modo: Modo;
  dia: string | null;
  vitorias: number;
  rerolls_usados: number;
  pokemon_ids: number[];
}): Promise<{ registrado: boolean; resultado: ResultadoLiga; recorde: RecordeLiga; xp_ganho: number }> {
  return ler(
    await authFetch("/me/liga/resultados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}
