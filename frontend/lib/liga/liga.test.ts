import { describe, expect, it } from "vitest";
import { criarAleatorio } from "@/lib/liga/aleatorio";
import { simularBatalha } from "@/lib/liga/batalha";
import { POKEMON, POR_ID, total } from "@/lib/liga/dados";
import {
  escolherPokemon,
  escolherTipo,
  novoDraft,
  OPCOES_DE_POKEMON,
  OPCOES_DE_TIPO,
  REROLLS,
  reroll,
  TAMANHO_TIME,
  type Draft,
} from "@/lib/liga/draft";
import { ESTAGIOS, gerarLiga } from "@/lib/liga/liga";
import { codificarResultado, decodificarResultado, hojeNaLiga, sementeDoDia } from "@/lib/liga/modo";

const pk = (id: number) => POR_ID.get(id)!;

function montarTimeCompleto(semente: number): Draft {
  let d = novoDraft(semente);
  while (d.atual.etapa !== "completo") {
    d = d.atual.etapa === "tipos" ? escolherTipo(d, d.atual.opcoes[0]) : escolherPokemon(d, d.atual.opcoes[0].id);
  }
  return d;
}

describe("dados", () => {
  it("tem as 1025 espécies com tipos e 6 stats", () => {
    expect(POKEMON).toHaveLength(1025);
    expect(pk(6)).toMatchObject({ nome: "charizard", tipos: ["fire", "flying"], lendario: false });
    expect(total(pk(6))).toBe(534);
    expect(pk(150).lendario).toBe(true);
  });
});

describe("montagem do time", () => {
  it("oferece 3 tipos e depois 3 Pokémon do tipo escolhido", () => {
    let d = novoDraft(1);
    expect(d.atual.etapa).toBe("tipos");
    if (d.atual.etapa !== "tipos") return;
    expect(new Set(d.atual.opcoes).size).toBe(OPCOES_DE_TIPO);
    const tipo = d.atual.opcoes[1];
    d = escolherTipo(d, tipo);
    if (d.atual.etapa !== "pokemon") throw new Error("esperava a etapa de Pokémon");
    expect(d.atual.opcoes).toHaveLength(OPCOES_DE_POKEMON);
    expect(d.atual.opcoes.every((p) => p.tipos.includes(tipo))).toBe(true);
  });

  it("completa com 6 Pokémon diferentes", () => {
    for (let s = 0; s < 50; s++) {
      const d = montarTimeCompleto(s);
      expect(d.time).toHaveLength(TAMANHO_TIME);
      expect(new Set(d.time.map((p) => p.id)).size).toBe(TAMANHO_TIME);
    }
  });

  it("aceita só opções que foram oferecidas", () => {
    const d = novoDraft(2);
    expect(escolherTipo(d, "tipo-inventado")).toBe(d);
    expect(escolherPokemon(d, 6)).toBe(d); // ainda está na etapa de tipos
  });

  it("tem 3 rerolls, que valem pra tipos e pra Pokémon", () => {
    let d = novoDraft(3);
    d = reroll(d);
    if (d.atual.etapa !== "tipos") throw new Error("o reroll de tipos continua na etapa de tipos");
    d = escolherTipo(d, d.atual.opcoes[0]);
    d = reroll(reroll(d));
    expect(d.rerolls).toBe(REROLLS - 3);
    expect(reroll(d)).toBe(d); // acabaram
  });

  it("lendários aparecem, mas raramente", () => {
    let oferecidos = 0;
    let lendarios = 0;
    for (let i = 0; i < 400; i++) {
      let d = novoDraft(1000 + i);
      if (d.atual.etapa !== "tipos") continue;
      d = escolherTipo(d, d.atual.opcoes[0]);
      if (d.atual.etapa !== "pokemon") continue;
      oferecidos += d.atual.opcoes.length;
      lendarios += d.atual.opcoes.filter((p) => p.lendario).length;
    }
    const proporcaoNaPokedex = POKEMON.filter((p) => p.lendario).length / POKEMON.length; // ~9%
    expect(lendarios).toBeGreaterThan(0);
    expect(lendarios / oferecidos).toBeLessThan(proporcaoNaPokedex / 2);
  });
});

describe("Liga do Dia", () => {
  it("a mesma semente oferece as mesmas opções, mesmo com escolhas diferentes antes", () => {
    const semente = sementeDoDia("2026-12-11");
    // Duas pessoas: uma escolhe o 1º tipo e o 1º Pokémon, a outra o último de cada
    let a = novoDraft(semente);
    let b = novoDraft(semente);
    expect(a.atual).toEqual(b.atual);
    for (let rodada = 0; rodada < 3; rodada++) {
      if (a.atual.etapa !== "tipos" || b.atual.etapa !== "tipos") throw new Error("esperava tipos");
      a = escolherTipo(a, a.atual.opcoes[0]);
      b = escolherTipo(b, b.atual.opcoes[2]);
      if (a.atual.etapa !== "pokemon" || b.atual.etapa !== "pokemon") throw new Error("esperava Pokémon");
      a = escolherPokemon(a, a.atual.opcoes[0].id);
      b = escolherPokemon(b, b.atual.opcoes[2].id);
    }
    // Times diferentes, mas os tipos oferecidos na rodada 4 são os mesmos
    expect(a.time).not.toEqual(b.time);
    if (a.atual.etapa !== "tipos" || b.atual.etapa !== "tipos") throw new Error("esperava tipos");
    expect(new Set(a.atual.opcoes)).toEqual(new Set(b.atual.opcoes));
  });

  it("muda de um dia pro outro, e a liga de adversários também é a mesma pra todos", () => {
    const hoje = sementeDoDia("2026-12-11");
    expect(novoDraft(hoje).atual).not.toEqual(novoDraft(sementeDoDia("2026-12-12")).atual);
    expect(gerarLiga(hoje)).toEqual(gerarLiga(hoje));
  });

  it("o dia vira à meia-noite de Brasília", () => {
    expect(hojeNaLiga(new Date("2026-12-12T02:59:00Z"))).toBe("2026-12-11");
    expect(hojeNaLiga(new Date("2026-12-12T03:00:00Z"))).toBe("2026-12-12");
  });
});

