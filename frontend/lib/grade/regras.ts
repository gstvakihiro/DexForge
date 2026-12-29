/**
 * Grade do Dia: um tabuleiro 3×3 em que cada casa pede um Pokémon que cumpra a
 * regra da linha e a da coluna. A grade sai de uma semente com a data, então é
 * a mesma pra todo mundo no mesmo dia.
 */

import { criarAleatorio, hashTexto, type Aleatorio } from "@/lib/liga/aleatorio";
import { POR_ID as LIGA } from "@/lib/liga/dados";
import { ESPECIES, nomeLegivel, type EspecieDex } from "@/lib/dex-do-dia/dados";
import { TYPE_LABELS } from "@/lib/pokemon";

export const CASAS = 9;
export const PALPITES = 9;
/** Toda casa precisa ter pelo menos isso de respostas possíveis */
export const MINIMO_POR_CASA = 3;

export interface PokemonGrade extends EspecieDex {
  lendario: boolean;
  velocidade: number;
  totalStats: number;
}

export const POKEMON: readonly PokemonGrade[] = ESPECIES.map((p) => {
  const l = LIGA.get(p.id);
  const stats = l?.stats ?? [0, 0, 0, 0, 0, 0];
  return { ...p, lendario: l?.lendario ?? false, velocidade: stats[5], totalStats: stats.reduce((a, b) => a + b, 0) };
});
const POR_ID = new Map(POKEMON.map((p) => [p.id, p]));
export const pokemonDaGrade = (id: number) => POR_ID.get(id);

/** Regras de mesma categoria não se cruzam (dariam casas impossíveis), menos os tipos. */
type Categoria = "tipo" | "geracao" | "estagio" | "lendario" | "tipos" | "peso" | "altura" | "velocidade" | "stats" | "cor";

export interface Regra {
  id: string;
  categoria: Categoria;
  /** Texto da regra, ex: "Tipo Fogo", "Geração 4" */
  texto: string;
  /** Linha de baixo, menor (ex: a região da geração) */
  detalhe?: string;
  /** Pra regra de tipo: o tipo, que vira um badge colorido */
  tipo?: string;
  vale: (p: PokemonGrade) => boolean;
  /** Chance de sair no sorteio */
  peso: number;
}

const REGIOES = ["", "Kanto", "Johto", "Hoenn", "Sinnoh", "Unova", "Kalos", "Alola", "Galar", "Paldea"];
const CORES: Record<string, string> = {
  black: "preta", blue: "azul", brown: "marrom", gray: "cinza", green: "verde",
  pink: "rosa", purple: "roxa", red: "vermelha", white: "branca", yellow: "amarela",
};

export const REGRAS: readonly Regra[] = [
  ...Object.entries(TYPE_LABELS).map(([tipo, nome]): Regra => ({
    id: `tipo-${tipo}`, categoria: "tipo", texto: `Tipo ${nome}`, tipo, vale: (p) => p.tipos.includes(tipo), peso: 6,
  })),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g): Regra => ({
    id: `geracao-${g}`, categoria: "geracao", texto: `Geração ${g}`, detalhe: REGIOES[g], vale: (p) => p.geracao === g, peso: 2,
  })),
  { id: "estagio-1", categoria: "estagio", texto: "1º estágio", detalhe: "ainda não evoluiu", vale: (p) => p.estagio === 1, peso: 2 },
  { id: "estagio-2", categoria: "estagio", texto: "2º estágio", detalhe: "evoluiu uma vez", vale: (p) => p.estagio === 2, peso: 2 },
  { id: "estagio-3", categoria: "estagio", texto: "3º estágio", detalhe: "evoluiu duas vezes", vale: (p) => p.estagio === 3, peso: 1.5 },
  { id: "lendario", categoria: "lendario", texto: "Lendário", detalhe: "ou mítico", vale: (p) => p.lendario, peso: 1.5 },
  { id: "um-tipo", categoria: "tipos", texto: "Só um tipo", vale: (p) => p.tipos.length === 1, peso: 1.5 },
  { id: "pesado", categoria: "peso", texto: "100 kg ou mais", vale: (p) => p.peso >= 1000, peso: 1.5 },
  { id: "leve", categoria: "peso", texto: "Até 10 kg", vale: (p) => p.peso <= 100, peso: 1.5 },
  { id: "alto", categoria: "altura", texto: "2 m ou mais", vale: (p) => p.altura >= 20, peso: 1.2 },
  { id: "baixo", categoria: "altura", texto: "Até 50 cm", vale: (p) => p.altura <= 5, peso: 1.2 },
  { id: "rapido", categoria: "velocidade", texto: "Velocidade 100+", vale: (p) => p.velocidade >= 100, peso: 1.2 },
  { id: "forte", categoria: "stats", texto: "Stats somados 500+", vale: (p) => p.totalStats >= 500, peso: 1.2 },
  ...Object.entries(CORES).map(([cor, nome]): Regra => ({
    id: `cor-${cor}`, categoria: "cor", texto: `Cor ${nome}`, detalhe: "na Pokédex", vale: (p) => p.cor === cor, peso: 0.5,
  })),
];

