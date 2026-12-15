import type { Metadata } from "next";
import DexDoDia from "./dex";

export const metadata: Metadata = {
  title: "Dex do Dia · DexForge",
  description: "Um Pokémon secreto por dia: descubra pelas pistas (Clássico) ou pela silhueta (Sombra).",
};

type Props = { searchParams: Promise<{ [chave: string]: string | string[] | undefined }> };

export default async function DexDoDiaPage({ searchParams }: Props) {
  const { modo } = await searchParams;
  return <DexDoDia modo={modo === "sombra" ? "sombra" : "classico"} />;
}
