/**
 * Pokémon disponíveis no jogo da Liga (tabela gerada por scripts/gerar_dados_liga.py).
 */

import tabela from "./pokemon.json";

export interface PokemonLiga {
  id: number;
  nome: string;
  tipos: string[];
  /** [HP, Ataque, Defesa, Atq. especial, Def. especial, Velocidade] */
  stats: number[];
  /** Lendário ou mítico */
  lendario: boolean;
}

export const POKEMON: readonly PokemonLiga[] = tabela as PokemonLiga[];

export const POR_ID = new Map(POKEMON.map((p) => [p.id, p]));

/** Soma dos stats base: a medida de "força bruta" usada pra dificuldade. */
export function total(p: PokemonLiga): number {
  return p.stats.reduce((a, b) => a + b, 0);
}

export function artwork(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}