export interface Grade {
  linhas: Regra[];
  colunas: Regra[];
  /** Respostas possíveis de cada casa, da esquerda pra direita e de cima pra baixo */
  respostas: PokemonGrade[][];
}

function sortear(rng: Aleatorio): Regra {
  const soma = REGRAS.reduce((s, r) => s + r.peso, 0);
  let v = rng() * soma;
  for (const r of REGRAS) if ((v -= r.peso) <= 0) return r;
  return REGRAS[REGRAS.length - 1];
}

export function respostasDa(linha: Regra, coluna: Regra): PokemonGrade[] {
  return POKEMON.filter((p) => linha.vale(p) && coluna.vale(p));
}

/** Monta uma grade boa a partir de uma semente: pelo menos 2 tipos, nada impossível. */
export function montarGrade(semente: number): Grade {
  const rng = criarAleatorio(semente);
  for (;;) {
    const escolhidas: Regra[] = [];
    while (escolhidas.length < 6) {
      const r = sortear(rng);
      if (!escolhidas.some((e) => e.id === r.id)) escolhidas.push(r);
    }
    const linhas = escolhidas.slice(0, 3);
    const colunas = escolhidas.slice(3);
    if (escolhidas.filter((e) => e.categoria === "tipo").length < 2) continue;
    if (linhas.some((a) => colunas.some((b) => a.categoria === b.categoria && a.categoria !== "tipo"))) continue;
    const respostas = linhas.flatMap((l) => colunas.map((c) => respostasDa(l, c)));
    if (respostas.every((r) => r.length >= MINIMO_POR_CASA)) return { linhas, colunas, respostas };
  }
}

export function gradeDoDia(dia: string): Grade {
  return montarGrade(hashTexto(`dexforge-grade-do-dia:${dia}`));
}

export const linhaDa = (casa: number) => Math.floor(casa / 3);
export const colunaDa = (casa: number) => casa % 3;

export type Conferencia = { certo: true } | { certo: false; falhou: Regra[] };

export function conferir(grade: Grade, casa: number, p: PokemonGrade): Conferencia {
  const regras = [grade.linhas[linhaDa(casa)], grade.colunas[colunaDa(casa)]];
  const falhou = regras.filter((r) => !r.vale(p));
  return falhou.length ? { certo: false, falhou } : { certo: true };
}

/** 10 XP por casa, mais 20 pela grade completa (o servidor usa a mesma conta). */
export function xpDaGrade(acertos: number): number {
  return acertos * 10 + (acertos === CASAS ? 20 : 0);
}

/** "DexForge · Grade do Dia 29/12 · 7/9" e a grade em quadradinhos */
export function textoDeCompartilhar(dia: string, respostas: number[], pontos?: number | null): string {
  const [, mes, d] = dia.split("-");
  const acertos = respostas.filter(Boolean).length;
  const linhas = [0, 1, 2].map((l) => [0, 1, 2].map((c) => (respostas[l * 3 + c] ? "🟩" : "⬛")).join(""));
  const raridade = pontos != null ? ` · raridade ${pontos}` : "";
  return [`DexForge · Grade do Dia ${d}/${mes}`, `${acertos}/9${raridade}`, ...linhas].join("\n");
}

export { nomeLegivel };
