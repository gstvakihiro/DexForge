"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getRandomPokemon } from "@/lib/pokemon";

/**
 * Sorteia um Pokémon no backend e navega direto pra página de detalhe dele.
 */
export default function RandomPokemonButton() {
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
    <div className="flex flex-col items-start gap-1">
      <button
        onClick={sortear}
        disabled={sorteando}
        className="inline-flex items-center gap-2 rounded-xl border-2 border-tinta/15 bg-painel px-4 py-2.5 font-display text-sm font-semibold text-tinta transition-colors hover:border-tinta disabled:opacity-60"
      >
        <span aria-hidden className={sorteando ? "animate-spin" : ""}>
          🎲
        </span>
        {sorteando ? "Sorteando…" : "Pokémon aleatório"}
      </button>
      {erro && (
        <span className="text-xs text-alerta">O sorteio falhou. Tente de novo em instantes.</span>
      )}
    </div>
  );
}
