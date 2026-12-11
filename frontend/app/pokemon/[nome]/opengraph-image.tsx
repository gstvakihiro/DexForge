import { ImageResponse } from "next/og";
import { CORES, TAMANHO_OG, TopoAparelho, carregarFontes } from "@/lib/og";
import { buscarPokemonNoServidor, nomeLegivel, ULTIMO_NUMERO_POKEDEX } from "@/lib/pokeapi-servidor";
import { corDoTextoSobreTipo, corDoTipo, nomeDoTipo, numeroDex } from "@/lib/pokemon";

// Imagem da prévia ao compartilhar o link de um Pokémon
export const alt = "Ficha do Pokémon no DexForge";
export const size = TAMANHO_OG;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ nome: string }> }) {
  const { nome } = await params;
  const pokemon = await buscarPokemonNoServidor(decodeURIComponent(nome));
  const cor = corDoTipo(pokemon?.tipos[0]);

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
        <svg width="1072" height="28" viewBox="0 0 1072 28" style={{ marginTop: 22 }}>
          <path d="M0 4 H360 L400 24 H1072" fill="none" stroke={CORES.cascoEscuro} strokeWidth="5" />
        </svg>

        <div
          style={{
            marginTop: 18,
            flex: 1,
            display: "flex",
            background: CORES.moldura,
            borderRadius: 36,
            padding: 16,
            gap: 16,
          }}
        >
          {/* Visor com o artwork */}
          <div
            style={{
              width: 330,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 24,
              background: `radial-gradient(circle at 50% 45%, ${cor}, #1b2a30 78%)`,
            }}
          >
            {pokemon?.artworkUrl ? (
              <img src={pokemon.artworkUrl} width={280} height={280} alt="" />
            ) : (
              <div style={{ fontSize: 120, color: "white", display: "flex" }}>?</div>
            )}
          </div>

          {/* Tela com a ficha */}
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              background: CORES.tela,
              borderRadius: 24,
              padding: "0 48px",
            }}
          >
            {pokemon ? (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 34, fontWeight: 600, color: "#56655e", display: "flex" }}>
                  {pokemon.id < ULTIMO_NUMERO_POKEDEX ? numeroDex(pokemon.id) : "Forma alternativa"}
                </div>
                <div
                  style={{
                    fontSize: nomeLegivel(pokemon.nome).length > 16 ? 54 : nomeLegivel(pokemon.nome).length > 11 ? 64 : 84,
                    fontWeight: 700,
                    color: CORES.tinta,
                    lineHeight: 1,
                    letterSpacing: -2,
                    display: "flex",
                  }}
                >
                  {nomeLegivel(pokemon.nome)}
                </div>
                <div style={{ display: "flex", gap: 14, marginTop: 26 }}>
                  {pokemon.tipos.map((t) => (
                    <div
                      key={t}
                      style={{
                        display: "flex",
                        padding: "10px 26px",
                        borderRadius: 999,
                        fontSize: 30,
                        fontWeight: 600,
                        background: corDoTipo(t),
                        color: corDoTextoSobreTipo(t),
                      }}
                    >
                      {nomeDoTipo(t)}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 52, fontWeight: 700, color: CORES.tinta, display: "flex" }}>
                Pokémon não encontrado
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await carregarFontes() }
  );
}
