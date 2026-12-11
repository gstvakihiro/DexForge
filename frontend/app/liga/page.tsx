import type { Metadata } from "next";
import { ESTAGIOS } from "@/lib/liga/liga";
import { decodificarResultado, diaCurto } from "@/lib/liga/modo";
import Jogo from "./jogo";

type Props = { searchParams: Promise<{ [chave: string]: string | string[] | undefined }> };

function codigoDaUrl(valor: string | string[] | undefined) {
  return typeof valor === "string" ? valor : null;
}

/** Sem resultado na URL: prévia geral. Com ?r=..., a prévia mostra o resultado compartilhado. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const codigo = codigoDaUrl((await searchParams).r);
  const r = decodificarResultado(codigo);

  const titulo = r
    ? `${r.vitorias >= ESTAGIOS.length ? "Campeão" : `${r.vitorias} de 5 vitórias`} na ${
        r.modo === "dia" && r.dia ? `Liga do Dia ${diaCurto(r.dia)}` : "Liga DexForge"
      }`
    : "Liga · DexForge";
  const descricao = r
    ? "Monte seu time por sorteio e veja se vai mais longe."
    : "Monte um time de 6 escolhendo por tipo e enfrente 5 adversários cada vez mais fortes.";
  const imagem = `/liga/imagem${r && codigo ? `?r=${encodeURIComponent(codigo)}` : ""}`;

  return {
    title: titulo,
    description: descricao,
    openGraph: {
      title: titulo,
      description: descricao,
      siteName: "DexForge",
      locale: "pt_BR",
      type: "website",
      images: [{ url: imagem, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: titulo, description: descricao, images: [imagem] },
  };
}

export default async function LigaPage({ searchParams }: Props) {
  const r = decodificarResultado(codigoDaUrl((await searchParams).r));
  return <Jogo compartilhado={r} />;
}
