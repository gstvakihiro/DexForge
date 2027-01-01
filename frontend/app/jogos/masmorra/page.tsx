import type { Metadata } from "next";
import Masmorra from "./jogo";

export const metadata: Metadata = {
  title: "Masmorra do Dia · DexForge",
  description: "Desça 10 andares no escuro com um Pokémon, monte o time pelo caminho, evolua e enfrente os chefes. Uma masmorra nova todo dia.",
};

export default function MasmorraPage() {
  return <Masmorra />;
}
