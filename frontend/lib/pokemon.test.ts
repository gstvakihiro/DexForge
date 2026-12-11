import { describe, expect, it } from "vitest";
import { corDoTextoSobreTipo, nomeDoTipo, numeroDex, POKEMON_TYPES, TYPE_COLORS } from "@/lib/pokemon";
import { nomeLegivel } from "@/lib/pokeapi-servidor";

function luminancia(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("badges de tipo", () => {
  it.each(POKEMON_TYPES)("%s tem texto com contraste de pelo menos 4,5:1", (tipo) => {
    const fundo = luminancia(TYPE_COLORS[tipo]);
    const texto = luminancia(corDoTextoSobreTipo(tipo));
    const contraste = (Math.max(fundo, texto) + 0.05) / (Math.min(fundo, texto) + 0.05);
    expect(contraste).toBeGreaterThanOrEqual(4.5);
  });

  it("todos os tipos têm nome em português", () => {
    for (const tipo of POKEMON_TYPES) expect(nomeDoTipo(tipo)).not.toBe(tipo);
    expect(nomeDoTipo("fire")).toBe("Fogo");
  });
});

describe("formatação", () => {
  it("número da Pokédex com três dígitos", () => {
    expect(numeroDex(6)).toBe("Nº 006");
    expect(numeroDex(1025)).toBe("Nº 1025");
  });

  it("nome legível para formas alternativas", () => {
    expect(nomeLegivel("charizard-mega-x")).toBe("Charizard Mega X");
    expect(nomeLegivel("vulpix-alola")).toBe("Vulpix Alola");
  });
});
