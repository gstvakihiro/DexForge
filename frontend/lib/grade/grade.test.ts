import { describe, expect, it } from "vitest";
import {
  CASAS,
  conferir,
  gradeDoDia,
  MINIMO_POR_CASA,
  pokemonDaGrade,
  REGRAS,
  respostasDa,
  textoDeCompartilhar,
  xpDaGrade,
} from "@/lib/grade/regras";

const regra = (id: string) => REGRAS.find((r) => r.id === id)!;

describe("Grade do Dia", () => {
  it("é a mesma pra todo mundo no mesmo dia e muda no outro", () => {
    const a = gradeDoDia("2026-12-29");
    expect(gradeDoDia("2026-12-29").linhas.map((r) => r.id)).toEqual(a.linhas.map((r) => r.id));
    const ids = (d: string) => [...gradeDoDia(d).linhas, ...gradeDoDia(d).colunas].map((r) => r.id).join();
    expect(ids("2026-12-30")).not.toBe(ids("2026-12-29"));
  });

  it("um ano inteiro de grades possíveis: toda casa tem respostas, 2+ tipos, sem cruzar regras iguais", () => {
    const inicio = Date.UTC(2027, 0, 1);
    for (let d = 0; d < 365; d++) {
      const dia = new Date(inicio + d * 86_400_000).toISOString().slice(0, 10);
      const g = gradeDoDia(dia);
      expect(g.respostas).toHaveLength(CASAS);
      for (const r of g.respostas) expect(r.length).toBeGreaterThanOrEqual(MINIMO_POR_CASA);
      const todas = [...g.linhas, ...g.colunas];
      expect(new Set(todas.map((r) => r.id)).size).toBe(6);
      expect(todas.filter((r) => r.categoria === "tipo").length).toBeGreaterThanOrEqual(2);
      for (const l of g.linhas) for (const c of g.colunas) if (l.categoria !== "tipo") expect(l.categoria).not.toBe(c.categoria);
    }
  });

  it("confere as duas regras da casa e diz qual falhou", () => {
    const g = { linhas: [regra("tipo-fire"), regra("tipo-water"), regra("lendario")], colunas: [regra("tipo-flying"), regra("geracao-1"), regra("pesado")], respostas: [] };
    const charizard = pokemonDaGrade(6)!;
    expect(conferir(g, 0, charizard)).toEqual({ certo: true });
    const r = conferir(g, 4, charizard); // Água × Geração 1
    expect(r.certo).toBe(false);
    if (!r.certo) expect(r.falhou.map((x) => x.id)).toEqual(["tipo-water"]);
    expect(respostasDa(regra("tipo-fire"), regra("tipo-flying")).map((p) => p.id)).toContain(6);
  });

  it("dados de cada regra batem com o Pokémon", () => {
    const snorlax = pokemonDaGrade(143)!;
    expect(regra("pesado").vale(snorlax)).toBe(true);
    expect(regra("um-tipo").vale(snorlax)).toBe(true);
    expect(regra("lendario").vale(pokemonDaGrade(150)!)).toBe(true);
    expect(regra("rapido").vale(pokemonDaGrade(101)!)).toBe(true); // Electrode, 150
    expect(regra("estagio-3").vale(pokemonDaGrade(3)!)).toBe(true);
  });

  it("XP e texto de compartilhar", () => {
    expect(xpDaGrade(0)).toBe(0);
    expect(xpDaGrade(7)).toBe(70);
    expect(xpDaGrade(9)).toBe(110);
    const texto = textoDeCompartilhar("2026-12-29", [1, 0, 3, 4, 5, 6, 0, 8, 9], 214);
    expect(texto).toBe("DexForge · Grade do Dia 29/12\n7/9 · raridade 214\n🟩⬛🟩\n🟩🟩🟩\n⬛🟩🟩");
  });
});
