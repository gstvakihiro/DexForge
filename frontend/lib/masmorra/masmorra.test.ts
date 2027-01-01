import { describe, expect, it } from "vitest";
import { codificarResultado, decodificarResultado } from "./compartilhar";
import {
  alvoChefe,
  brasasDaPartida,
  CHEFES_DO_ANDAR,
  comecar,
  distancia,
  EVO,
  evoluir,
  gerarAndar,
  melhorEfeito,
  N,
  novaPartida,
  P,
  sementeDoDia,
  simularLuta,
  textoDeCompartilhar,
  vidaMax,
  vizinhos,
} from "./regras";

const partida = (modo: "dia" | "livre" = "dia", melhorias: string[] = []) => novaPartida(modo, "2026-12-31", sementeDoDia("2026-12-31"), melhorias);

describe("Masmorra", () => {
  it("a Masmorra do Dia é igual pra todo mundo", () => {
    const a = partida(), b = partida();
    expect(a.iniciais.map((p) => p.id)).toEqual(b.iniciais.map((p) => p.id));
    comecar(a.e, a.iniciais[0].id);
    comecar(b.e, b.iniciais[0].id);
    expect(a.e.mapa).toEqual(b.e.mapa);
    expect(a.e.chefesPrevistos).toEqual(b.e.chefesPrevistos);
  });

  it("parceiros de tipos diferentes e chefes dos andares certos", () => {
    const { e, iniciais } = partida();
    expect(iniciais).toHaveLength(3);
    expect(new Set(iniciais.map((p) => p.tipos[0])).size).toBe(3);
    expect(CHEFES_DO_ANDAR[5].map((p) => p.id)).toContain(e.chefesPrevistos[5]);
    expect(CHEFES_DO_ANDAR[10].map((p) => p.id)).toContain(e.chefesPrevistos[10]);
  });

  it("cada andar tem uma escada longe do começo, e o chefe fica nela", () => {
    const { e, iniciais } = partida("livre");
    comecar(e, iniciais[0].id);
    for (let andar = 1; andar <= 10; andar++) {
      e.andar = andar;
      gerarAndar(e);
      const escada = e.mapa.findIndex((c) => c.t === "escada");
      expect(escada).toBeGreaterThanOrEqual(0);
      expect(distancia(escada, e.pos)).toBeGreaterThanOrEqual(5);
      expect(!!e.mapa[escada].chefe).toBe(andar === 5 || andar === 10);
      if (andar === 5) expect(e.mapa[escada].chefe?.id).toBe(e.chefesPrevistos[5]);
      // a passagem funda nunca pula um chefe
      if (e.mapa.some((c) => c.t === "funda")) expect([4, 5, 9, 10]).not.toContain(andar);
    }
  });

  it("você só enxerga a casa em que está e as vizinhas (a lanterna mostra as diagonais)", () => {
    const sem = partida("livre");
    comecar(sem.e, sem.iniciais[0].id);
    expect(sem.e.mapa.filter((c) => c.visto).length).toBe(1 + vizinhos(sem.e.pos).length);
    const com = partida("livre", ["lanterna"]);
    comecar(com.e, com.iniciais[0].id);
    expect(com.e.mapa.filter((c) => c.visto).length).toBeGreaterThan(1 + vizinhos(com.e.pos).length);
    expect(vizinhos(0)).toEqual([N, 1]);
  });

  it("as melhorias valem só na Partida livre", () => {
    const livre = partida("livre", ["mochila", "tocha", "parceiros", "treino"]);
    expect(livre.e.itens.pocao).toBe(2);
    expect(livre.e.energia).toBe(42);
    expect(livre.iniciais).toHaveLength(4);
    comecar(livre.e, livre.iniciais[0].id);
    expect(livre.e.time[0].nivel).toBe(10);
    const dia = partida("dia", ["mochila", "tocha", "parceiros", "treino"]);
    expect(dia.e.itens.pocao).toBe(1);
    expect(dia.iniciais).toHaveLength(3);
  });

  it("vantagem de tipo e evolução por nível", () => {
    expect(melhorEfeito(7, 4)).toBe(2); // Squirtle contra Charmander
    expect(melhorEfeito(4, 7)).toBe(0.5);
    expect(EVO["4"]).toEqual([[5, 11]]);
    const { e } = partida();
    e.time = [{ id: 4, nivel: 11, xp: 0, vida: 20, meu: true }];
    expect(evoluir(e)).toBe(1);
    expect(e.time[0].id).toBe(5);
    expect(e.filaEvo).toEqual([[4, 5]]);
    expect(P(5).nome).toBe("Charmeleon");
  });

  it("a luta termina com alguém sem vida", () => {
    const { e } = partida();
    const m = { id: 7, nivel: 10, xp: 0, vida: 0, meu: true };
    m.vida = vidaMax(m);
    const x = { id: 4, nivel: 6, vida: vidaMax({ id: 4, nivel: 6 }) };
    const rodadas = simularLuta(e, m, x, false);
    const [meu, dele] = rodadas[rodadas.length - 1];
    expect(meu === 0 || dele === 0).toBe(true);
  });

  it("brasas iguais às do servidor e o aviso do chefe", () => {
    const { e } = partida();
    Object.assign(e, { andar: 10, derrotados: 80, chefes: 2, venceu: true });
    expect(brasasDaPartida(e)).toBe(20 + 60 + 16 + 20);
    e.andar = 4;
    e.mapa = [];
    expect(alvoChefe(e)?.alvo).toBe(5);
    e.andar = 7;
    expect(alvoChefe(e)).toBeNull();
    expect(textoDeCompartilhar({ ...e, andar: 6, venceu: false, time: [] })).toContain("Cheguei no andar 6 de 10\n🟧🟧🟧🟧🟧🟧⬛⬛⬛⬛");
  });

  it("o código do link compartilhado vai e volta", () => {
    const { e } = partida();
    Object.assign(e, { andar: 7, venceu: false, passos: 164, time: [{ id: 6, nivel: 20, xp: 0, vida: 1 }, { id: 130, nivel: 20, xp: 0, vida: 1 }] });
    const codigo = codificarResultado(e);
    expect(codigo).toBe("d-2026-12-31.7.0.164.6-130");
    expect(decodificarResultado(codigo)).toEqual({ modo: "dia", dia: "2026-12-31", andar: 7, venceu: false, passos: 164, time: [6, 130] });
    expect(decodificarResultado("l.7.1.10.6")).toBeNull(); // venceu sem chegar no 10
    expect(decodificarResultado("l.3.0.10.0")).toBeNull();
    expect(decodificarResultado("l.3.0.10.1-2-3-4-5")).toBeNull();
  });
});
