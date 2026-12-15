/**
 * Regras do Dex do Dia.
 *
 * - Um Pokémon por dia em cada modo (Clássico e Sombra), o mesmo para todo mundo.
 *   Cada ano tem uma ordem embaralhada dos 1025: nenhum se repete no mesmo ano.
 * - Tentativas ilimitadas; o que conta é quantas você usou.
 */

import { aleatorioDe, embaralhar } from "@/lib/liga/aleatorio";
import { diaCurto } from "@/lib/liga/modo";
import { ESPECIES, type EspecieDex, POR_ID } from "./dados";

export type ModoDex = "classico" | "sombra";
export const MODOS: ModoDex[] = ["classico", "sombra"];
export const NOME_DO_MODO: Record<ModoDex, string> = { classico: "Clássico", sombra: "Sombra" };

/** Posição do dia no ano (0 = 1º de janeiro), a partir de "AAAA-MM-DD". */
export function diaDoAno(dia: string): number {
  const [a, m, d] = dia.split("-").map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(a, 0, 1)) / 86_400_000);
}

const ordensDoAno = new Map<string, number[]>();
function ordemDoAno(ano: string, modo: ModoDex): number[] {
  const chave = `${ano}:${modo}`;
  let ordem = ordensDoAno.get(chave);
  if (!ordem) {
    ordem = embaralhar(aleatorioDe(0, "dex-do-dia", modo, ano), ESPECIES.map((p) => p.id));
    ordensDoAno.set(chave, ordem);
  }
  return ordem;
}

/** O Pokémon secreto do dia em cada modo. Os dois modos nunca caem no mesmo Pokémon. */
export function pokemonDoDia(dia: string, modo: ModoDex): EspecieDex {
  const ano = dia.slice(0, 4);
  const i = diaDoAno(dia);
  const classico = ordemDoAno(ano, "classico")[i % ESPECIES.length];
  if (modo === "classico") return POR_ID.get(classico)!;
  const sombras = ordemDoAno(ano, "sombra");
  let id = sombras[i % ESPECIES.length];
  if (id === classico) id = sombras[(i + 1) % ESPECIES.length];
  return POR_ID.get(id)!;
}

// ---- Clássico: comparar um palpite com o secreto ----

export type Resultado = "igual" | "parcial" | "diferente" | "maior" | "menor";
/** maior/menor: o secreto é maior/menor que o palpite */

export interface Comparacao {
  tipo1: Resultado;
  tipo2: Resultado;
  geracao: Resultado;
  cor: Resultado;
  estagio: Resultado;
  altura: Resultado;
  peso: Resultado;
}

function numero(palpite: number, secreto: number): Resultado {
  return secreto === palpite ? "igual" : secreto > palpite ? "maior" : "menor";
}

function tipo(meu: string | undefined, secreto: EspecieDex, posicao: 0 | 1): Resultado {
  const doSecreto = secreto.tipos[posicao];
  if (meu === doSecreto) return "igual"; // inclui "os dois não têm 2º tipo"
  if (meu && secreto.tipos.includes(meu)) return "parcial";
  return "diferente";
}

export function comparar(palpite: EspecieDex, secreto: EspecieDex): Comparacao {
  return {
    tipo1: tipo(palpite.tipos[0], secreto, 0),
    tipo2: tipo(palpite.tipos[1], secreto, 1),
    geracao: numero(palpite.geracao, secreto.geracao),
    cor: palpite.cor === secreto.cor ? "igual" : "diferente",
    estagio: palpite.estagio === secreto.estagio ? "igual" : "diferente",
    altura: numero(palpite.altura, secreto.altura),
    peso: numero(palpite.peso, secreto.peso),
  };
}

// ---- Sombra ----

/** Zoom da silhueta conforme os erros: começa bem de perto e se afasta a cada erro. */
const ZOOMS = [2.5, 2.15, 1.85, 1.55, 1.3, 1.1];
export function zoomDaSombra(erros: number): number {
  return ZOOMS[erros] ?? 1;
}
/** A partir deste erro, a Sombra mostra os tipos como dica. */
export const ERROS_PARA_DICA = 5;

// ---- Pontuação ----

/** XP por acerto: 60, menos 5 por palpite a mais, no mínimo 20. */
export function xpDoAcerto(tentativas: number): number {
  return Math.max(20, 60 - 5 * (tentativas - 1));
}

// ---- Compartilhar ----

const QUADRADO: Record<Resultado, string> = {
  igual: "🟩",
  parcial: "🟨",
  diferente: "🟥",
  maior: "🟥",
  menor: "🟥",
};

/** Grade de quadradinhos sem revelar o Pokémon (palpites do primeiro ao último). */
export function textoDeCompartilhar(dia: string, modo: ModoDex, palpites: number[]): string {
  const secreto = pokemonDoDia(dia, modo);
  const titulo = `Dex do Dia ${diaCurto(dia)} · ${NOME_DO_MODO[modo]} ${palpites.length}`;
  if (modo === "sombra") {
    return `${titulo}\n${palpites.map((id) => (id === secreto.id ? "🟩" : "🟥")).join("")}`;
  }
  const linhas = palpites.map((id) => {
    const c = comparar(POR_ID.get(id)!, secreto);
    return [c.tipo1, c.tipo2, c.geracao, c.cor, c.estagio, c.altura, c.peso].map((r) => QUADRADO[r]).join("");
  });
  return [titulo, ...linhas].join("\n");
}
