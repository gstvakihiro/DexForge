"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import PokemonCard from "@/components/pokemon-card";
import RandomPokemonButton from "@/components/random-pokemon-button";
import {
  searchPokemon,
  POKEMON_TYPES,
  GENERATIONS,
  nomeDoTipo,
  type PokemonSummary,
} from "@/lib/pokemon";

const PAGE_SIZE = 24;
const MENSAGEM_ERRO = "A busca falhou. Confira sua conexão e tente de novo.";

interface Pagina {
  chave: string;
  resultados: PokemonSummary[];
  total: number;
}

const campo =
  "rounded-xl border-2 border-tinta/15 bg-white px-4 py-2.5 text-[15px] text-tinta focus:outline-none focus-visible:border-lente";

function Pokedex() {
  // A home manda o termo pela URL (/pokemon?nome=pika)
  const nomeInicial = useSearchParams().get("nome") ?? "";
  const [nomeInput, setNomeInput] = useState(nomeInicial);
  const [nomeDebounced, setNomeDebounced] = useState(nomeInicial);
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
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight text-tinta">Pokédex</h1>
          <p className="mt-1 text-tinta-suave" aria-live="polite">
            {paginaAtual
              ? `${total} Pokémon ${nomeDebounced || tipo || geracao ? "encontrados" : "registrados"}`
              : "Carregando registros…"}
          </p>
        </div>
        <RandomPokemonButton />
      </header>

      <div className="mb-8 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <label className="sr-only" htmlFor="filtro-nome">Buscar por nome</label>
        <input
          id="filtro-nome"
          type="search"
          placeholder="Buscar por nome"
          value={nomeInput}
          onChange={(e) => handleNomeChange(e.target.value)}
          className={`${campo} placeholder:text-tinta-suave/70`}
        />
        <label className="sr-only" htmlFor="filtro-tipo">Tipo</label>
        <select id="filtro-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className={campo}>
          <option value="">Todos os tipos</option>
          {POKEMON_TYPES.map((t) => (
            <option key={t} value={t}>
              {nomeDoTipo(t)}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="filtro-geracao">Geração</label>
        <select id="filtro-geracao" value={geracao} onChange={(e) => setGeracao(e.target.value)} className={campo}>
          <option value="">Todas as gerações</option>
          {GENERATIONS.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
      </div>

      {erroAtual && (
        <p role="alert" className="mb-6 rounded-xl bg-casco/10 px-4 py-3 text-center text-sm text-casco">
          {erroAtual}
        </p>
      )}

      {!loading && !erroAtual && resultados.length === 0 && (
        <div className="py-16 text-center">
          <p className="font-display text-xl font-semibold text-tinta">Nenhum Pokémon com esses filtros</p>
          <p className="mt-1 text-sm text-tinta-suave">Tente outro nome ou limpe o tipo e a geração.</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {resultados.map((p) => (
          <PokemonCard key={p.id} id={p.id} nome={p.nome} spriteUrl={p.sprite_url} tipos={p.tipos} />
        ))}
        {loading &&
          Array.from({ length: 8 }).map((_, i) => (
            <div key={`esqueleto-${i}`} className="aspect-[4/5] animate-pulse rounded-2xl bg-tela-funda" />
          ))}
      </div>

      {!loading && temMais && (
        <div className="mt-10 flex justify-center">
          <button
            onClick={carregarMais}
            className="rounded-xl bg-tinta px-6 py-3 font-display font-semibold text-white shadow-[0_4px_0_0_#000] transition-transform active:translate-y-1 active:shadow-none"
          >
            Mostrar mais {Math.min(PAGE_SIZE, total - resultados.length)}
          </button>
        </div>
      )}
    </div>
  );
}

export default function PokedexPage() {
  return (
    <Suspense fallback={null}>
      <Pokedex />
    </Suspense>
  );
}
