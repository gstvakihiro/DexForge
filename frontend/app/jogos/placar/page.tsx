import type { Metadata } from "next";
import Placar from "./placar";

export const metadata: Metadata = {
  title: "Placar de hoje · DexForge",
  description: "Quem foi melhor hoje no Dex do Dia, na Grade do Dia, no Duelo do Dia, na Masmorra do Dia e na Liga do Dia.",
};

export default async function PlacarPage({ searchParams }: { searchParams: Promise<{ jogo?: string }> }) {
  const { jogo } = await searchParams;
  return <Placar jogoInicial={jogo === "liga" || jogo === "grade" || jogo === "duelo" || jogo === "masmorra" || jogo === "abismo" ? jogo : "dex"} />;
}
