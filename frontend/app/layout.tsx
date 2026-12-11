import type { Metadata } from "next";
// Fontes servidas pelo próprio site (sem depender do Google Fonts)
import "@fontsource/chakra-petch/500.css";
import "@fontsource/chakra-petch/600.css";
import "@fontsource/chakra-petch/700.css";
import "@fontsource-variable/figtree";
import "./globals.css";
import Aparelho from "@/components/aparelho";
import AvisoServidor from "@/components/aviso-servidor";
import ConquistaToaster from "@/components/conquista-toaster";
import { SCRIPT_TEMA } from "@/lib/tema";

// Endereço público do site: usado pra montar os links absolutos das prévias.
// Na Vercel, VERCEL_PROJECT_PRODUCTION_URL já vem preenchida automaticamente.
const URL_DO_SITE =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

const DESCRICAO = "Uma Pokédex completa: busca, coleção pessoal, comparador, team builder e conquistas.";

export const metadata: Metadata = {
  metadataBase: new URL(URL_DO_SITE),
  title: "DexForge",
  description: DESCRICAO,
  openGraph: {
    title: "DexForge",
    description: DESCRICAO,
    siteName: "DexForge",
    locale: "pt_BR",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "DexForge", description: DESCRICAO },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: o script do tema pode adicionar a classe "dark" antes do React carregar
    <html lang="pt-BR" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-full">
        <Aparelho>{children}</Aparelho>
        <ConquistaToaster />
        <AvisoServidor />
      </body>
    </html>
  );
}
