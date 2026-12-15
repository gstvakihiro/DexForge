import type { Metadata } from "next";
import Jogos from "./jogos";

export const metadata: Metadata = {
  title: "Jogos · DexForge",
  description: "Dex do Dia e Liga: desafios de Pokémon novos todo dia.",
};

export default function JogosPage() {
  return <Jogos />;
}
