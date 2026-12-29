import type { MetadataRoute } from "next";

/**
 * Manifesto do app: deixa o DexForge "instalável" no celular e no computador
 * (ícone na tela inicial, abre em tela cheia, sem a barra do navegador).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DexForge",
    short_name: "DexForge",
    description: "Pokédex completa, team builder e jogos diários: Dex do Dia, Grade do Dia, Maior ou Menor e Liga.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#c4122f",
    theme_color: "#c4122f",
    categories: ["games", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Atalhos ao segurar o ícone do app
    shortcuts: [
      { name: "Dex do Dia", url: "/jogos/dex-do-dia", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Liga", url: "/liga", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Pokédex", url: "/pokemon", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
