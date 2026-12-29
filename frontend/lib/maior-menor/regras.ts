/**
 * Maior ou Menor: aparecem dois Pokémon e você diz se o segundo tem mais ou
 * menos peso, altura, velocidade ou stats que o primeiro. Cada acerto puxa um
 * Pokémon novo; o primeiro erro encerra a partida.
 */

import type { Aleatorio } from "@/lib/liga/aleatorio";
import { POKEMON, type PokemonGrade } from "@/lib/grade/regras";

export type ModoMaiorMenor = "misto" | "peso" | "altura" | "velocidade" | "stats";
export type Atributo = Exclude<ModoMaiorMenor, "misto">;
export type Palpite = "mais" | "menos";

export const MODOS: { modo: ModoMaiorMenor; nome: string }[] = [
  { modo: "misto", nome: "Misto" },
  { modo: "peso", nome: "Peso" },
  { modo: "altura", nome: "Altura" },
  { modo: "velocidade", nome: "Velocidade" },
  { modo: "stats", nome: "Stats somados" },
];

const numero = (n: number, casas: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

export const ATRIBUTOS: Record<
  Atributo,
  { nome: string; valor: (p: PokemonGrade) => number; mostrar: (v: number) => string; mais: string; menos: string; pergunta: (outro: string) => string }
> = {
  peso: { nome: "peso", valor: (p) => p.peso / 10, mostrar: (v) => `${numero(v, 1)} kg`, mais: "Mais pesado", menos: "Mais leve", pergunta: (o) => `É mais pesado ou mais leve que ${o}?` },
  altura: { nome: "altura", valor: (p) => p.altura / 10, mostrar: (v) => `${numero(v, 1)} m`, mais: "Mais alto", menos: "Mais baixo", pergunta: (o) => `É mais alto ou mais baixo que ${o}?` },
  velocidade: { nome: "velocidade", valor: (p) => p.velocidade, mostrar: (v) => numero(v, 0), mais: "Mais rápido", menos: "Mais lento", pergunta: (o) => `É mais rápido ou mais lento que ${o}?` },
  stats: { nome: "stats somados", valor: (p) => p.totalStats, mostrar: (v) => numero(v, 0), mais: "Mais forte", menos: "Mais fraco", pergunta: (o) => `Tem mais ou menos stats somados que ${o}?` },
};
const ATRIBUTOS_LISTA = Object.keys(ATRIBUTOS) as Atributo[];

export interface Rodada {
  /** Quem mostra o número (à esquerda) */
  conhecido: number;
  /** Quem você precisa adivinhar */
  desafiante: number;
  atributo: Atributo;
}

const sortear = (rng: Aleatorio) => POKEMON[Math.floor(rng() * POKEMON.length)];

export function atributoDa(modo: ModoMaiorMenor, rng: Aleatorio): Atributo {
  return modo === "misto" ? ATRIBUTOS_LISTA[Math.floor(rng() * ATRIBUTOS_LISTA.length)] : modo;
}

/**
 * Um desafiante que ainda não saiu na partida e não fica colado demais no valor
 * do conhecido (diferença de pelo menos 4%), pra rodada não virar cara ou coroa.
 */
export function proximoDesafiante(conhecido: PokemonGrade, atributo: Atributo, jaSairam: Set<number>, rng: Aleatorio): PokemonGrade {
  const v = ATRIBUTOS[atributo].valor(conhecido);
  let reserva: PokemonGrade | null = null;
  for (let i = 0; i < 60; i++) {
    const p = sortear(rng);
    if (p.id === conhecido.id || jaSairam.has(p.id)) continue;
    reserva ??= p;
    if (Math.abs(ATRIBUTOS[atributo].valor(p) - v) >= Math.max(1, v * 0.04)) return p;
  }
  return reserva ?? POKEMON.find((p) => p.id !== conhecido.id && !jaSairam.has(p.id))!;
}

export function primeiraRodada(modo: ModoMaiorMenor, rng: Aleatorio): Rodada {
  const conhecido = sortear(rng);
  const atributo = atributoDa(modo, rng);
  return { conhecido: conhecido.id, atributo, desafiante: proximoDesafiante(conhecido, atributo, new Set(), rng).id };
}

/** Empate conta como acerto. */
export function acertou(conhecido: PokemonGrade, desafiante: PokemonGrade, atributo: Atributo, palpite: Palpite): boolean {
  const a = ATRIBUTOS[atributo].valor(conhecido);
  const b = ATRIBUTOS[atributo].valor(desafiante);
  return a === b || (palpite === "mais" ? b > a : b < a);
}

export function textoDeCompartilhar(modo: ModoMaiorMenor, sequencia: number): string {
  const nome = MODOS.find((m) => m.modo === modo)!.nome;
  return `DexForge · Maior ou Menor (${nome})\nSequência de ${sequencia} 🔥`;
}

/** 5 XP por ponto de recorde (o servidor usa a mesma conta). */
export const XP_POR_PONTO = 5;
