/**
 * Peças compartilhadas das imagens de prévia (Open Graph) — as imagens que
 * aparecem quando alguém compartilha um link do DexForge (WhatsApp, Discord, LinkedIn...).
 *
 * Roda no servidor, com o ImageResponse do Next (que só entende estilos inline
 * e fontes .ttf/.otf/.woff — por isso as fontes ficam em assets/fonts).
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const TAMANHO_OG = { width: 1200, height: 630 };

export const CORES = {
  casco: "#c4122f",
  cascoEscuro: "#8f0d22",
  moldura: "#25292c",
  tela: "#eef2ea",
  tinta: "#17201c",
  lente: "#2e9bea",
};

export async function carregarFontes() {
  const pasta = join(process.cwd(), "assets", "fonts");
  const [semibold, bold] = await Promise.all([
    readFile(join(pasta, "chakra-petch-latin-600-normal.woff")),
    readFile(join(pasta, "chakra-petch-latin-700-normal.woff")),
  ]);
  return [
    { name: "Chakra Petch", data: semibold, weight: 600 as const, style: "normal" as const },
    { name: "Chakra Petch", data: bold, weight: 700 as const, style: "normal" as const },
  ];
}

/** Topo do aparelho: lente, LEDs e o nome do site. */
export function TopoAparelho() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
      <div
        style={{
          width: 96,
          height: 96,
          borderRadius: 999,
          border: "8px solid white",
          boxShadow: `0 0 0 7px ${CORES.cascoEscuro}`,
          background: `radial-gradient(circle at 35% 32%, #ffffff 0%, #ffffff 13%, #7cc8ff 14%, ${CORES.lente} 55%, #155f9c 100%)`,
          display: "flex",
        }}
      />
      <div style={{ display: "flex", gap: 10, alignSelf: "flex-start", marginTop: 6 }}>
        {["#ff4d5e", "#ffd23f", "#43d17a"].map((cor) => (
          <div
            key={cor}
            style={{
              width: 22,
              height: 22,
              borderRadius: 999,
              background: cor,
              boxShadow: `0 0 0 3px ${CORES.cascoEscuro}`,
              display: "flex",
            }}
          />
        ))}
      </div>
      <div style={{ fontSize: 64, fontWeight: 700, color: "white", letterSpacing: -1, display: "flex" }}>
        DexForge
      </div>
    </div>
  );
}
