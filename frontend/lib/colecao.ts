/**
 * Funções da coleção pessoal (favoritos + capturados). Todas exigem login.
 */

import { authFetch } from "@/lib/auth";

export interface Marcacao {
  pokemon_id: number;
  pokemon_nome: string;
  favorito: boolean;
  capturado: boolean;
  sprite_url: string;
  tipos: string[];
  updated_at: string | null;
}

export interface ColecaoResumo {
  total_favoritos: number;
  total_capturados: number;
  total_pokemon: number;
}

export interface ColecaoResponse {
  itens: Marcacao[];
  resumo: ColecaoResumo;
}

export type FiltroColecao = "todos" | "favoritos" | "capturados";

/** Erro específico pra quando a sessão expirou — a tela pode mandar pro login. */
export class NaoAutenticadoError extends Error {}

async function lerResposta<T>(response: Response): Promise<T> {
  if (response.status === 401 || response.status === 403) throw new NaoAutenticadoError();
  if (!response.ok) throw new Error("Falha na comunicação com o servidor");
  return response.json();
}

export async function getColecao(filtro: FiltroColecao = "todos"): Promise<ColecaoResponse> {
  return lerResposta(await authFetch(`/me/pokemon?filtro=${filtro}`));
}

export async function getMarcacao(pokemonId: number): Promise<Marcacao> {
  return lerResposta(await authFetch(`/me/pokemon/${pokemonId}`));
}

export async function atualizarMarcacao(
  pokemonId: number,
  dados: { favorito?: boolean; capturado?: boolean }
): Promise<Marcacao> {
  return lerResposta(
    await authFetch(`/me/pokemon/${pokemonId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}
