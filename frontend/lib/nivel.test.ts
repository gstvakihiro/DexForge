import { describe, expect, it } from "vitest";
import { type Nivel, progressoNoNivel } from "@/lib/nivel";

const base: Nivel = {
  nivel: 2,
  titulo: "Aprendiz de Treinador",
  xp: 170,
  xp_do_nivel: 100,
  xp_do_proximo: 240,
  fontes: { pokedex: 170, geracoes: 0, conquistas: 0, liga: 0, dex: 0, grade: 0, maior_menor: 0, duelo: 0, masmorra: 0 },
  nivel_maximo: 2,
  titulo_escolhido: null,
  titulos: [],
};

describe("progresso no nível", () => {
  it("é a fração do caminho entre o nível atual e o próximo", () => {
    expect(progressoNoNivel(base)).toBe(0.5);
    expect(progressoNoNivel({ ...base, xp: 100 })).toBe(0);
  });
  it("fica cheio no nível máximo", () => {
    expect(progressoNoNivel({ ...base, nivel: 30, xp_do_proximo: null })).toBe(1);
  });
});
