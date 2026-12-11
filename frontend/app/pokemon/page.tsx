"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  searchPokemon,
  POKEMON_TYPES,
  GENERATIONS,
  type PokemonSummary,
} from "@/lib/pokemon";
import RandomPokemonButton from "@/components/random-pokemon-button";

const PAGE_SIZE = 20;
const MENSAGEM_ERRO = "Não conseguimos buscar os Pokémon agora. Tenta de novo em instantes.";

interface Pagina {
  chave: string;
  resultados: PokemonSummary[];
  total: number;
}

export default function PokedexPage() {
  const [nomeInput, setNomeInput] = useState("");
  const [nomeDebounced, setNomeDebounced] = useState("");
  const [tipo, setTipo] = useState("");
  const [geracao, setGeracao] = useState("");

  // Resultado da última busca, marcado com a "chave" dos filtros que o geraram.
  // Assim o loading é derivado (chave atual != chave do resultado), sem
  // precisar de setState síncrono dentro de useEffect.
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [erro, setErro] = useState<{ chave: string; mensagem: string } | null>(null);
  const [carregandoMais, setCarregandoMais] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Limpa o timer do debounce se a página for desmontada
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // Debounce direto no onChange: só atualiza o filtro de nome 400ms depois
  // que a pessoa parar de digitar, pra não disparar uma requisição a cada letra.
  function handleNomeChange(valor: string) {
    setNomeInput(valor);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setNomeDebounced(valor), 400);
  }

  const chave = JSON.stringify({ nome: nomeDebounced, tipo, geracao });

  // Busca a primeira página sempre que os filtros mudam. Os setState só
  // acontecem dentro do callback da Promise (assíncrono), o que o React permite.
  useEffect(() => {
    let cancelado = false;
    searchPokemon({
      nome: nomeDebounced || undefined,
      tipo: tipo || undefined,
      geracao: geracao || undefined,
      limit: PAGE_SIZE,
      offset: 0,
    })
      .then((data) => {
        if (!cancelado) {
          setPagina({ chave, resultados: data.resultados, total: data.total });
        }
      })
      .catch(() => {
        if (!cancelado) setErro({ chave, mensagem: MENSAGEM_ERRO });
      });
    return () => {
      cancelado = true;
    };
  }, [chave, nomeDebounced, tipo, geracao]);

  const erroAtual = erro?.chave === chave ? erro.mensagem : null;
  const paginaAtual = pagina?.chave === chave ? pagina : null;
  const resultados = paginaAtual?.resultados ?? [];
  const total = paginaAtual?.total ?? 0;
  const loading = (!paginaAtual && !erroAtual) || carregandoMais;

  async function carregarMais() {
    if (!paginaAtual) return;
    setCarregandoMais(true);
    try {
      const data = await searchPokemon({
        nome: nomeDebounced || undefined,
        tipo: tipo || undefined,
        geracao: geracao || undefined,
        limit: PAGE_SIZE,
        offset: paginaAtual.resultados.length,
      });
      setPagina((prev) =>
        prev && prev.chave === chave
          ? { ...prev, resultados: [...prev.resultados, ...data.resultados], total: data.total }
          : prev
      );
    } catch {
      setErro({ chave, mensagem: MENSAGEM_ERRO });
    } finally {
      setCarregandoMais(false);
    }
  }

  const temMais = resultados.length < total;

  return (
    <main className="min-h-screen bg-neutral-950 text-white px-4 py-10">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8">
          <div className="flex items-center justify-between">
            <Link href="/" className="text-sm text-neutral-500 hover:text-neutral-300">
              ← Voltar
            </Link>
            <nav className="flex gap-4 text-sm text-neutral-400">
              <Link href="/comparar" className="hover:text-white">Comparar</Link>
              <Link href="/times" className="hover:text-white">Times</Link>
              <Link href="/colecao" className="hover:text-white">Minha coleção</Link>
            </nav>
          </div>
          <div className="flex items-end justify-between gap-4 mt-2">
            <h1 className="text-3xl font-bold">
              Pokédex<span className="text-red-500">.</span>
            </h1>
            <RandomPokemonButton />
          </div>
        </header>

        {/* Filtros */}
        <div className="flex flex-col sm:flex-row gap-3 mb-8">
          <input
            type="text"
            placeholder="Buscar por nome..."
            value={nomeInput}
            onChange={(e) => handleNomeChange(e.target.value)}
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
        {erroAtual && (
          <p className="text-red-400 text-sm mb-6 text-center">{erroAtual}</p>
        )}

        {/* Estado vazio */}
        {!loading && !erroAtual && resultados.length === 0 && (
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
