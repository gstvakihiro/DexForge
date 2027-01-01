import type { Metadata } from "next";
import { diaCurto } from "@/lib/liga/modo";
import { decodificarResultado, frase } from "@/lib/masmorra/compartilhar";
import Masmorra from "./jogo";

type Props = { searchParams: Promise<{ [chave: string]: string | string[] | undefined }> };

const codigoDaUrl = (valor: string | string[] | undefined) => (typeof valor === "string" ? valor : null);

/** Sem resultado na URL: prévia geral. Com ?r=..., a prévia mostra o resultado compartilhado. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const codigo = codigoDaUrl((await searchParams).r);
  const r = decodificarResultado(codigo);
  const titulo = r
    ? `${frase(r)} ${r.modo === "infinito" ? "no Abismo sem fundo" : `na ${r.modo === "dia" && r.dia ? `Masmorra do Dia ${diaCurto(r.dia)}` : "Masmorra do DexForge"}`}`
    : "Masmorra do Dia · DexForge";
  const descricao = r
    ? "Desça você também: 10 andares no escuro, com o time montado pelo caminho."
    : "Desça 10 andares no escuro com um Pokémon, monte o time pelo caminho, evolua e enfrente os chefes. Uma masmorra nova todo dia.";
  const imagem = `/jogos/masmorra/imagem${r && codigo ? `?r=${encodeURIComponent(codigo)}` : ""}`;
  return {
    title: titulo,
    description: descricao,
    openGraph: { title: titulo, description: descricao, siteName: "DexForge", locale: "pt_BR", type: "website", images: [{ url: imagem, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: titulo, description: descricao, images: [imagem] },
  };
}

export default async function MasmorraPage({ searchParams }: Props) {
  const r = decodificarResultado(codigoDaUrl((await searchParams).r));
  return <Masmorra compartilhado={r} />;
}
