import { describe, expect, it } from "vitest";
import { POKEMON_TYPES } from "@/lib/pokemon";
import { efetividade, formatarMultiplicador, melhorStab, multiplicadoresDefensivos } from "@/lib/type-chart";

describe("tabela de tipos", () => {
  it("bate com as contagens oficiais (Geração VI em diante)", () => {
    const contagem: Record<string, number> = {};
    for (const atk of POKEMON_TYPES) {
      for (const def of POKEMON_TYPES) {
        const m = efetividade(atk, [def]);
        contagem[m] = (contagem[m] ?? 0) + 1;
      }
    }
    expect(contagem).toEqual({ "0": 8, "0.5": 61, "1": 204, "2": 51 });
  });

  it.each([
    ["electric", ["water", "flying"], 4],
    ["ground", ["flying"], 0],
    ["fire", ["grass", "steel"], 4],
    ["ice", ["dragon", "flying"], 4],
    ["water", ["water", "dragon"], 0.25],
    ["fighting", ["ghost"], 0],
    ["dragon", ["fairy"], 0],
    ["fairy", ["dragon"], 2],
  ] as const)("%s contra %j = %d", (ataque, defensor, esperado) => {
    expect(efetividade(ataque, [...defensor])).toBe(esperado);
  });

  it("calcula o melhor ataque do próprio tipo (STAB)", () => {
    expect(melhorStab(["electric"], ["water", "flying"])).toBe(4);
    expect(melhorStab(["fire", "flying"], ["water"])).toBe(1);
  });

  it("monta o quadro defensivo completo", () => {
    const charizard = multiplicadoresDefensivos(["fire", "flying"]);
    expect(Object.keys(charizard)).toHaveLength(18);
    expect(charizard.rock).toBe(4);
    expect(charizard.ground).toBe(0);
    expect(charizard.grass).toBe(0.25);
  });

  it("formata frações", () => {
    expect(formatarMultiplicador(0.5)).toBe("½x");
    expect(formatarMultiplicador(0.25)).toBe("¼x");
    expect(formatarMultiplicador(4)).toBe("4x");
  });
});
