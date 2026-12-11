"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PokemonPicker from "@/components/pokemon-picker";
import { getPokemonDetail, TYPE_COLORS, type PokemonDetail } from "@/lib/pokemon";
import { formatarMultiplicador, melhorStab } from "@/lib/type-chart";

const STAT_LABELS: Record<string, string> = {
  hp: "HP",
  attack: "Ataque",
  defense: "Defesa",
  "special-attack": "Atq. Esp.",
  "special-defense": "Def. Esp.",
  speed: "Velocidade",
};
const MAX_STAT = 255;

type Carregado =
  | { nome: string; status: "ok"; pokemon: PokemonDetail }
  | { nome: string; status: "erro" };

/** Busca os detalhes de um Pokémon pelo nome, no mesmo padrão "chaveado" das outras páginas. */
function usePokemon(nome: string | null) {
  const [estado, setEstado] = useState<Carregado | null>(null);

  useEffect(() => {
    if (!nome) return;
    let cancelado = false;
    getPokemonDetail(nome)
      .then((pokemon) => {
        if (cancelado) return;
        setEstado(pokemon ? { nome, status: "ok", pokemon } : { nome, status: "erro" });
      })
      .catch(() => {
        if (!cancelado) setEstado({ nome, status: "erro" });
      });
    return () => {
      cancelado = true;
    };
  }, [nome]);

  if (!nome) return { pokemon: null, carregando: false, erro: false };
  const atual = estado?.nome === nome ? estado : null;
  return {
    pokemon: atual?.status === "ok" ? atual.pokemon : null,
    carregando: !atual,
    erro: atual?.status === "erro",
  };
}

function corDe(p: PokemonDetail) {
  return TYPE_COLORS[p.tipos[0]] ?? "#888888";
}

