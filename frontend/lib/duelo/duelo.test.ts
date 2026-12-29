import { describe, expect, it } from "vitest";
import {
  baralho, carta, CARTAS_POR_JOGADOR, escolhaDoRival, escolherStat, jogadaDoRival, MAX_LENDARIOS, novaPartida,
  proximaRodada, RODADAS, sementeDoDia, usarTruque, valorSeu, vencedor, type Partida,
} from "@/lib/duelo/regras";
import { criarAleatorio } from "@/lib/liga/aleatorio";

describe("Duelo de stats", () => {
  it("baralho: 20 diferentes, 10 e 10, no máximo 2 lendários, e o do dia é igual pra todos", () => {
    for (let s = 1; s <= 200; s++) {
      const { voce, rival } = baralho(s);
      expect(voce).toHaveLength(CARTAS_POR_JOGADOR);
      expect(rival).toHaveLength(CARTAS_POR_JOGADOR);
      expect(new Set([...voce, ...rival]).size).toBe(20);
      expect([...voce, ...rival].filter((id) => carta(id).lendario).length).toBeLessThanOrEqual(MAX_LENDARIOS);
    }
    expect(baralho(sementeDoDia("2026-12-29"))).toEqual(baralho(sementeDoDia("2026-12-29")));
    expect(baralho(sementeDoDia("2026-12-30"))).not.toEqual(baralho(sementeDoDia("2026-12-29")));
  });

  it("quem tem o stat maior leva as duas cartas e escolhe o próximo", () => {
    let p = novaPartida(42, "normal");
    const [minha] = p.voce, [dele] = p.rival;
    const stat = carta(minha).stats.findIndex((v, i) => v !== carta(dele).stats[i]);
    p = escolherStat(p, stat);
    const ganhei = carta(minha).stats[stat] > carta(dele).stats[stat];
    expect(p.resultado).toBe(ganhei ? "voce" : "rival");
    p = proximaRodada(p);
    expect(p.voce.length).toBe(ganhei ? 11 : 9);
    expect(p.vez).toBe(ganhei ? "voce" : "rival");
    expect(p.rodada).toBe(2);
  });

  it("empate deixa as cartas na mesa pra quem vencer a próxima", () => {
    const base = novaPartida(1, "normal");
    const p: Partida = { ...base, voce: [25, 1, 4], rival: [25, 7, 10], fase: "escolher" };
    let q = proximaRodada(escolherStat(p, 0));
    expect(q.mesa).toEqual([25, 25]);
    expect(q.voce).toEqual([1, 4]);
    q = proximaRodada({ ...q, fase: "revelado", resultado: "voce", stat: 0 });
    expect(q.voce).toEqual([4, 1, 7, 25, 25]);
    expect(q.mesa).toEqual([]);
  });

  it("truques: um uso cada; Turbo vale 1,5× e Trocar manda a carta pro fim", () => {
    let p = novaPartida(7, "normal");
    const primeira = p.voce[0];
    p = usarTruque(p, "trocar");
    expect(p.voce[p.voce.length - 1]).toBe(primeira);
    expect(usarTruque(p, "trocar")).toBe(p); // já usado
    p = usarTruque(p, "turbo");
    expect(valorSeu(p, 1)).toBe(Math.round(carta(p.voce[0]).stats[1] * 1.5));
    p = usarTruque(p, "espiar");
    expect(p.espiado).not.toBeNull();
    expect(p.usouTruque).toBe(true);
  });

  it("rival difícil escolhe o stat mais forte em relação à média", () => {
    const shuckle = carta(213); // Defesa e Defesa Especial 230, o resto baixíssimo
    expect([2, 4]).toContain(escolhaDoRival(shuckle, "dificil", criarAleatorio(1)));
    const electrode = carta(101); // Velocidade 150
    expect(escolhaDoRival(electrode, "dificil", criarAleatorio(1))).toBe(5);
  });

  it("uma partida sempre termina, em no máximo 30 rodadas, e o Duelo do Dia se repete igual", () => {
    const jogar = (semente: number) => {
      let p = novaPartida(semente, "normal");
      for (let i = 0; i < 200 && p.fase !== "fim"; i++) {
        if (p.fase === "revelado") p = proximaRodada(p);
        else p = p.vez === "rival" ? jogadaDoRival(p) : escolherStat(p, 1);
      }
      return p;
    };
    for (let s = 1; s <= 50; s++) {
      const p = jogar(s);
      expect(p.fase).toBe("fim");
      expect(p.rodada).toBeLessThanOrEqual(RODADAS);
      expect(p.voce.length + p.rival.length + p.mesa.length).toBe(20);
      expect(["voce", "rival", "empate"]).toContain(vencedor(p));
    }
    expect(jogar(sementeDoDia("2026-12-29"))).toEqual(jogar(sementeDoDia("2026-12-29")));
  });
});
