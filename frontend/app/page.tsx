import Link from "next/link";
import { getGoogleLoginUrl } from "@/lib/auth";
import RandomPokemonButton from "@/components/random-pokemon-button";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-neutral-950 text-white px-4">
      <h1 className="text-4xl font-bold tracking-tight">
        Dex<span className="text-red-500">Forge</span>
      </h1>
      <p className="text-neutral-400 text-center max-w-md">
        Uma Pokédex completa — busca, coleção pessoal, comparador e muito
        mais. Projeto em construção. 🚧
      </p>

      <div className="flex flex-col items-center gap-3">
        <Link
          href="/pokemon"
          className="bg-red-500 hover:bg-red-600 text-white font-medium px-6 py-3 rounded-lg transition-colors"
        >
          Explorar Pokédex
        </Link>

        <RandomPokemonButton />

        <div className="flex gap-4 text-sm text-neutral-400">
          <Link href="/comparar" className="hover:text-white">⚖️ Comparador</Link>
          <Link href="/times" className="hover:text-white">🧩 Team Builder</Link>
        </div>

        <a
          href={getGoogleLoginUrl()}
          className="flex items-center gap-3 bg-white text-neutral-900 font-medium px-6 py-3 rounded-lg hover:bg-neutral-200 transition-colors"
        >
          Entrar com Google
        </a>
      </div>

      <Link
        href="/dashboard"
        className="text-sm text-neutral-500 hover:text-neutral-300 underline"
      >
        Já tenho uma sessão ativa →
      </Link>
    </main>
  );
}
