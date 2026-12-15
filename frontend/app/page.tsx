"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import InstalarApp from "@/components/instalar-app";
import RandomPokemonButton from "@/components/random-pokemon-button";
import TipoBadge from "@/components/ui/tipo-badge";
import { corDoTipo, getRandomPokemon, numeroDex, type PokemonDetail } from "@/lib/pokemon";

const ATALHOS = [
  { href: "/pokemon", titulo: "Pokédex", texto: "Todos os Pokémon, com filtro por tipo e geração." },
  { href: "/comparar", titulo: "Comparar", texto: "Dois Pokémon lado a lado: stats e vantagem de tipo." },
  { href: "/times", titulo: "Times", texto: "Monte equipes de 6 e veja as fraquezas em comum." },
  { href: "/colecao", titulo: "Coleção", texto: "Seus favoritos, capturados e o progresso da Pokédex." },
  { href: "/jogos", titulo: "Jogos", texto: "Dex do Dia e Liga: desafios novos todo dia." },
];

export default function Home() {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [destaque, setDestaque] = useState<PokemonDetail | null>(null);

  // Um Pokémon sorteado pro visor. Se a API falhar, o visor só não aparece.
  useEffect(() => {
    let cancelado = false;
    getRandomPokemon()
      .then((p) => {
        if (!cancelado) setDestaque(p);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, []);

  function buscar(e: React.FormEvent) {
    e.preventDefault();
    const termo = busca.trim().toLowerCase();
    if (!termo) return router.push("/pokemon");
    // Número? Vai direto pra ficha. Nome? Abre a busca já filtrada.
    if (/^\d+$/.test(termo)) return router.push(`/pokemon/${Number(termo)}`);
    router.push(`/pokemon?nome=${encodeURIComponent(termo)}`);
  }

  return (
    <div className="flex flex-col gap-12">
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div>
          <h1 className="max-w-[14ch] font-display text-4xl font-bold leading-[1.05] tracking-tight text-tinta sm:text-6xl">
            Qual Pokémon você procura?
          </h1>
          <p className="mt-4 max-w-md text-tinta-suave">
            Busque pelo nome ou pelo número da Pokédex Nacional.
          </p>

          <form onSubmit={buscar} className="mt-7 flex max-w-lg gap-2" role="search">
            <label htmlFor="busca-home" className="sr-only">
              Nome ou número do Pokémon
            </label>
            <input
              id="busca-home"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Ex.: pikachu ou 25"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-xl border-2 border-tinta bg-painel px-4 py-3 text-base placeholder:text-tinta-suave/70 focus:outline-none focus-visible:border-lente"
            />
            <button
              type="submit"
              className="rounded-xl bg-casco px-5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none"
            >
              Buscar
            </button>
          </form>

          <div className="mt-4 flex">
            <RandomPokemonButton />
          </div>
        </div>

        {/* Visor com o Pokémon em destaque */}
        <div className="relative overflow-hidden rounded-3xl bg-moldura p-3">
          <div
            className="varredura relative flex aspect-[5/4] items-center justify-center rounded-2xl"
            style={{
              background: destaque
                ? `radial-gradient(circle at 50% 45%, ${corDoTipo(destaque.tipos[0])}aa, #1b2a30 72%)`
                : "#1b2a30",
            }}
          >
            {destaque ? (
              <>
                <span className="absolute left-4 top-3 font-display text-sm font-semibold text-white/70">
                  {numeroDex(destaque.id)}
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={destaque.artwork_url ?? destaque.sprite_url}
                  alt={destaque.nome}
                  className="h-[82%] w-[82%] object-contain drop-shadow-[0_12px_18px_rgb(0_0_0/0.45)]"
                />
              </>
            ) : (
              <span className="size-16 animate-pulse rounded-full bg-white/10" aria-hidden />
            )}
          </div>
          <div className="flex flex-col gap-3 px-2 pb-1 pt-3 sm:flex-row sm:items-center sm:justify-between">
            {destaque ? (
              <>
                <div className="min-w-0">
                  <p className="text-xs text-white/55">Em destaque agora</p>
                  <p className="truncate font-display text-xl font-semibold capitalize text-white">
                    {destaque.nome}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {destaque.tipos.map((t) => (
                    <TipoBadge key={t} tipo={t} tamanho="p" />
                  ))}
                  <Link
                    href={`/pokemon/${destaque.nome}`}
                    className="ml-1 rounded-full bg-painel px-3 py-1.5 font-display text-sm font-semibold text-tinta hover:bg-tela"
                  >
                    Ver ficha
                  </Link>
                </div>
              </>
            ) : (
              <p className="text-sm text-white/55">Ligando o visor…</p>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Atalhos" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {ATALHOS.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="group rounded-2xl border-2 border-tinta/10 bg-painel p-5 transition-colors hover:border-tinta"
          >
            <span className="font-display text-xl font-semibold text-tinta">{a.titulo}</span>
            <span className="mt-1 block text-sm text-tinta-suave">{a.texto}</span>
          </Link>
        ))}
      </section>

      <InstalarApp />
    </div>
  );
}
