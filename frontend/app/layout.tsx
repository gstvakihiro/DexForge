import type { Metadata } from "next";
// Fontes servidas pelo próprio site (sem depender do Google Fonts)
import "@fontsource/chakra-petch/500.css";
import "@fontsource/chakra-petch/600.css";
import "@fontsource/chakra-petch/700.css";
import "@fontsource-variable/figtree";
import "./globals.css";
import Aparelho from "@/components/aparelho";
import ConquistaToaster from "@/components/conquista-toaster";

export const metadata: Metadata = {
  title: "DexForge",
  description: "Uma Pokédex completa: busca, coleção pessoal, comparador, team builder e conquistas.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full">
        <Aparelho>{children}</Aparelho>
        <ConquistaToaster />
      </body>
    </html>
  );
}
