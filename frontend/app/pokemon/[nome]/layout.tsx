import type { Metadata } from "next";
import { buscarPokemonNoServidor, capitalizar } from "@/lib/pokeapi-servidor";
import { nomeDoTipo, numeroDex } from "@/lib/pokemon";

/**
 * Título da aba e textos da prévia de link pra cada Pokémon
 * (a imagem da prévia vem do opengraph-image.tsx desta mesma pasta).
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ nome: string }>;
}): Promise<Metadata> {
  const { nome } = await params;
  const pokemon = await buscarPokemonNoServidor(decodeURIComponent(nome));

  if (!pokemon) {
    return { title: "Pokémon não encontrado | DexForge" };
  }

  const titulo = `${capitalizar(pokemon.nome)} | DexForge`;
  const descricao = `${numeroDex(pokemon.id)} · Tipo ${pokemon.tipos.map(nomeDoTipo).join(" e ")}. Stats, fraquezas e evolução no DexForge.`;

  return {
    title: titulo,
    description: descricao,
    openGraph: {
      title: titulo,
      description: descricao,
      siteName: "DexForge",
      locale: "pt_BR",
      type: "website",
    },
    twitter: { card: "summary_large_image", title: titulo, description: descricao },
  };
}

export default function PokemonLayout({ children }: { children: React.ReactNode }) {
  return children;
}
