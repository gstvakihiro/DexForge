"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getPokemonDetail, TYPE_COLORS, type PokemonDetail } from "@/lib/pokemon";
import ColecaoButtons from "@/components/colecao-buttons";

// Nomes amigáveis pros stats que a PokéAPI devolve em inglês
const STAT_LABELS: Record<string, string> = {
  hp: "HP",
  attack: "Ataque",
  defense: "Defesa",
  "special-attack": "Atq. Esp.",
  "special-defense": "Def. Esp.",
  speed: "Velocidade",
};

// Maior base stat possível na série (Blissey tem 255 de HP) — usado pra escalar as barras
const MAX_STAT = 255;

type Estado =
  | { chave: string; status: "ok"; pokemon: PokemonDetail }
  | { chave: string; status: "nao-encontrado" }
  | { chave: string; status: "erro" };

export default function PokemonDetailPage() {
  const params = useParams<{ nome: string }>();
  const nome = decodeURIComponent(params.nome).toLowerCase();

  // Mesmo padrão da página de busca: o resultado guarda a "chave" que o gerou,
  // e o loading é derivado — sem setState síncrono dentro de useEffect.
  const [estado, setEstado] = useState<Estado | null>(null);
  const [tocando, setTocando] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelado = false;
    getPokemonDetail(nome)
      .then((pokemon) => {
        if (cancelado) return;
        setEstado(
          pokemon
            ? { chave: nome, status: "ok", pokemon }
            : { chave: nome, status: "nao-encontrado" }
        );
      })
      .catch(() => {
        if (!cancelado) setEstado({ chave: nome, status: "erro" });
      });
    return () => {
      cancelado = true;
      audioRef.current?.pause();
    };
  }, [nome]);

  const atual = estado?.chave === nome ? estado : null;

  function tocarCry(url: string) {
    audioRef.current?.pause();
    const audio = new Audio(url);
    audio.volume = 0.4;
    audioRef.current = audio;
    setTocando(true);
    audio.onended = () => setTocando(false);
    audio.onerror = () => setTocando(false);
    audio.play().catch(() => setTocando(false));
  }

  if (!atual) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white px-4 py-10">
        <div className="max-w-4xl mx-auto animate-pulse">
          <div className="h-4 w-24 bg-neutral-800 rounded mb-8" />
          <div className="h-80 bg-neutral-900 border border-neutral-800 rounded-2xl" />
        </div>
      </main>
    );
  }

  if (atual.status !== "ok") {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-neutral-400 text-center">
          {atual.status === "nao-encontrado"
            ? `Não encontramos nenhum Pokémon chamado "${nome}".`
            : "Não conseguimos carregar esse Pokémon agora. Tenta de novo em instantes."}
        </p>
        <Link href="/pokemon" className="text-sm text-red-400 hover:text-red-300">
          ← Voltar pra Pokédex
        </Link>
      </main>
    );
  }

  const { pokemon } = atual;
  const corPrincipal = TYPE_COLORS[pokemon.tipos[0]] ?? "#888888";
  const totalStats = Object.values(pokemon.stats).reduce((a, b) => a + b, 0);
  const numero = `#${String(pokemon.id).padStart(3, "0")}`;

  return (
    <main
      className="min-h-screen text-white px-4 py-10"
      // Tema dinâmico: um gradiente com a cor do tipo principal no topo
      style={{
        background: `radial-gradient(ellipse at top, ${corPrincipal}55 0%, #0a0a0a 60%)`,
      }}
    >
      <div className="max-w-4xl mx-auto">
        <nav className="flex items-center justify-between mb-8 text-sm">
          <Link href="/pokemon" className="text-neutral-400 hover:text-white">
            ← Pokédex
          </Link>
          <div className="flex gap-4">
            {pokemon.id > 1 && (
              <Link href={`/pokemon/${pokemon.id - 1}`} className="text-neutral-400 hover:text-white">
                ‹ Anterior
              </Link>
            )}
            <Link href={`/pokemon/${pokemon.id + 1}`} className="text-neutral-400 hover:text-white">
              Próximo ›
            </Link>
          </div>
        </nav>

        <section className="grid md:grid-cols-2 gap-8 items-center mb-10">
          <div className="relative flex justify-center">
            <div
              className="absolute inset-8 rounded-full blur-3xl opacity-40"
              style={{ backgroundColor: corPrincipal }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pokemon.artwork_url ?? pokemon.sprite_url}
              alt={pokemon.nome}
              className="relative w-64 h-64 md:w-80 md:h-80 object-contain drop-shadow-2xl"
            />
          </div>

          <div>
            <span className="text-neutral-400 font-mono">{numero}</span>
            <h1 className="text-4xl md:text-5xl font-bold capitalize mt-1 mb-4">{pokemon.nome}</h1>

            <div className="flex gap-2 mb-6">
              {pokemon.tipos.map((t) => (
                <span
                  key={t}
                  className="px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide text-white"
                  style={{ backgroundColor: TYPE_COLORS[t] ?? "#888888" }}
                >
                  {t}
                </span>
              ))}
            </div>

            <dl className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-black/30 border border-white/10 rounded-xl p-4">
                <dt className="text-xs text-neutral-400">Altura</dt>
                {/* A PokéAPI usa decímetros e hectogramas: dividimos por 10 */}
                <dd className="text-lg font-semibold">{(pokemon.altura / 10).toFixed(1)} m</dd>
              </div>
              <div className="bg-black/30 border border-white/10 rounded-xl p-4">
                <dt className="text-xs text-neutral-400">Peso</dt>
                <dd className="text-lg font-semibold">{(pokemon.peso / 10).toFixed(1)} kg</dd>
              </div>
            </dl>

            <div className="mb-4">
              <ColecaoButtons pokemonId={pokemon.id} />
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href={`/comparar?a=${pokemon.nome}`}
                className="flex items-center gap-2 bg-black/30 border border-white/10 hover:border-white/30 rounded-lg px-4 py-2 text-sm transition-colors"
              >
                ⚖️ Comparar
              </Link>
              {pokemon.cry_url && (
                <button
                  onClick={() => tocarCry(pokemon.cry_url!)}
                  disabled={tocando}
                  className="flex items-center gap-2 bg-black/30 border border-white/10 hover:border-white/30 disabled:opacity-60 rounded-lg px-4 py-2 text-sm transition-colors"
                >
                  {tocando ? "🔊 Tocando..." : "🔈 Ouvir o grito"}
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="bg-black/30 border border-white/10 rounded-2xl p-6 mb-6">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="text-lg font-semibold">Stats base</h2>
            <span className="text-sm text-neutral-400">Total: {totalStats}</span>
          </div>
          <div className="flex flex-col gap-3">
            {Object.entries(pokemon.stats).map(([stat, valor]) => (
              <div key={stat} className="grid grid-cols-[6rem_2.5rem_1fr] items-center gap-3 text-sm">
                <span className="text-neutral-400">{STAT_LABELS[stat] ?? stat}</span>
                <span className="font-mono text-right">{valor}</span>
                <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, (valor / MAX_STAT) * 100)}%`,
                      backgroundColor: corPrincipal,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {pokemon.cadeia_evolucao.length > 1 && (
          <section className="bg-black/30 border border-white/10 rounded-2xl p-6">
            <h2 className="text-lg font-semibold mb-4">Cadeia de evolução</h2>
            <div className="flex flex-wrap items-center gap-3">
              {pokemon.cadeia_evolucao.map((evo, i) => (
                <div key={evo} className="flex items-center gap-3">
                  {i > 0 && <span className="text-neutral-500">→</span>}
                  <Link
                    href={`/pokemon/${evo}`}
                    className={`capitalize px-4 py-2 rounded-lg border transition-colors ${
                      evo === pokemon.nome
                        ? "border-white/40 bg-white/10 font-semibold"
                        : "border-white/10 hover:border-white/30"
                    }`}
                  >
                    {evo}
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
