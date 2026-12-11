"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PokemonPicker from "@/components/pokemon-picker";
import TipoBadge from "@/components/ui/tipo-badge";
import { getPokemonDetail, getRandomPokemon, TYPE_COLORS, type PokemonDetail } from "@/lib/pokemon";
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
  onSortear,
  sorteando,
}: {
  rotulo: string;
  info: ReturnType<typeof usePokemon>;
  onTrocar: (nome: string) => void;
  onSortear: () => void;
  sorteando: boolean;
}) {
  const { pokemon, carregando, erro } = info;
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-tinta/10 bg-painel p-3 sm:p-5">
      <div className="h-40 flex items-center justify-center">
        {carregando && <div className="w-32 h-32 rounded-full bg-tela-funda animate-pulse" />}
        {pokemon && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={pokemon.artwork_url ?? pokemon.sprite_url}
            alt={pokemon.nome}
            className="h-40 w-40 object-contain drop-shadow-xl"
          />
        )}
        {!pokemon && !carregando && (
          <span className="text-5xl text-tinta/25">{erro ? "?" : "+"}</span>
        )}
      </div>
      {pokemon ? (
        <>
          <Link href={`/pokemon/${pokemon.nome}`} className="font-display text-xl font-semibold capitalize hover:underline sm:text-2xl">
            {pokemon.nome}
          </Link>
          <div className="flex gap-2">
            {pokemon.tipos.map((t) => (
              <TipoBadge key={t} tipo={t} tamanho="p" />
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm text-tinta-suave">
          {erro ? "Pokémon não encontrado." : carregando ? "Carregando..." : `Escolha o ${rotulo}`}
        </p>
      )}
      <div className="flex w-full flex-col gap-2 sm:flex-row">
        <div className="min-w-0 flex-1">
          <PokemonPicker placeholder="Trocar…" onSelect={(p) => onTrocar(p.nome)} />
        </div>
        <button
          onClick={onSortear}
          disabled={sorteando}
          aria-label={`Sortear o ${rotulo} Pokémon`}
          title="Sortear"
          className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-tinta/15 bg-painel px-3 py-2 font-display text-sm font-semibold hover:border-tinta disabled:opacity-50 sm:py-0 sm:text-lg"
        >
          <span aria-hidden className={sorteando ? "inline-block animate-spin" : "inline-block"}>
            🎲
          </span>
          <span className="sm:hidden">Sortear</span>
        </button>
      </div>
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

  const [sorteando, setSorteando] = useState<{ a: boolean; b: boolean }>({ a: false, b: false });
  const [erroSorteio, setErroSorteio] = useState(false);

  // Sorteia um Pokémon diferente de "evitar" (pra não comparar um com ele mesmo)
  async function sortearUm(evitar: string | null): Promise<string> {
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const p = await getRandomPokemon();
      if (p.nome !== evitar) return p.nome;
    }
    return (await getRandomPokemon()).nome;
  }

  async function sortear(lados: ("a" | "b")[]) {
    setErroSorteio(false);
    setSorteando({ a: lados.includes("a"), b: lados.includes("b") });
    try {
      let novoA = nomeA;
      let novoB = nomeB;
      if (lados.includes("a")) novoA = await sortearUm(novoB);
      if (lados.includes("b")) novoB = await sortearUm(novoA);
      atualizarUrl(novoA, novoB);
    } catch {
      setErroSorteio(true);
    } finally {
      setSorteando({ a: false, b: false });
    }
  }

  const pa = a.pokemon;
  const pb = b.pokemon;
  const ambos = pa && pb;

  return (
    <div className="max-w-4xl mx-auto">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight">
            Comparador
          </h1>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            onClick={() => sortear(["a", "b"])}
            disabled={sorteando.a || sorteando.b}
            className="whitespace-nowrap rounded-xl border-2 border-tinta/10 bg-painel px-4 py-2 font-display text-sm font-semibold hover:border-tinta disabled:opacity-50"
          >
            🎲 Sortear os dois
          </button>
          {(nomeA || nomeB) && (
            <button
              onClick={() => atualizarUrl(nomeB, nomeA)}
              className="whitespace-nowrap rounded-xl border-2 border-tinta/10 bg-painel px-4 py-2 font-display text-sm font-semibold hover:border-tinta"
            >
              ⇄ Inverter
            </button>
          )}
        </div>
      </header>

      {erroSorteio && (
        <p role="alert" className="mb-4 rounded-xl bg-casco/10 px-4 py-3 text-center text-sm text-alerta">
          O sorteio falhou. Tente de novo em instantes.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 mb-8">
        <Lado
          rotulo="primeiro"
          info={a}
          onTrocar={(n) => atualizarUrl(n, nomeB)}
          onSortear={() => sortear(["a"])}
          sorteando={sorteando.a}
        />
        <Lado
          rotulo="segundo"
          info={b}
          onTrocar={(n) => atualizarUrl(nomeA, n)}
          onSortear={() => sortear(["b"])}
          sorteando={sorteando.b}
        />
      </div>

      {ambos && (
        <>
          {/* Stats lado a lado */}
          <section className="mb-6 rounded-2xl border-2 border-tinta/10 bg-painel px-3 py-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold mb-5 text-center">Stats base</h2>
            <div className="flex flex-col gap-3">
              {Object.keys(STAT_LABELS).map((stat) => {
                const va = pa.stats[stat] ?? 0;
                const vb = pb.stats[stat] ?? 0;
                return (
                  <div key={stat} className="grid grid-cols-[2rem_1fr_4.75rem_1fr_2rem] sm:grid-cols-[2.5rem_1fr_6rem_1fr_2.5rem] items-center gap-2 text-sm sm:gap-3">
                    <span className={`font-display text-right ${va > vb ? "font-bold text-tinta" : "text-tinta-suave"}`}>
                      {va}
                    </span>
                    <div className="h-2.5 bg-tinta/5 rounded-full overflow-hidden flex justify-end">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(va / MAX_STAT) * 100}%`,
                          backgroundColor: corDe(pa),
                          opacity: va >= vb ? 1 : 0.4,
                        }}
                      />
                    </div>
                    <span className="text-center text-tinta-suave text-xs">{STAT_LABELS[stat]}</span>
                    <div className="h-2.5 bg-tinta/5 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(vb / MAX_STAT) * 100}%`,
                          backgroundColor: corDe(pb),
                          opacity: vb >= va ? 1 : 0.4,
                        }}
                      />
                    </div>
                    <span className={`font-display ${vb > va ? "font-bold text-tinta" : "text-tinta-suave"}`}>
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
              <div key={p.id} className="bg-painel border-2 border-tinta/10 rounded-2xl p-4 flex justify-around text-sm">
                <div className="text-center">
                  <div className="text-tinta-suave text-xs">Altura</div>
                  <div className="font-semibold">{(p.altura / 10).toFixed(1)} m</div>
                </div>
                <div className="text-center">
                  <div className="text-tinta-suave text-xs">Peso</div>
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
    <div className="grid grid-cols-[2rem_1fr_4.75rem_1fr_2rem] sm:grid-cols-[2.5rem_1fr_6rem_1fr_2.5rem] items-center gap-2 text-sm sm:gap-3 border-t border-tinta/10 pt-3 mt-1">
      <span className={`font-display text-right ${ta > tb ? "font-bold text-tinta" : "text-tinta-suave"}`}>{ta}</span>
      <span />
      <span className="text-center text-tinta text-xs font-semibold">Total</span>
      <span />
      <span className={`font-display ${tb > ta ? "font-bold text-tinta" : "text-tinta-suave"}`}>{tb}</span>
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
    mult >= 2 ? "text-emerald-700 dark:text-emerald-400" : mult === 0 ? "text-tinta-suave" : mult < 1 ? "text-alerta" : "text-tinta";

  return (
    <div className="bg-painel border-2 border-tinta/10 rounded-2xl p-5">
      <div className="text-xs text-tinta-suave mb-1">Atacando com o próprio tipo (STAB)</div>
      <p className="text-sm">
        <span className="capitalize font-semibold">{atacante.nome}</span> → {" "}
        <span className="capitalize font-semibold">{defensor.nome}</span>
      </p>
      <p className={`mt-2 font-display text-3xl font-bold ${cor}`}>{formatarMultiplicador(mult)}</p>
      <p className="text-xs text-tinta-suave">{descricao}</p>
    </div>
  );
}

export default function CompararPage() {
  return (
    <div>
      <Suspense fallback={<p className="text-tinta-suave text-center">Carregando...</p>}>
        <Comparador />
      </Suspense>
    </div>
  );
}