describe("resultado compartilhado", () => {
  const time = [6, 25, 94, 130, 143, 448].map(pk);

  it("vai e volta pela URL", () => {
    const codigo = codificarResultado({ modo: "dia", dia: "2026-12-11", vitorias: 3, rerolls: 1, time });
    expect(codigo).toBe("d-2026-12-11.3.1.6-25-94-130-143-448");
    expect(decodificarResultado(codigo)).toEqual({ modo: "dia", dia: "2026-12-11", vitorias: 3, rerolls: 1, time });
    const livre = codificarResultado({ modo: "livre", dia: null, vitorias: 5, rerolls: 0, time });
    expect(decodificarResultado(livre)?.modo).toBe("livre");
  });

  it("recusa códigos estragados", () => {
    for (const ruim of [null, "", "x", "l.6.0.1-2-3-4-5-6", "l.3.4.1-2-3-4-5-6", "l.3.0.1-2-3-4-5", "l.3.0.1-1-3-4-5-6", "l.3.0.1-2-3-4-5-9999"]) {
      expect(decodificarResultado(ruim)).toBeNull();
    }
  });
});

describe("liga", () => {
  it("tem 5 adversários de 6 Pokémon, ficando mais fortes", () => {
    const medias = ESTAGIOS.map(() => 0);
    for (let s = 0; s < 60; s++) {
      const liga = gerarLiga(s);
      expect(liga).toHaveLength(5);
      liga.forEach((adv, i) => {
        expect(adv.time).toHaveLength(6);
        medias[i] += adv.time.reduce((a, p) => a + total(p), 0) / 6 / 60;
      });
    }
    for (let i = 1; i < medias.length; i++) expect(medias[i]).toBeGreaterThan(medias[i - 1]);
  });

  it("Líder de Ginásio e Elite têm times de um tipo só, sem repetir o tipo", () => {
    const liga = gerarLiga(7);
    const temas = liga.filter((a) => a.tipo);
    expect(temas.map((a) => a.titulo)).toEqual(["Líder de Ginásio", "Elite dos Quatro", "Mestre da Elite"]);
    for (const adv of temas) expect(adv.time.every((p) => p.tipos.includes(adv.tipo!))).toBe(true);
    expect(new Set(temas.map((a) => a.tipo)).size).toBe(3);
  });

  it("só o Campeão pode ter lendário", () => {
    for (let s = 0; s < 40; s++) {
      const liga = gerarLiga(s);
      liga.slice(0, 4).forEach((adv) => expect(adv.time.some((p) => p.lendario)).toBe(false));
    }
  });
});

describe("batalha", () => {
  const fortes = [149, 248, 445, 376, 373, 635].map(pk); // Dragonite, Tyranitar, Garchomp, Metagross, Salamence, Hydreigon
  const fracos = [10, 13, 129, 191, 298, 401].map(pk); // Caterpie, Weedle, Magikarp, Sunkern, Azurill, Kricketot

  it("a mesma semente dá sempre o mesmo resultado", () => {
    const a = simularBatalha(fortes, fracos, criarAleatorio(9));
    const b = simularBatalha(fortes, fracos, criarAleatorio(9));
    expect(a).toEqual(b);
  });

  it("time muito mais forte vence, e o perdedor é nocauteado por inteiro", () => {
    const r = simularBatalha(fortes, fracos, criarAleatorio(10));
    expect(r.vencedor).toBe("jogador");
    expect(r.restantes.adversario).toBe(0);
    expect(r.nocautes.filter((n) => n.nocauteado.lado === "adversario")).toHaveLength(6);
  });

  it("registra cada golpe, e os nocautes batem com os golpes finais", () => {
    const r = simularBatalha(fortes, fracos, criarAleatorio(12));
    expect(r.golpes.length).toBeGreaterThanOrEqual(r.nocautes.length);
    expect(r.golpes.filter((g) => g.nocaute)).toHaveLength(r.nocautes.length);
    for (const g of r.golpes) {
      expect(g.dano).toBeGreaterThan(0);
      expect(g.vidaDefensor).toBeGreaterThanOrEqual(0);
      expect(g.vidaDefensor).toBeLessThanOrEqual(1);
      expect(g.nocaute).toBe(g.vidaDefensor === 0);
      expect(g.atacante.lado).not.toBe(g.defensor.lado);
    }
  });

  it("vantagem de tipo decide duelos equilibrados", () => {
    // Seis Pokémon de Água contra seis de Fogo, de força parecida
    const agua = [9, 55, 134, 160, 260, 503].map(pk);
    const fogo = [6, 59, 136, 157, 257, 500].map(pk);
    let vitoriasAgua = 0;
    for (let s = 0; s < 100; s++) if (simularBatalha(agua, fogo, criarAleatorio(s)).vencedor === "jogador") vitoriasAgua++;
    expect(vitoriasAgua).toBeGreaterThan(80);
  });

  it("imunidade não trava a batalha (Normal contra Fantasma)", () => {
    const normais = Array(6).fill(pk(143)); // Snorlax
    const fantasmas = Array(6).fill(pk(94)); // Gengar
    const r = simularBatalha(normais, fantasmas, criarAleatorio(11));
    expect(r.restantes.jogador === 0 || r.restantes.adversario === 0).toBe(true);
  });
});
