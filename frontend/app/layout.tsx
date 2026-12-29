import type { Metadata, Viewport } from "next";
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

const DESCRICAO = "Uma Pokédex completa: busca, coleção, comparador, team builder, jogos diários e placar entre amigos.";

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
  // Instalado no iPhone: abre em tela cheia, com o nome certo embaixo do ícone
  appleWebApp: { capable: true, title: "DexForge", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  // A cor da barra do navegador e do app instalado acompanha a carcaça do aparelho
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#c4122f" },
    { media: "(prefers-color-scheme: dark)", color: "#8f0d22" },
  ],
  // Deixa a barra de navegação de baixo respeitar a área do gesto do iPhone
  viewportFit: "cover",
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
