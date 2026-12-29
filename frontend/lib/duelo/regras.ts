/**
 * Duelo de stats: um jogo de cartas contra o computador. Cada um começa com 10
 * cartas; quem está na vez escolhe um stat da própria carta e o maior valor leva
 * as duas. Empate deixa as cartas na mesa pra quem vencer a próxima.
 *
 * Tudo que é sorteado vem de uma semente: no Duelo do Dia, a da data (mesmo
 * baralho e mesmas escolhas do rival pra todo mundo); no livre, uma nova a cada partida.
 */

import { aleatorioDe, embaralhar, hashTexto, type Aleatorio } from "@/lib/liga/aleatorio";
import { POKEMON as LIGA, type PokemonLiga } from "@/lib/liga/dados";

export const CARTAS_POR_JOGADOR = 10;
export const RODADAS = 30;
export const TURBO = 1.5;
export const MAX_LENDARIOS = 2;

export const STATS = ["PS", "Ataque", "Defesa", "At. Esp.", "Def. Esp.", "Velocidade"] as const;
export const STATS_LONGOS = ["PS", "Ataque", "Defesa", "Ataque Especial", "Defesa Especial", "Velocidade"] as const;
/** Média de cada stat entre os 1025 (pro rival saber o que é "alto") */
const MEDIA = [70, 78, 73, 70, 70, 67];

export type NivelRival = "facil" | "normal" | "dificil";
export const NIVEIS: { nivel: NivelRival; nome: string; detalhe: string }[] = [
  { nivel: "facil", nome: "Fácil", detalhe: "escolhe quase ao acaso" },
  { nivel: "normal", nome: "Normal", detalhe: "costuma escolher o ponto forte" },
  { nivel: "dificil", nome: "Difícil", detalhe: "sempre escolhe o melhor stat" },
];

export type Truque = "espiar" | "trocar" | "turbo";
export type Lado = "voce" | "rival";

export interface Partida {
  semente: number;
  nivel: NivelRival;
  voce: number[];
  rival: number[];
  /** Cartas empatadas esperando quem vencer a próxima rodada */
  mesa: number[];
  vez: Lado;
  rodada: number;
  fase: "escolher" | "revelado" | "fim";
  stat: number | null;
  resultado: Lado | "empate" | null;
  truques: Record<Truque, boolean>;
  usouTruque: boolean;
  turbo: boolean;
  /** Stat da carta do rival mostrado pelo Espiar nesta rodada */
  espiado: number | null;
  sequencia: number;
  melhorSequencia: number;
}

export const carta = (id: number): PokemonLiga => LIGA[id - 1];

export const sementeDoDia = (dia: string) => hashTexto(`dexforge-duelo-do-dia:${dia}`);

/** 20 Pokémon diferentes (no máximo 2 lendários), divididos 10 e 10. */
export function baralho(semente: number): { voce: number[]; rival: number[] } {
  const rng = aleatorioDe(semente, "baralho");
  const lendarios = LIGA.filter((p) => p.lendario).map((p) => p.id);
  const comuns = LIGA.filter((p) => !p.lendario).map((p) => p.id);
  const quantos = rng() < 0.6 ? 1 + Math.floor(rng() * MAX_LENDARIOS) : 0;
  const ids = [...embaralhar(rng, lendarios).slice(0, quantos), ...embaralhar(rng, comuns).slice(0, CARTAS_POR_JOGADOR * 2 - quantos)];
  const todos = embaralhar(rng, ids);
  return { voce: todos.slice(0, CARTAS_POR_JOGADOR), rival: todos.slice(CARTAS_POR_JOGADOR) };
}

export function novaPartida(semente: number, nivel: NivelRival): Partida {
  const { voce, rival } = baralho(semente);
  return {
    semente, nivel, voce, rival, mesa: [], vez: "voce", rodada: 1, fase: "escolher", stat: null, resultado: null,
    truques: { espiar: true, trocar: true, turbo: true }, usouTruque: false, turbo: false, espiado: null,
    sequencia: 0, melhorSequencia: 0,
  };
}

/** Stats em ordem do mais forte pro mais fraco, em relação à média. */
function ranking(p: PokemonLiga): number[] {
  return p.stats.map((v, i) => ({ i, n: v / MEDIA[i] })).sort((a, b) => b.n - a.n).map((x) => x.i);
}

