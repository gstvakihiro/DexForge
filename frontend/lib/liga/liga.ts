/**
 * A liga: 5 partidas, com adversários cada vez mais fortes.
 *
 * A dificuldade vem da força dos Pokémon do adversário (a soma dos stats base)
 * e, a partir do Líder de Ginásio, de times temáticos de um tipo só, como nos jogos.
 * Uma derrota encerra a liga. Entre as partidas, o time é curado.
 */

import { POKEMON_TYPES } from "@/lib/pokemon";
import { type Aleatorio, aleatorioDe, embaralhar, inteiro, sortearPonderado } from "./aleatorio";
import { POKEMON, type PokemonLiga, total } from "./dados";
import { TAMANHO_TIME } from "./draft";

export interface Estagio {
  titulo: string;
  /** Faixa da soma de stats dos Pokémon do adversário */
  forcaMin: number;
  forcaMax: number;
  /** Time de um tipo só (como um Líder de Ginásio) */
  temaDeTipo: boolean;
  /** Quantos lendários/míticos o adversário pode ter */
  lendarios: number;
}

export const ESTAGIOS: readonly Estagio[] = [
  { titulo: "Rival", forcaMin: 310, forcaMax: 470, temaDeTipo: false, lendarios: 0 },
  { titulo: "Líder de Ginásio", forcaMin: 400, forcaMax: 520, temaDeTipo: true, lendarios: 0 },
  { titulo: "Elite dos Quatro", forcaMin: 460, forcaMax: 560, temaDeTipo: true, lendarios: 0 },
  { titulo: "Mestre da Elite", forcaMin: 495, forcaMax: 600, temaDeTipo: true, lendarios: 0 },
  { titulo: "Campeão", forcaMin: 520, forcaMax: 720, temaDeTipo: false, lendarios: 1 },
];

export interface Adversario {
  estagio: number;
  titulo: string;
  /** Tipo do tema (Líder de Ginásio e Elite) */
  tipo: string | null;
  time: PokemonLiga[];
}

function montarTime(rng: Aleatorio, estagio: Estagio, tipo: string | null): PokemonLiga[] {
  const doTema = (p: PokemonLiga) => !tipo || p.tipos.includes(tipo);
  const naFaixa = (min: number, max: number) =>
    POKEMON.filter((p) => !p.lendario && doTema(p) && total(p) >= min && total(p) <= max);

  // Tipos com poucos Pokémon na faixa: alarga a faixa até ter o bastante
  let folga = 0;
  let candidatos = naFaixa(estagio.forcaMin, estagio.forcaMax);
  while (candidatos.length < TAMANHO_TIME && folga < 300) {
    folga += 20;
    candidatos = naFaixa(estagio.forcaMin - folga, estagio.forcaMax + folga);
  }

  const lendarios = estagio.lendarios > 0 ? inteiro(rng, 0, estagio.lendarios) : 0;
  const escolhidosLendarios = sortearPonderado(
    rng,
    POKEMON.filter((p) => p.lendario && doTema(p) && total(p) <= estagio.forcaMax),
    () => 1,
    lendarios
  );
  // Times mais fortes tendem a ter Pokémon mais fortes: peso pela força
  const comuns = sortearPonderado(rng, candidatos, (p) => total(p) - estagio.forcaMin + 60, TAMANHO_TIME - escolhidosLendarios.length);
  return embaralhar(rng, [...comuns, ...escolhidosLendarios]);
}

/** Gera os 5 adversários da liga de uma vez (sem repetir o tipo dos temáticos). */
export function gerarLiga(semente: number): Adversario[] {
  const rng = aleatorioDe(semente, "liga");
  const tiposDosTemas = embaralhar(rng, POKEMON_TYPES);
  let proximoTipo = 0;
  return ESTAGIOS.map((estagio, i) => {
    const tipo = estagio.temaDeTipo ? tiposDosTemas[proximoTipo++] : null;
    return { estagio: i, titulo: estagio.titulo, tipo, time: montarTime(rng, estagio, tipo) };
  });
}

/** O sorteio de cada batalha (golpes, críticos) também vem da semente da liga. */
export function aleatorioDaBatalha(semente: number, partida: number): Aleatorio {
  return aleatorioDe(semente, "batalha", partida);
}
