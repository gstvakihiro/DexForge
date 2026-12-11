/**
 * Simulação de batalha 6 contra 6.
 *
 * Simplificada, mas com as regras que importam pra montar o time:
 * - stats calculados no nível 50 a partir dos stats base;
 * - quem tem mais Velocidade ataca primeiro;
 * - cada Pokémon usa o melhor golpe que teria: um golpe de cada um dos seus
 *   tipos (com bônus de mesmo tipo, o "STAB") ou um golpe neutro de cobertura,
 *   físico ou especial, o que causar mais dano;
 * - dano pela fórmula dos jogos, com vantagem de tipo, variação aleatória e
 *   chance de acerto crítico;
 * - quem nocauteia continua com a vida que sobrou; vence quem nocautear os 6.
 */

import { efetividade } from "@/lib/type-chart";
import type { Aleatorio } from "./aleatorio";
import type { PokemonLiga } from "./dados";

const NIVEL = 50;
const PODER_STAB = 80;
const PODER_COBERTURA = 60;
const BONUS_STAB = 1.5;
const CHANCE_CRITICO = 1 / 24;
const LIMITE_TURNOS = 1000;

export type Lado = "jogador" | "adversario";

interface Lutador {
  pokemon: PokemonLiga;
  hpMax: number;
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export interface EventoNocaute {
  /** Quem atacou e nocauteou */
  atacante: { lado: Lado; indice: number };
  /** Quem foi nocauteado */
  nocauteado: { lado: Lado; indice: number };
  /** Como foi o golpe final */
  efeito: "super" | "pouco" | "normal";
  /** Vida que sobrou pro atacante (0 a 1) */
  vidaRestante: number;
}

/** Um golpe: é isso que a arena anima, um por vez. */
export interface EventoGolpe {
  atacante: { lado: Lado; indice: number };
  defensor: { lado: Lado; indice: number };
  dano: number;
  /** Vida do defensor depois do golpe (0 a 1) */
  vidaDefensor: number;
  efeito: "super" | "pouco" | "normal";
  critico: boolean;
  nocaute: boolean;
}

export interface ResultadoBatalha {
  vencedor: Lado;
  /** Todos os golpes, em ordem */
  golpes: EventoGolpe[];
  nocautes: EventoNocaute[];
  /** Quantos Pokémon de cada lado terminaram de pé */
  restantes: Record<Lado, number>;
}

function preparar(p: PokemonLiga): Lutador {
  const [hp, atk, def, spa, spd, spe] = p.stats;
  // Fórmulas do nível 50 (com valores individuais médios, sem treino)
  const stat = (base: number) => Math.floor(((2 * base + 15) * NIVEL) / 100) + 5;
  const hpMax = Math.floor(((2 * hp + 15) * NIVEL) / 100) + NIVEL + 10;
  return { pokemon: p, hpMax, hp: hpMax, atk: stat(atk), def: stat(def), spa: stat(spa), spd: stat(spd), spe: stat(spe) };
}

/** O golpe mais forte que o atacante teria contra este defensor. */
export function melhorGolpe(
  atacante: Lutador,
  defensor: Lutador
): { poder: number; stab: number; efetividade: number } {
  const razao = Math.max(atacante.atk / defensor.def, atacante.spa / defensor.spd);
  // Golpe neutro de cobertura: sempre existe, então nenhum Pokémon fica sem causar dano
  let melhor = { poder: PODER_COBERTURA * razao, stab: 1, efetividade: 1 };
  for (const tipo of atacante.pokemon.tipos) {
    const mult = efetividade(tipo, defensor.pokemon.tipos);
    if (PODER_STAB * BONUS_STAB * mult > melhor.poder / razao * melhor.stab * melhor.efetividade) {
      melhor = { poder: PODER_STAB * razao, stab: BONUS_STAB, efetividade: mult };
    }
  }
  return melhor;
}

function dano(
  atacante: Lutador,
  defensor: Lutador,
  rng: Aleatorio
): { valor: number; efeito: EventoNocaute["efeito"]; critico: boolean } {
  const golpe = melhorGolpe(atacante, defensor);
  const critico = rng() < CHANCE_CRITICO ? 1.5 : 1;
  const variacao = 0.85 + rng() * 0.15;
  const base = (((2 * NIVEL) / 5 + 2) * golpe.poder) / 50 + 2;
  const valor = Math.max(1, Math.floor(base * golpe.stab * golpe.efetividade * critico * variacao));
  return {
    valor,
    efeito: golpe.efetividade > 1 ? "super" : golpe.efetividade < 1 ? "pouco" : "normal",
    critico: critico > 1,
  };
}

export function simularBatalha(jogador: PokemonLiga[], adversario: PokemonLiga[], rng: Aleatorio): ResultadoBatalha {
  const times: Record<Lado, Lutador[]> = { jogador: jogador.map(preparar), adversario: adversario.map(preparar) };
  const ativo: Record<Lado, number> = { jogador: 0, adversario: 0 };
  const nocautes: EventoNocaute[] = [];
  const golpes: EventoGolpe[] = [];
  const outro = (lado: Lado): Lado => (lado === "jogador" ? "adversario" : "jogador");

  for (let turno = 0; turno < LIMITE_TURNOS; turno++) {
    if (ativo.jogador >= times.jogador.length || ativo.adversario >= times.adversario.length) break;
    const a = times.jogador[ativo.jogador];
    const b = times.adversario[ativo.adversario];
    const primeiro: Lado = a.spe > b.spe ? "jogador" : b.spe > a.spe ? "adversario" : rng() < 0.5 ? "jogador" : "adversario";

    for (const lado of [primeiro, outro(primeiro)]) {
      const atacante = times[lado][ativo[lado]];
      const alvoLado = outro(lado);
      const defensor = times[alvoLado][ativo[alvoLado]];
      const golpe = dano(atacante, defensor, rng);
      defensor.hp = Math.max(0, defensor.hp - golpe.valor);
      golpes.push({
        atacante: { lado, indice: ativo[lado] },
        defensor: { lado: alvoLado, indice: ativo[alvoLado] },
        dano: golpe.valor,
        vidaDefensor: defensor.hp / defensor.hpMax,
        efeito: golpe.efeito,
        critico: golpe.critico,
        nocaute: defensor.hp === 0,
      });
      if (defensor.hp === 0) {
        nocautes.push({
          atacante: { lado, indice: ativo[lado] },
          nocauteado: { lado: alvoLado, indice: ativo[alvoLado] },
          efeito: golpe.efeito,
          vidaRestante: atacante.hp / atacante.hpMax,
        });
        ativo[alvoLado]++;
        break; // quem entra no lugar do nocauteado não ataca neste turno
      }
    }
  }

  const restantes = {
    jogador: times.jogador.length - ativo.jogador,
    adversario: times.adversario.length - ativo.adversario,
  };
  return { vencedor: restantes.jogador > 0 ? "jogador" : "adversario", golpes, nocautes, restantes };
}
