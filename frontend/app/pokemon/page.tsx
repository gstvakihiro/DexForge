"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  searchPokemon,
  POKEMON_TYPES,
  GENERATIONS,
  type PokemonSummary,
} from "@/lib/pokemon";

const PAGE_SIZE = 20;

export default function PokedexPage() {
  const [nomeInput, setNomeInput] = useState("");
  const [nomeDebounced, setNomeDebounced] = useState("");
  const [tipo, setTipo] = useState("");
  const [geracao, setGeracao] = useState("");

  const [resultados, setResultados] = useState<PokemonSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Debounce: só busca 400ms depois que a pessoa parar de digitar,
  // pra não disparar uma requisição a cada letra.
  useEffect(() => {
    const timer = setTimeout(() => setNomeDebounced(nomeInput), 400);
    return () => clearTimeout(timer);
  }, [nomeInput]);

  // Sempre que um filtro muda, volta pra primeira página
  useEffect(() => {
    setOffset(0);
  }, [nomeDebounced, tipo, geracao]);

  const carregar = useCallback(
    async (offsetAtual: number, substituir: boolean) => {
      setLoading(true);
      setErro(null);
      try {
        const data = await searchPokemon({
          nome: nomeDebounced || undefined,
          tipo: tipo || undefined,
          geracao: geracao || undefined,
          limit: PAGE_SIZE,
          offset: offsetAtual,
        });
        setResultados((prev) => (substituir ? data.resultados : [...prev, ...data.resultados]));
        setTotal(data.total);
      } catch {
        setErro("Não conseguimos buscar os Pokémon agora. Tenta de novo em instantes.");
      } finally {
        setLoading(false);
      }
    },
    [nomeDebounced, tipo, geracao]
  );

  useEffect(() => {
    carregar(0, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nomeDebounced, tipo, geracao]);

  function carregarMais() {
    const novoOffset = offset + PAGE_SIZE;
    setOffset(novoOffset);
    carregar(novoOffset, false);
  }

  const temMais = resultados.length < total;

  return (
    <main className="min-h-screen bg-neutral-950 text-white px-4 py-10">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8">
          <Link href="/" className="text-sm text-neutral-500 hover:text-neutral-300">
            ← Voltar
          </Link>
          <h1 className="text-3xl font-bold mt-2">
            Pokédex<span className="text-red-500">.</span>
          </h1>
        </header>

        {/* Filtros */}
        <div className="flex flex-col sm:flex-row gap-3 mb-8">
          <input
            type="text"
            placeholder="Buscar por nome..."
            value={nomeInput}
            onChange={(e) => setNomeInput(e.target.value)}
            className="flex-1 bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600"
          />
          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className="bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-neutral-600"
          >
            <option value="">Todos os tipos</option>
            {POKEMON_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={geracao}
            onChange={(e) => setGeracao(e.target.value)}
            className="bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-neutral-600"
          >
            <option value="">Todas as gerações</option>
            {GENERATIONS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </div>

        {/* Erro */}
        {erro && (
          <p className="text-red-400 text-sm mb-6 text-center">{erro}</p>
        )}

        {/* Estado vazio */}
        {!loading && !erro && resultados.length === 0 && (
          <p className="text-neutral-500 text-center py-12">
            Nenhum Pokémon encontrado com esses filtros.
          </p>
        )}

        {/* Grid de resultados */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {resultados.map((pokemon) => (
            <Link
              key={pokemon.id}
              href={`/pokemon/${pokemon.nome}`}
              className="group bg-neutral-900 border border-neutral-800 rounded-xl p-4 flex flex-col items-center gap-2 hover:border-neutral-600 transition-colors"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pokemon.sprite_url}
                alt={pokemon.nome}
                className="w-20 h-20 object-contain group-hover:scale-110 transition-transform"
                loading="lazy"
              />
              <span className="text-xs text-neutral-500">
                #{String(pokemon.id).padStart(3, "0")}
              </span>
              <span className="text-sm font-medium capitalize">{pokemon.nome}</span>
            </Link>
          ))}
        </div>

        {/* Loading skeleton */}
        {loading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 h-36 animate-pulse"
              />
            ))}
          </div>
        )}

        {/* Carregar mais */}
        {!loading && temMais && (
          <div className="flex justify-center mt-8">
            <button
              onClick={carregarMais}
              className="bg-neutral-900 border border-neutral-800 hover:border-neutral-600 rounded-lg px-6 py-2.5 text-sm transition-colors"
            >
              Carregar mais
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
