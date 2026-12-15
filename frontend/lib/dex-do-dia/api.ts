/**
 * Dex do Dia na conta (só pra quem está logado): guarda os acertos e traz a sequência.
 */

import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";
import type { ModoDex } from "./regras";

export interface ResumoDex {
  hoje: string;
  sequencia: number;
  /** Acertos de hoje, por modo: quantos palpites usou */
  acertos_de_hoje: Partial<Record<ModoDex, number>>;
}

async function ler<T>(r: Response): Promise<T> {
  if (r.status === 401 || r.status === 403) throw new NaoAutenticadoError();
  if (!r.ok) throw new Error("Não deu pra falar com o servidor");
  return r.json();
}

export async function obterResumoDex(): Promise<ResumoDex> {
  return ler(await authFetch("/me/dex-do-dia"));
}

export async function registrarAcerto(dados: {
  dia: string;
  modo: ModoDex;
  tentativas: number;
  pokemon_id: number;
}): Promise<{ registrado: boolean; xp_ganho: number; resumo: ResumoDex }> {
  return ler(
    await authFetch("/me/dex-do-dia/acertos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}
