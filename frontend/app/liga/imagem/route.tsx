import { ImageResponse } from "next/og";
import { CORES, TAMANHO_OG, TopoAparelho, carregarFontes } from "@/lib/og";
import { artwork } from "@/lib/liga/dados";
import { ESTAGIOS } from "@/lib/liga/liga";
import { decodificarResultado, diaCurto } from "@/lib/liga/modo";

/**
 * Imagem da prévia ao compartilhar um resultado da Liga: /liga/imagem?r=<código>.
 * Mostra até onde a pessoa chegou e o time. Sem código válido, mostra a Liga em geral.
 */
export async function GET(request: Request) {
  const r = decodificarResultado(new URL(request.url).searchParams.get("r"));
  const fontes = await carregarFontes();
  const campeao = r ? r.vitorias >= ESTAGIOS.length : false;

  const rotulo = r?.modo === "dia" && r.dia ? `Liga do Dia ${diaCurto(r.dia)}` : "Liga DexForge";
  const titulo = !r
    ? "Monte seu time e enfrente a liga"
    : campeao
      ? "Campeão da liga!"
      : `Parou ${ESTAGIOS[r.vitorias].titulo === "Elite dos Quatro" ? "na" : "no"} ${ESTAGIOS[r.vitorias].titulo}`;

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
            flexDirection: "column",
            background: CORES.moldura,
            borderRadius: 36,
            padding: 16,
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              background: CORES.tela,
              borderRadius: 24,
              padding: "20px 36px",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 24, fontWeight: 600, color: "#56655e", display: "flex" }}>{rotulo}</div>
              <div style={{ fontSize: 46, fontWeight: 700, color: CORES.tinta, display: "flex", lineHeight: 1.05 }}>
                {titulo}
              </div>
            </div>

            {/* Trilha das 5 partidas */}
            <div style={{ display: "flex", gap: 10 }}>
              {ESTAGIOS.map((e, i) => {
                const venceu = r ? i < r.vitorias : false;
                const perdeu = r ? i === r.vitorias : false;
                return (
                  <div
                    key={e.titulo}
                    style={{
                      flex: 1,
                      display: "flex",
                      justifyContent: "center",
                      padding: "5px 0",
                      borderRadius: 12,
                      fontSize: 18,
                      fontWeight: 600,
                      background: venceu ? "#17201c" : perdeu ? "#fbd5da" : "#dde3d9",
                      color: venceu ? "#ffffff" : perdeu ? CORES.casco : "#56655e",
                      border: perdeu ? `3px solid ${CORES.casco}` : "3px solid transparent",
                    }}
                  >
                    {e.titulo}
                  </div>
                );
              })}
            </div>

            {/* Time */}
            {r && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                {r.time.map((p) => (
                  <div
                    key={p.id}
                    style={{ display: "flex", background: "#ffffff", borderRadius: 18, padding: 6 }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={artwork(p.id)} width={112} height={112} alt="" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    {
      ...TAMANHO_OG,
      fonts: fontes,
      // O mesmo código sempre gera a mesma imagem
      headers: { "Cache-Control": "public, max-age=86400, immutable" },
    }
  );
}
