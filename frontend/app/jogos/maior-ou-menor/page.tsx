import type { Metadata } from "next";
import MaiorOuMenor from "./jogo";

export const metadata: Metadata = {
  title: "Maior ou Menor · DexForge",
  description: "Dois Pokémon, uma pergunta: o segundo é mais pesado, mais alto, mais rápido ou mais forte? Quantos você acerta seguidos?",
};

export default function MaiorOuMenorPage() {
  return <MaiorOuMenor />;
}
