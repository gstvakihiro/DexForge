import type { Metadata } from "next";
import Jogo from "./jogo";

export const metadata: Metadata = {
  title: "Liga · DexForge",
  description: "Monte um time de 6 escolhendo por tipo e enfrente 5 adversários cada vez mais fortes.",
};

export default function LigaPage() {
  return <Jogo />;
}
