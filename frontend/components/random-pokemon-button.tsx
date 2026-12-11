"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getRandomPokemon } from "@/lib/pokemon";

interface Props {
  className?: string;
}

/**
 * Sorteia um Pokémon no backend e navega direto pra página de detalhe dele.
 */
export default function RandomPokemonButton({ className = "" }: Props) {
  const router = useRouter();
  const [sorteando, setSorteando] = useState(false);
  const [erro, setErro] = useState(false);

  async function sortear() {
    setSorteando(true);
    setErro(false);
    try {
      const pokemon = await getRandomPokemon();
      router.push(`/pokemon/${pokemon.nome}`);
    } catch {
      setErro(true);
      setSorteando(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        onClick={sortear}
        disabled={sorteando}
        className={`flex items-center gap-2 bg-neutral-900 border border-neutral-800 hover:border-neutral-600 disabled:opacity-60 rounded-lg px-4 py-2.5 text-sm transition-colors ${className}`}
      >
        <span className={sorteando ? "animate-spin" : ""}>🎲</span>
        {sorteando ? "Sorteando..." : "Pokémon aleatório"}
      </button>
      {erro && <span className="text-xs text-red-400">Não deu pra sortear agora. Tenta de novo.</span>}
    </div>
  );
}
