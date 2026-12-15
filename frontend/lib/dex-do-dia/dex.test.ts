import { describe, expect, it } from "vitest";
import { ESPECIES, nomeLegivel, normalizar, POR_ID, sugestoes } from "@/lib/dex-do-dia/dados";
import { diaAnterior, sequenciaDeDias, type HistoricoDex } from "@/lib/dex-do-dia/historico";
import {
  comparar,
  diaDoAno,
  pokemonDoDia,
  textoDeCompartilhar,
  xpDoAcerto,
  zoomDaSombra,
} from "@/lib/dex-do-dia/regras";

const pk = (id: number) => POR_ID.get(id)!;

describe("dados", () => {
  it("tem as 1025 espécies com o que o jogo compara", () => {
    expect(ESPECIES).toHaveLength(1025);
    expect(pk(445)).toMatchObject({ nome: "garchomp", tipos: ["dragon", "ground"], geracao: 4, cor: "blue", estagio: 3, altura: 19, peso: 950 });
    expect(pk(133).estagio).toBe(1); // Eevee
    expect(pk(136).estagio).toBe(2); // Flareon
  });

  it("acha Pokémon pelo nome sem ligar pra acento, hífen ou maiúscula", () => {
    expect(normalizar("Mr. Mime")).toBe("mrmime");
    expect(sugestoes("ga", new Set()).map((p) => p.nome)).toContain("garchomp");
    expect(sugestoes("mr mime", new Set()).map((p) => p.nome)).toContain("mr-mime");
    expect(sugestoes("garchomp", new Set([445]))).toHaveLength(0); // já chutado
    expect(nomeLegivel(pk(122))).toBe("Mr Mime");
  });
});

describe("Pokémon do dia", () => {
  it("é o mesmo pra todo mundo no mesmo dia e muda no outro", () => {
    expect(pokemonDoDia("2026-12-15", "classico")).toEqual(pokemonDoDia("2026-12-15", "classico"));
    expect(pokemonDoDia("2026-12-15", "classico").id).not.toBe(pokemonDoDia("2026-12-16", "classico").id);
  });

  it("não se repete no mesmo ano, em nenhum dos modos", () => {
    for (const modo of ["classico", "sombra"] as const) {
      const ids = new Set<number>();
      for (let i = 0; i < 365; i++) {
        const dia = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
        ids.add(pokemonDoDia(dia, modo).id);
      }
      expect(ids.size).toBe(365);
    }
  });

  it("Clássico e Sombra nunca caem no mesmo Pokémon no mesmo dia", () => {
    for (let i = 0; i < 366; i++) {
      const dia = new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(0, 10);
      expect(pokemonDoDia(dia, "classico").id).not.toBe(pokemonDoDia(dia, "sombra").id);
    }
  });

  it("conta os dias do ano a partir de 1º de janeiro", () => {
    expect(diaDoAno("2026-01-01")).toBe(0);
    expect(diaDoAno("2026-12-31")).toBe(364);
    expect(diaDoAno("2028-12-31")).toBe(365);
  });
});

describe("comparação do Clássico", () => {
  const garchomp = pk(445);

  it("tudo igual quando acerta", () => {
    expect(Object.values(comparar(garchomp, garchomp)).every((r) => r === "igual")).toBe(true);
  });

  it("marca tipo na outra posição como parcial e dá a direção dos números", () => {
    const flygon = comparar(pk(330), garchomp); // Terra/Dragão contra Dragão/Terra
    expect(flygon).toEqual({
      tipo1: "parcial",
      tipo2: "parcial",
      geracao: "maior",
      cor: "diferente",
      estagio: "igual",
      altura: "menor",
      peso: "maior",
    });
  });

  it("dois Pokémon de um tipo só têm o 2º tipo igual (nenhum)", () => {
    const c = comparar(pk(25), pk(26)); // Pikachu x Raichu
    expect(c.tipo2).toBe("igual");
    // Um tipo só contra dois tipos: o 2º tipo é diferente
    expect(comparar(pk(25), garchomp).tipo2).toBe("diferente");
  });
});

describe("pontuação e compartilhar", () => {
  it("XP cai 5 por palpite extra, com mínimo de 20", () => {
    expect(xpDoAcerto(1)).toBe(60);
    expect(xpDoAcerto(3)).toBe(50);
    expect(xpDoAcerto(9)).toBe(20);
    expect(xpDoAcerto(50)).toBe(20);
  });

  it("a sombra se afasta a cada erro", () => {
    expect(zoomDaSombra(0)).toBeGreaterThan(zoomDaSombra(3));
    expect(zoomDaSombra(20)).toBe(1);
  });

  it("o texto de compartilhar não revela o Pokémon", () => {
    const dia = "2026-12-15";
    const secreto = pokemonDoDia(dia, "classico");
    const outro = secreto.id === 1 ? 4 : 1;
    const texto = textoDeCompartilhar(dia, "classico", [outro, secreto.id]);
    expect(texto.split("\n")).toHaveLength(3);
    expect(texto.split("\n")[0]).toBe("Dex do Dia 15/12 · Clássico 2");
    expect(texto.split("\n")[2]).toBe("🟩".repeat(7));
    expect(texto.toLowerCase()).not.toContain(secreto.nome);
  });
});

describe("sequência de dias", () => {
  const ok = { palpites: [1], acertou: true };
  it("conta dias seguidos com acerto e não quebra se hoje ainda não jogou", () => {
    const h: HistoricoDex = { "2026-12-12": { classico: ok }, "2026-12-13": { sombra: ok }, "2026-12-14": { classico: ok } };
    expect(sequenciaDeDias(h, "2026-12-14")).toBe(3);
    expect(sequenciaDeDias(h, "2026-12-15")).toBe(3);
    expect(sequenciaDeDias(h, "2026-12-16")).toBe(0);
  });
  it("vira o mês e o ano direitinho", () => {
    expect(diaAnterior("2027-01-01")).toBe("2026-12-31");
    expect(diaAnterior("2026-03-01")).toBe("2026-02-28");
  });
});
