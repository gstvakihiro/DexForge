import { describe, expect, it } from "vitest";
import { criarAleatorio } from "@/lib/liga/aleatorio";
import { pokemonDaGrade } from "@/lib/grade/regras";
import { acertou, ATRIBUTOS, atributoDa, primeiraRodada, proximoDesafiante, textoDeCompartilhar } from "@/lib/maior-menor/regras";

const pk = (id: number) => pokemonDaGrade(id)!;

describe("Maior ou Menor", () => {
  it("compara peso, altura, velocidade e stats", () => {
    const snorlax = pk(143), pikachu = pk(25);
    expect(acertou(pikachu, snorlax, "peso", "mais")).toBe(true);
    expect(acertou(pikachu, snorlax, "peso", "menos")).toBe(false);
    expect(acertou(snorlax, pikachu, "velocidade", "mais")).toBe(true);
    expect(acertou(snorlax, pikachu, "stats", "menos")).toBe(true);
    expect(ATRIBUTOS.peso.mostrar(ATRIBUTOS.peso.valor(snorlax))).toBe("460 kg");
    expect(ATRIBUTOS.altura.mostrar(ATRIBUTOS.altura.valor(pikachu))).toBe("0,4 m");
  });

  it("empate conta como acerto", () => {
    expect(acertou(pk(25), pk(25), "peso", "mais")).toBe(true);
    expect(acertou(pk(25), pk(25), "peso", "menos")).toBe(true);
  });

  it("o desafiante não repete e não fica colado no valor do conhecido", () => {
    const rng = criarAleatorio(42);
    const sairam = new Set<number>();
    let atual = pk(1);
    for (let i = 0; i < 200; i++) {
      const atributo = atributoDa("misto", rng);
      const p = proximoDesafiante(atual, atributo, sairam, rng);
      expect(p.id).not.toBe(atual.id);
      expect(sairam.has(p.id)).toBe(false);
      sairam.add(atual.id);
      atual = p;
    }
  });

  it("modo fixo usa sempre o mesmo atributo, e a primeira rodada sai da semente", () => {
    const rng = criarAleatorio(7);
    for (let i = 0; i < 20; i++) expect(atributoDa("altura", rng)).toBe("altura");
    expect(primeiraRodada("peso", criarAleatorio(3))).toEqual(primeiraRodada("peso", criarAleatorio(3)));
    expect(textoDeCompartilhar("velocidade", 12)).toBe("DexForge · Maior ou Menor (Velocidade)\nSequência de 12 🔥");
  });
});
