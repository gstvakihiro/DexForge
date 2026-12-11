/**
 * Montagem do time ("draft"): 6 rodadas. Em cada uma, sorteamos 3 tipos;
 * a pessoa escolhe um e recebe 3 Pokémon sorteados daquele tipo pra escolher.
 * São 3 rerolls por partida, que valem tanto pros tipos quanto pros Pokémon.
 * Lendários e míticos aparecem raramente.
 */

import { POKEMON_TYPES } from "@/lib/pokemon";
import { aleatorioDe, embaralhar, sortearPonderado } from "./aleatorio";
import { POKEMON, type PokemonLiga } from "./dados";

export const TAMANHO_TIME = 6;
export const OPCOES_DE_TIPO = 3;
export const OPCOES_DE_POKEMON = 3;
export const REROLLS = 3;
/** Chance relativa de um lendário/mítico aparecer (1 = igual aos outros) */
export const PESO_LENDARIO = 0.12;

export type EtapaDraft =
  | { etapa: "tipos"; opcoes: string[] }
  | { etapa: "pokemon"; tipo: string; opcoes: PokemonLiga[] }
  | { etapa: "completo" };

export interface Draft {
  /** Define todos os sorteios: a mesma semente e as mesmas escolhas dão as mesmas opções */
  semente: number;
  time: PokemonLiga[];
  rerolls: number;
  /** Quantas vezes já se sorteou nesta rodada (muda a cada reroll) */
  sorteio: number;
  atual: EtapaDraft;
}

function disponiveisDoTipo(tipo: string, time: PokemonLiga[]): PokemonLiga[] {
  const usados = new Set(time.map((p) => p.id));
  return POKEMON.filter((p) => p.tipos.includes(tipo) && !usados.has(p.id));
}

function sortearTipos(semente: number, time: PokemonLiga[], sorteio: number): EtapaDraft {
  const rng = aleatorioDe(semente, "tipos", time.length, sorteio);
  // Só tipos que ainda têm Pokémon suficientes pra montar as 3 opções
  const validos = POKEMON_TYPES.filter((t) => disponiveisDoTipo(t, time).length >= OPCOES_DE_POKEMON);
  return { etapa: "tipos", opcoes: embaralhar(rng, validos).slice(0, OPCOES_DE_TIPO) };
}

function sortearPokemon(semente: number, tipo: string, time: PokemonLiga[], sorteio: number): EtapaDraft {
  const rng = aleatorioDe(semente, "pokemon", time.length, tipo, sorteio);
  const opcoes = sortearPonderado(
    rng,
    disponiveisDoTipo(tipo, time),
    (p) => (p.lendario ? PESO_LENDARIO : 1),
    OPCOES_DE_POKEMON
  );
  return { etapa: "pokemon", tipo, opcoes };
}

export function novoDraft(semente: number): Draft {
  return { semente, time: [], rerolls: REROLLS, sorteio: 0, atual: sortearTipos(semente, [], 0) };
}

export function escolherTipo(draft: Draft, tipo: string): Draft {
  if (draft.atual.etapa !== "tipos" || !draft.atual.opcoes.includes(tipo)) return draft;
  return { ...draft, atual: sortearPokemon(draft.semente, tipo, draft.time, draft.sorteio) };
}

export function escolherPokemon(draft: Draft, id: number): Draft {
  if (draft.atual.etapa !== "pokemon") return draft;
  const escolhido = draft.atual.opcoes.find((p) => p.id === id);
  if (!escolhido) return draft;
  const time = [...draft.time, escolhido];
  return {
    ...draft,
    time,
    sorteio: 0,
    atual: time.length >= TAMANHO_TIME ? { etapa: "completo" } : sortearTipos(draft.semente, time, 0),
  };
}

/** Sorteia de novo as opções da etapa atual (tipos ou Pokémon), se ainda houver rerolls. */
export function reroll(draft: Draft): Draft {
  if (draft.rerolls <= 0 || draft.atual.etapa === "completo") return draft;
  const sorteio = draft.sorteio + 1;
  const atual =
    draft.atual.etapa === "tipos"
      ? sortearTipos(draft.semente, draft.time, sorteio)
      : sortearPokemon(draft.semente, draft.atual.tipo, draft.time, sorteio);
  return { ...draft, rerolls: draft.rerolls - 1, sorteio, atual };
}
