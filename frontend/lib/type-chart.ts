/**
 * Tabela de efetividade de tipos (regras da Geração VI em diante).
 *
 * Só guardamos o que é diferente de 1x: se uma combinação não aparece aqui,
 * o dano é neutro. Formato: TABELA[tipoDoAtaque][tipoDoDefensor] = multiplicador.
 */

import { POKEMON_TYPES } from "@/lib/pokemon";

const TABELA: Record<string, Record<string, number>> = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: {
    fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5,
    bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5,
  },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: {
    normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5,
    rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5,
  },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: {
    fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2,
    ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5,
  },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

/** Multiplicador de um ataque do tipo `ataque` contra um Pokémon com `tiposDefensor`. */
export function efetividade(ataque: string, tiposDefensor: string[]): number {
  return tiposDefensor.reduce((mult, def) => mult * (TABELA[ataque]?.[def] ?? 1), 1);
}

/** Para cada tipo de ataque, o multiplicador contra o Pokémon (ex: { fire: 4, water: 0.5, ... }). */
export function multiplicadoresDefensivos(tiposDefensor: string[]): Record<string, number> {
  return Object.fromEntries(POKEMON_TYPES.map((atk) => [atk, efetividade(atk, tiposDefensor)]));
}

/**
 * Melhor multiplicador que um atacante consegue usando ataques do próprio tipo (STAB)
 * contra o defensor. Ex: Pikachu (electric) contra Gyarados (water/flying) = 4.
 */
export function melhorStab(tiposAtacante: string[], tiposDefensor: string[]): number {
  return Math.max(...tiposAtacante.map((atk) => efetividade(atk, tiposDefensor)));
}

/** Texto curto pra um multiplicador: "4x", "½x", "¼x", "0x"... */
export function formatarMultiplicador(m: number): string {
  if (m === 0.5) return "½x";
  if (m === 0.25) return "¼x";
  return `${m}x`;
}
