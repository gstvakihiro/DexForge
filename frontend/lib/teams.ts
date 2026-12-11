/**
 * Funções do Team Builder. Todas exigem login.
 */

import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";

export const TAMANHO_MAXIMO_TIME = 6;

export interface TeamMember {
  posicao: number;
  pokemon_id: number;
  pokemon_nome: string;
  tipos: string[];
  sprite_url: string;
}

export interface Team {
  id: string;
  nome: string;
  membros: TeamMember[];
  created_at: string;
  updated_at: string;
}

/** Erro quando o time não existe (ou é de outra pessoa). */
export class TimeNaoEncontradoError extends Error {}

async function lerResposta<T>(response: Response): Promise<T> {
  if (response.status === 401 || response.status === 403) throw new NaoAutenticadoError();
  if (response.status === 404) throw new TimeNaoEncontradoError();
  if (!response.ok) {
    const corpo = await response.json().catch(() => null);
    throw new Error(typeof corpo?.detail === "string" ? corpo.detail : "Falha na comunicação com o servidor");
  }
  return response.json();
}

export async function listarTimes(): Promise<Team[]> {
  return lerResposta(await authFetch("/me/teams"));
}

export async function obterTime(id: string): Promise<Team> {
  return lerResposta(await authFetch(`/me/teams/${id}`));
}

export async function criarTime(nome: string, pokemonIds: number[] = []): Promise<Team> {
  return lerResposta(
    await authFetch("/me/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome, pokemon_ids: pokemonIds }),
    })
  );
}

export async function atualizarTime(
  id: string,
  dados: { nome?: string; pokemon_ids?: number[] }
): Promise<Team> {
  return lerResposta(
    await authFetch(`/me/teams/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}

export async function apagarTime(id: string): Promise<void> {
  const response = await authFetch(`/me/teams/${id}`, { method: "DELETE" });
  if (response.status === 401 || response.status === 403) throw new NaoAutenticadoError();
  if (!response.ok && response.status !== 404) throw new Error("Falha ao apagar o time");
}
