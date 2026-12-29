import type { Metadata } from "next";
import GradeDoDia from "./grade";

export const metadata: Metadata = {
  title: "Grade do Dia · DexForge",
  description: "Uma grade 3×3 por dia: em cada casa, um Pokémon que cumpra a regra da linha e a da coluna.",
};

export default function GradeDoDiaPage() {
  return <GradeDoDia />;
}
