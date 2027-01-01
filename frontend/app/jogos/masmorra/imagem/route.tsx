import { ImageResponse } from "next/og";
import { CORES, TAMANHO_OG, TopoAparelho, carregarFontes } from "@/lib/og";
import { artwork } from "@/lib/liga/dados";
import { diaCurto } from "@/lib/liga/modo";
import { decodificarResultado, frase } from "@/lib/masmorra/compartilhar";
import { ANDARES, CHEFES } from "@/lib/masmorra/regras";

const AMBAR = "#ffb547";
const NOITE = "#14111c";

/**
 * Imagem da prévia ao compartilhar um resultado da Masmorra: /jogos/masmorra/imagem?r=<código>.
 * Mostra até que andar a pessoa desceu e o time. Sem código válido, mostra o jogo em geral.
 */
export async function GET(request: Request) {
  const r = decodificarResultado(new URL(request.url).searchParams.get("r"));
  const fontes = await carregarFontes();
  const inf = r?.modo === "infinito";
  const rotulo = r?.modo === "dia" && r.dia ? `Masmorra do Dia ${diaCurto(r.dia)}` : inf ? "Abismo sem fundo · DexForge" : "Masmorra · DexForge";
  const titulo = r ? frase(r) : "Desça 10 andares no escuro";
  const sub = r ? `${r.passos} passos` : "Monte o time pelo caminho, evolua e enfrente os chefes.";
  const andar = r?.andar ?? 0;
  // No Abismo, a trilha mostra o bloco de 10 andares em que a pessoa parou
  const base = inf ? Math.floor((andar - 1) / ANDARES) * ANDARES : 0;
  const time = (r?.time ?? [92, 41, 74]).slice(0, 4);
  // O time fica numa linha só; quanto mais Pokémon, menores as caixas
  const caixa = [230, 230, 180, 124, 94][time.length];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: CORES.casco, padding: "48px 64px", fontFamily: "Chakra Petch" }}>
        <TopoAparelho />
        <svg width="1072" height="28" viewBox="0 0 1072 28" style={{ marginTop: 22 }}>
          <path d="M0 4 H360 L400 24 H1072" fill="none" stroke={CORES.cascoEscuro} strokeWidth="5" />
        </svg>
        <div style={{ marginTop: 18, flex: 1, display: "flex", background: CORES.moldura, borderRadius: 36, padding: 16 }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              borderRadius: 24,
              padding: "26px 36px",
              justifyContent: "space-between",
              alignItems: "center",
              backgroundColor: NOITE,
              backgroundImage: "radial-gradient(circle at 78% 60%, rgba(255,160,70,0.32) 0%, rgba(255,160,70,0.08) 30%, rgba(20,17,28,0) 55%)",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 14, width: 520, flexShrink: 0 }}>
              <div style={{ fontSize: 26, fontWeight: 600, color: AMBAR, display: "flex" }}>{rotulo}</div>
              <div style={{ fontSize: r?.venceu ? 50 : 56, fontWeight: 700, color: "#ffffff", display: "flex", lineHeight: 1.05 }}>{titulo}</div>
              <div style={{ fontSize: 24, fontWeight: 600, color: "#aaa3bc", display: "flex" }}>{sub}</div>
              {/* Os 10 andares: laranja até onde chegou, marca vermelha nos andares de chefe */}
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                {Array.from({ length: ANDARES }, (_, k) => (
                  <div
                    key={k}
                    style={{
                      width: 44,
                      height: 30,
                      borderRadius: 7,
                      display: "flex",
                      background: base + k < andar ? (inf ? "#b36bff" : AMBAR) : "#2a2438",
                      borderBottom: (inf ? (base + k + 1) % 5 === 0 : CHEFES.includes(k + 1)) ? "6px solid #ff5a6e" : "6px solid transparent",
                    }}
                  />
                ))}
              </div>
            </div>
            <div style={{ display: "flex", gap: 12, width: 420, flexShrink: 0, justifyContent: "flex-end", alignItems: "center" }}>
              {time.map((id) => (
                <div
                  key={id}
                  style={{
                    display: "flex",
                    width: caixa,
                    height: caixa,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 22,
                    background: "rgba(255,255,255,0.06)",
                    border: "2px solid rgba(255,255,255,0.1)",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={artwork(id)} width={caixa - 20} height={caixa - 20} alt="" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...TAMANHO_OG, fonts: fontes, headers: { "Cache-Control": "public, max-age=86400, immutable" } }
  );
}