export function escolhaDoRival(p: PokemonLiga, nivel: NivelRival, rng: Aleatorio): number {
  const melhores = ranking(p);
  if (nivel === "dificil") return melhores[0];
  if (nivel === "facil") return rng() < 0.3 ? melhores[0] : Math.floor(rng() * 6);
  return rng() < 0.75 ? melhores[0] : melhores[Math.floor(rng() * 3)];
}

const rngDa = (p: Partida, etapa: string) => aleatorioDe(p.semente, etapa, p.rodada, p.voce.length);

/** O valor que conta na rodada pra você (o Turbo vale só pra você). */
export const valorSeu = (p: Partida, stat: number) => {
  const v = carta(p.voce[0]).stats[stat];
  return p.turbo ? Math.round(v * TURBO) : v;
};

export function usarTruque(p: Partida, truque: Truque): Partida {
  if (p.fase !== "escolher" || p.vez !== "voce" || !p.truques[truque]) return p;
  if (truque === "trocar" && p.voce.length < 2) return p;
  const novo: Partida = { ...p, truques: { ...p.truques, [truque]: false }, usouTruque: true };
  if (truque === "espiar") novo.espiado = Math.floor(rngDa(p, "espiar")() * 6);
  if (truque === "trocar") novo.voce = [...p.voce.slice(1), p.voce[0]];
  if (truque === "turbo") novo.turbo = true;
  return novo;
}

export function escolherStat(p: Partida, stat: number): Partida {
  if (p.fase !== "escolher") return p;
  const a = valorSeu(p, stat);
  const b = carta(p.rival[0]).stats[stat];
  const resultado: Partida["resultado"] = a === b ? "empate" : a > b ? "voce" : "rival";
  const sequencia = resultado === "voce" ? p.sequencia + 1 : resultado === "rival" ? 0 : p.sequencia;
  return { ...p, stat, resultado, fase: "revelado", sequencia, melhorSequencia: Math.max(p.melhorSequencia, sequencia) };
}

/** A escolha do rival na vez dele (sai da semente, então o Duelo do Dia é igual pra todos). */
export function jogadaDoRival(p: Partida): Partida {
  if (p.fase !== "escolher" || p.vez !== "rival") return p;
  return escolherStat(p, escolhaDoRival(carta(p.rival[0]), p.nivel, rngDa(p, "rival")));
}

export function proximaRodada(p: Partida): Partida {
  if (p.fase !== "revelado") return p;
  const [minha, ...voce] = p.voce;
  const [dele, ...rival] = p.rival;
  let mesa = p.mesa;
  let vez = p.vez;
  if (p.resultado === "empate") mesa = [...mesa, minha, dele];
  else {
    const premio = [minha, dele, ...mesa];
    mesa = [];
    if (p.resultado === "voce") voce.push(...premio);
    else rival.push(...premio);
    vez = p.resultado!;
  }
  const rodada = p.rodada + 1;
  const acabou = !voce.length || !rival.length || rodada > RODADAS;
  return { ...p, voce, rival, mesa, vez, rodada: acabou ? p.rodada : rodada, fase: acabou ? "fim" : "escolher", stat: null, resultado: null, turbo: false, espiado: null };
}

/** Quem tem mais cartas vence; as que ficaram na mesa não contam pra ninguém. */
export function vencedor(p: Partida): Lado | "empate" {
  return p.voce.length === p.rival.length ? "empate" : p.voce.length > p.rival.length ? "voce" : "rival";
}

/** Cartas no fim contando a mesa empatada a favor de ninguém, como o servidor espera (venceu = mais de 10). */
export const cartasNoFim = (p: Partida) => p.voce.length;

export function textoDeCompartilhar(p: Partida, dia: string | null): string {
  const titulo = dia ? `DexForge · Duelo do Dia ${dia.slice(8)}/${dia.slice(5, 7)}` : "DexForge · Duelo de stats";
  const v = vencedor(p);
  const linha = v === "voce" ? `Venci em ${p.rodada} rodadas, com ${p.voce.length} de 20 cartas` : v === "rival" ? `Perdi, fiquei com ${p.voce.length} de 20 cartas` : "Empate";
  return `${titulo}\n${linha}\nMaior sequência: ${p.melhorSequencia}`;
}
