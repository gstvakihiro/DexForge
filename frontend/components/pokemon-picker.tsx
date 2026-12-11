"use client";

import { useEffect, useRef, useState } from "react";
import { searchPokemon, type PokemonSummary } from "@/lib/pokemon";

interface Props {
  onSelect: (pokemon: PokemonSummary) => void;
  placeholder?: string;
  /** IDs que não podem ser escolhidos (ex: quem já está no time) */
  desabilitados?: number[];
  disabled?: boolean;
}

interface Resultado {
  termo: string;
  itens: PokemonSummary[];
}

/**
 * Campo de busca com lista de sugestões: digita parte do nome e escolhe.
 * Usado no comparador e no Team Builder.
 */
export default function PokemonPicker({
  onSelect,
  placeholder = "Buscar Pokémon...",
  desabilitados = [],
  disabled = false,
}: Props) {
  const [texto, setTexto] = useState("");
  const [termo, setTermo] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [aberto, setAberto] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // Fecha a lista ao clicar fora
  useEffect(() => {
    function aoClicar(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("mousedown", aoClicar);
    return () => document.removeEventListener("mousedown", aoClicar);
  }, []);

  useEffect(() => {
    if (termo.length < 2) return;
    let cancelado = false;
    searchPokemon({ nome: termo, limit: 8 })
      .then((data) => {
        if (!cancelado) setResultado({ termo, itens: data.resultados });
      })
      .catch(() => {
        if (!cancelado) setResultado({ termo, itens: [] });
      });
    return () => {
      cancelado = true;
    };
  }, [termo]);

  function handleChange(valor: string) {
    setTexto(valor);
    setAberto(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setTermo(valor.trim().toLowerCase()), 300);
  }

  function escolher(p: PokemonSummary) {
    onSelect(p);
    setTexto("");
    setTermo("");
    setAberto(false);
  }

  const atual = resultado?.termo === termo ? resultado : null;
  const buscando = termo.length >= 2 && !atual;
  const mostrarLista = aberto && termo.length >= 2;

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        type="text"
        value={texto}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => setAberto(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setAberto(false);
          if (e.key === "Enter" && atual?.itens.length) {
            const primeiro = atual.itens.find((p) => !desabilitados.includes(p.id));
            if (primeiro) escolher(primeiro);
          }
        }}
        className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600 disabled:opacity-50"
      />
      {mostrarLista && (
        <ul className="absolute z-20 mt-1 w-full bg-neutral-900 border border-neutral-700 rounded-lg overflow-hidden shadow-xl max-h-80 overflow-y-auto">
          {buscando && <li className="px-4 py-3 text-sm text-neutral-500">Buscando...</li>}
          {atual && atual.itens.length === 0 && (
            <li className="px-4 py-3 text-sm text-neutral-500">Nenhum Pokémon encontrado.</li>
          )}
          {atual?.itens.map((p) => {
            const bloqueado = desabilitados.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={bloqueado}
                  onClick={() => escolher(p)}
                  className="w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-neutral-800 disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.sprite_url} alt="" className="w-8 h-8 object-contain" loading="lazy" />
                  <span className="text-neutral-500 font-mono text-xs w-12">
                    #{String(p.id).padStart(3, "0")}
                  </span>
                  <span className="capitalize">{p.nome}</span>
                  {bloqueado && <span className="ml-auto text-xs text-neutral-500">já no time</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