function Lado({
  rotulo,
  info,
  onTrocar,
}: {
  rotulo: string;
  info: ReturnType<typeof usePokemon>;
  onTrocar: (nome: string) => void;
}) {
  const { pokemon, carregando, erro } = info;
  return (
    <div className="flex flex-col items-center gap-3 bg-neutral-900/60 border border-neutral-800 rounded-2xl p-5">
      <div className="h-40 flex items-center justify-center">
        {carregando && <div className="w-32 h-32 rounded-full bg-neutral-800 animate-pulse" />}
        {pokemon && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={pokemon.artwork_url ?? pokemon.sprite_url}
            alt={pokemon.nome}
            className="h-40 w-40 object-contain drop-shadow-xl"
          />
        )}
        {!pokemon && !carregando && (
          <span className="text-5xl text-neutral-700">{erro ? "?" : "+"}</span>
        )}
      </div>
      {pokemon ? (
        <>
          <Link href={`/pokemon/${pokemon.nome}`} className="text-xl font-bold capitalize hover:underline">
            {pokemon.nome}
          </Link>
          <div className="flex gap-2">
            {pokemon.tipos.map((t) => (
              <span
                key={t}
                className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide"
                style={{ backgroundColor: TYPE_COLORS[t] ?? "#888888" }}
              >
                {t}
              </span>
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm text-neutral-500">
          {erro ? "Pokémon não encontrado." : carregando ? "Carregando..." : `Escolha o ${rotulo}`}
        </p>
      )}
      <PokemonPicker placeholder="Trocar Pokémon..." onSelect={(p) => onTrocar(p.nome)} />
    </div>
  );
}

function Comparador() {
  const router = useRouter();
  const params = useSearchParams();
  const nomeA = params.get("a");
  const nomeB = params.get("b");
  const a = usePokemon(nomeA);
  const b = usePokemon(nomeB);

  // A URL guarda a comparação: dá pra compartilhar o link
  function atualizarUrl(novoA: string | null, novoB: string | null) {
    const q = new URLSearchParams();
    if (novoA) q.set("a", novoA);
    if (novoB) q.set("b", novoB);
    router.replace(`/comparar?${q.toString()}`, { scroll: false });
  }

  const pa = a.pokemon;
  const pb = b.pokemon;
  const ambos = pa && pb;

  return (
    <div className="max-w-4xl mx-auto">
      <header className="mb-8 flex items-end justify-between">
        <div>
          <Link href="/pokemon" className="text-sm text-neutral-500 hover:text-neutral-300">
            ← Pokédex
          </Link>
          <h1 className="text-3xl font-bold mt-2">
            Comparador<span className="text-red-500">.</span>
          </h1>
        </div>
        {(nomeA || nomeB) && (
          <button
            onClick={() => atualizarUrl(nomeB, nomeA)}
            className="text-sm bg-neutral-900 border border-neutral-800 hover:border-neutral-600 rounded-lg px-4 py-2"
          >
            ⇄ Inverter
          </button>
        )}
      </header>

      <div className="grid grid-cols-2 gap-4 mb-8">
        <Lado rotulo="primeiro" info={a} onTrocar={(n) => atualizarUrl(n, nomeB)} />
        <Lado rotulo="segundo" info={b} onTrocar={(n) => atualizarUrl(nomeA, n)} />
      </div>

      {ambos && (
        <>
          {/* Stats lado a lado */}
          <section className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-6 mb-6">
            <h2 className="text-lg font-semibold mb-5 text-center">Stats base</h2>
            <div className="flex flex-col gap-3">
              {Object.keys(STAT_LABELS).map((stat) => {
                const va = pa.stats[stat] ?? 0;
                const vb = pb.stats[stat] ?? 0;
                return (
                  <div key={stat} className="grid grid-cols-[2.5rem_1fr_6rem_1fr_2.5rem] items-center gap-3 text-sm">
                    <span className={`font-mono text-right ${va > vb ? "font-bold text-white" : "text-neutral-500"}`}>
                      {va}
                    </span>
                    <div className="h-2.5 bg-white/5 rounded-full overflow-hidden flex justify-end">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(va / MAX_STAT) * 100}%`,
                          backgroundColor: corDe(pa),
                          opacity: va >= vb ? 1 : 0.4,
                        }}
                      />
                    </div>
                    <span className="text-center text-neutral-400 text-xs">{STAT_LABELS[stat]}</span>
                    <div className="h-2.5 bg-white/5 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(vb / MAX_STAT) * 100}%`,
                          backgroundColor: corDe(pb),
                          opacity: vb >= va ? 1 : 0.4,
                        }}
                      />
                    </div>
                    <span className={`font-mono ${vb > va ? "font-bold text-white" : "text-neutral-500"}`}>
                      {vb}
                    </span>
                  </div>
                );
              })}
              <Total a={pa} b={pb} />
            </div>
          </section>

          {/* Vantagem de tipo */}
          <section className="grid sm:grid-cols-2 gap-4 mb-6">
            <Matchup atacante={pa} defensor={pb} />
            <Matchup atacante={pb} defensor={pa} />
          </section>

          {/* Medidas */}
          <section className="grid grid-cols-2 gap-4">
            {[pa, pb].map((p) => (
              <div key={p.id} className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 flex justify-around text-sm">
                <div className="text-center">
                  <div className="text-neutral-500 text-xs">Altura</div>
                  <div className="font-semibold">{(p.altura / 10).toFixed(1)} m</div>
                </div>
                <div className="text-center">
                  <div className="text-neutral-500 text-xs">Peso</div>
                  <div className="font-semibold">{(p.peso / 10).toFixed(1)} kg</div>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

function Total({ a, b }: { a: PokemonDetail; b: PokemonDetail }) {
  const ta = Object.values(a.stats).reduce((x, y) => x + y, 0);
  const tb = Object.values(b.stats).reduce((x, y) => x + y, 0);
  return (
    <div className="grid grid-cols-[2.5rem_1fr_6rem_1fr_2.5rem] items-center gap-3 text-sm border-t border-neutral-800 pt-3 mt-1">
      <span className={`font-mono text-right ${ta > tb ? "font-bold text-white" : "text-neutral-500"}`}>{ta}</span>
      <span />
      <span className="text-center text-neutral-300 text-xs font-semibold">Total</span>
      <span />
      <span className={`font-mono ${tb > ta ? "font-bold text-white" : "text-neutral-500"}`}>{tb}</span>
    </div>
  );
}

function Matchup({ atacante, defensor }: { atacante: PokemonDetail; defensor: PokemonDetail }) {
  const mult = melhorStab(atacante.tipos, defensor.tipos);
  const descricao =
    mult === 0
      ? "não causa dano"
      : mult >= 2
        ? "é super efetivo"
        : mult < 1
          ? "não é muito efetivo"
          : "causa dano neutro";
  const cor =
    mult >= 2 ? "text-emerald-400" : mult === 0 ? "text-neutral-500" : mult < 1 ? "text-red-400" : "text-neutral-300";

  return (
    <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-5">
      <div className="text-xs text-neutral-500 mb-1">Atacando com o próprio tipo (STAB)</div>
      <p className="text-sm">
        <span className="capitalize font-semibold">{atacante.nome}</span> → {" "}
        <span className="capitalize font-semibold">{defensor.nome}</span>
      </p>
      <p className={`text-2xl font-bold mt-2 ${cor}`}>{formatarMultiplicador(mult)}</p>
      <p className="text-xs text-neutral-400">{descricao}</p>
    </div>
  );
}

export default function CompararPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-white px-4 py-10">
      <Suspense fallback={<p className="text-neutral-500 text-center">Carregando...</p>}>
        <Comparador />
      </Suspense>
    </main>
  );
}
