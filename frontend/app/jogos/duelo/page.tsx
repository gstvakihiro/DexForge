import type { Metadata } from "next";
import Duelo from "./jogo";

export const metadata: Metadata = {
  title: "Duelo de stats · DexForge",
  description: "Um jogo de cartas com Pokémon: escolha o stat, o maior leva as duas cartas. Ganha quem ficar com o baralho todo.",
};

export default function DueloPage() {
  return <Duelo />;
}
