import { ImageResponse } from "next/og";
import { CORES, TAMANHO_OG, TopoAparelho, carregarFontes } from "@/lib/og";

// Imagem que aparece ao compartilhar o link principal do site
export const alt = "DexForge: uma Pokédex completa com team builder, jogos diários e placar entre amigos";
export const size = TAMANHO_OG;
export const contentType = "image/png";

const artwork = (id: number) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

// Os três iniciais de Kanto no visor
const DESTAQUES = [1, 4, 7];

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: CORES.casco,
          padding: "48px 64px",
          fontFamily: "Chakra Petch",
        }}
      >
        <TopoAparelho />

        {/* Dobradiça em degrau */}
        <svg width="1072" height="28" viewBox="0 0 1072 28" style={{ marginTop: 22 }}>
          <path d="M0 4 H360 L400 24 H1072" fill="none" stroke={CORES.cascoEscuro} strokeWidth="5" />
        </svg>

        {/* Moldura + tela */}
        <div
          style={{
            marginTop: 18,
            flex: 1,
            display: "flex",
            background: CORES.moldura,
            borderRadius: 36,
            padding: 16,
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: CORES.tela,
              borderRadius: 24,
              padding: "0 48px",
              overflow: "hidden",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", width: 470 }}>
              <div style={{ fontSize: 56, fontWeight: 700, color: CORES.tinta, lineHeight: 1.05, display: "flex" }}>
                Uma Pokédex completa
              </div>
              <div style={{ marginTop: 18, fontSize: 28, fontWeight: 600, color: "#56655e", lineHeight: 1.3, display: "flex" }}>
                Team builder, coleção, jogos diários e placar entre amigos.
              </div>
            </div>
            {/* Largura fixa pros três caberem inteiros dentro da tela */}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "flex-end", width: 400 }}>
              {DESTAQUES.map((id, i) => (
                <img
                  key={id}
                  src={artwork(id)}
                  width={i === 1 ? 170 : 140}
                  height={i === 1 ? 170 : 140}
                  alt=""
                  style={{ marginLeft: i === 0 ? 0 : -14 }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await carregarFontes() }
  );
}
