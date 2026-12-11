"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import ColecaoButtons from "@/components/colecao-buttons";
import OndeEncontrar from "@/components/onde-encontrar";
import BarraSegmentada from "@/components/ui/barra-segmentada";
import TipoBadge from "@/components/ui/tipo-badge";
import {
  corDoTipo,
  getPokemonDetail,
  numeroDex,
  POKEMON_TYPES,
  type Forma,
  type NoEvolucao,
  type PokemonDetail,
} from "@/lib/pokemon";
import { efetividade, formatarMultiplicador } from "@/lib/type-chart";

// Nomes amigáveis pros stats que a PokéAPI devolve em inglês
const STAT_LABELS: Record<string, string> = {
  hp: "HP",
  attack: "Ataque",
  defense: "Defesa",
  "special-attack": "Atq. especial",
  "special-defense": "Def. especial",
  speed: "Velocidade",
};

// Maior base stat possível na série (Blissey tem 255 de HP) — usado pra escalar as barras
const MAX_STAT = 255;

const SPRITE_URL = (id: number) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
const SHINY_URL = (id: number) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`;

type Estado =
  | { chave: string; status: "ok"; pokemon: PokemonDetail }
  | { chave: string; status: "nao-encontrado" }
  | { chave: string; status: "erro" };

export default function PokemonDetailPage() {
  const params = useParams<{ nome: string }>();
  const nome = decodeURIComponent(params.nome).toLowerCase();

  // O resultado guarda a "chave" que o gerou, e o loading é derivado —
  // sem setState síncrono dentro de useEffect.
  const [estado, setEstado] = useState<Estado | null>(null);
  const [tocando, setTocando] = useState(false);
  // Versão shiny: guarda pra qual Pokémon foi ligada, pra desligar sozinha ao trocar de página
  const [shinyDe, setShinyDe] = useState<number | null>(null);
  const [semShiny, setSemShiny] = useState<number | null>(null);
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
      <div className="grid animate-pulse gap-8 lg:grid-cols-2" aria-label="Carregando">
        <div className="aspect-square rounded-3xl bg-tela-funda" />
        <div className="flex flex-col gap-4 pt-4">
          <div className="h-5 w-20 rounded bg-tela-funda" />
          <div className="h-12 w-64 rounded bg-tela-funda" />
          <div className="h-40 rounded-2xl bg-tela-funda" />
        </div>
      </div>
    );
  }

  if (atual.status !== "ok") {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center">
        <p className="font-display text-2xl font-semibold text-tinta">
          {atual.status === "nao-encontrado" ? "Pokémon não encontrado" : "A ficha não carregou"}
        </p>
        <p className="max-w-sm text-tinta-suave">
          {atual.status === "nao-encontrado"
            ? `Não existe nenhum Pokémon chamado "${nome}". Confira a grafia ou busque na Pokédex.`
            : "Confira sua conexão e recarregue a página."}
        </p>
        <Link href="/pokemon" className="mt-2 font-display font-semibold text-alerta hover:underline">
          Abrir a Pokédex
        </Link>
      </div>
    );
  }

  const { pokemon } = atual;
  const cor = corDoTipo(pokemon.tipos[0]);
  // Formas alternativas (Mega, Alola...) têm id 10001+: a numeração e a navegação usam a espécie
  const numero = pokemon.especie_id ?? pokemon.id;
  const nomeExibido = pokemon.nome_especie ?? pokemon.nome;
  const forma = pokemon.rotulo_forma && pokemon.rotulo_forma !== "Normal" ? pokemon.rotulo_forma : null;
  const shinyDisponivel = semShiny !== pokemon.id;
  const mostrandoShiny = shinyDe === pokemon.id && shinyDisponivel;
  const totalStats = Object.values(pokemon.stats).reduce((a, b) => a + b, 0);
  const linkNav =
    "rounded-full px-3 py-1.5 text-tinta-suave hover:bg-tela-funda hover:text-tinta";

  return (
    <article className="flex flex-col gap-8">
      <nav aria-label="Navegar entre Pokémon" className="flex items-center justify-between font-display text-sm font-semibold">
        {numero > 1 ? (
          <Link href={`/pokemon/${numero - 1}`} className={linkNav}>
            ‹ {numeroDex(numero - 1)}
          </Link>
        ) : (
          <span />
        )}
        <Link href="/pokemon" className={linkNav}>
          Voltar à Pokédex
        </Link>
        <Link href={`/pokemon/${numero + 1}`} className={linkNav}>
          {numeroDex(numero + 1)} ›
        </Link>
      </nav>

      <section className="grid items-start gap-8 lg:grid-cols-[1fr_1.05fr]">
        {/* Visor com o artwork */}
        <div className="rounded-3xl bg-moldura p-3">
          <div
            className="varredura relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl"
            style={{ background: `radial-gradient(circle at 50% 42%, ${cor}cc, #1b2a30 74%)` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={mostrandoShiny ? "shiny" : "normal"}
              src={mostrandoShiny ? SHINY_URL(pokemon.id) : (pokemon.artwork_url ?? pokemon.sprite_url)}
              alt={mostrandoShiny ? `${pokemon.nome} (versão shiny)` : pokemon.nome}
              onError={() => {
                // Alguns Pokémon não têm artwork shiny: volta pro normal e esconde o botão
                if (mostrandoShiny) setSemShiny(pokemon.id);
              }}
              className="ligar-tela h-[84%] w-[84%] object-contain drop-shadow-[0_16px_22px_rgb(0_0_0/0.5)]"
            />
            {shinyDisponivel && (
              <button
                onClick={() => setShinyDe(mostrandoShiny ? null : pokemon.id)}
                aria-pressed={mostrandoShiny}
                className={`absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-sm font-semibold transition-colors ${
                  mostrandoShiny
                    ? "bg-led-amarelo text-tinta"
                    : "bg-black/45 text-white hover:bg-black/65"
                }`}
              >
                <span aria-hidden>✦</span>
                {mostrandoShiny ? "Shiny" : "Ver shiny"}
              </button>
            )}
          </div>
        </div>

        {/* Ficha */}
        <div className="flex flex-col gap-6">
          <div>
            <p className="flex items-center gap-2 font-display text-lg font-semibold text-tinta-suave">
              {numeroDex(numero)}
              {forma && (
                <span className="rounded-full bg-contraste px-2.5 py-0.5 text-sm text-contraste-texto">Forma {forma}</span>
              )}
            </p>
            <h1 className="font-display text-5xl font-bold capitalize leading-none tracking-tight text-tinta sm:text-6xl">
              {nomeExibido}
            </h1>
            <div className="mt-4 flex gap-2">
              {pokemon.tipos.map((t) => (
                <TipoBadge key={t} tipo={t} />
              ))}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-painel p-4 ring-1 ring-tinta/10">
              <dt className="text-sm text-tinta-suave">Altura</dt>
              {/* A PokéAPI usa decímetros e hectogramas: dividimos por 10 */}
              <dd className="font-display text-2xl font-semibold">{(pokemon.altura / 10).toFixed(1)} m</dd>
            </div>
            <div className="rounded-2xl bg-painel p-4 ring-1 ring-tinta/10">
              <dt className="text-sm text-tinta-suave">Peso</dt>
              <dd className="font-display text-2xl font-semibold">{(pokemon.peso / 10).toFixed(1)} kg</dd>
            </div>
          </dl>

          <ColecaoButtons pokemonId={pokemon.id} />

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/comparar?a=${pokemon.nome}`}
              className="rounded-xl border-2 border-tinta/15 bg-painel px-4 py-2.5 font-display text-sm font-semibold hover:border-tinta"
            >
              Comparar com outro
            </Link>
            {pokemon.cry_url && (
              <button
                onClick={() => tocarCry(pokemon.cry_url!)}
                disabled={tocando}
                className="rounded-xl border-2 border-tinta/15 bg-painel px-4 py-2.5 font-display text-sm font-semibold hover:border-tinta disabled:opacity-60"
              >
                {tocando ? "Tocando o grito…" : "Ouvir o grito"}
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="rounded-3xl bg-painel p-6 ring-1 ring-tinta/10">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="font-display text-xl font-semibold">Stats base</h2>
            <span className="text-sm text-tinta-suave">
              Total <strong className="font-display text-base text-tinta">{totalStats}</strong>
            </span>
          </div>
          <dl className="flex flex-col gap-3.5">
            {Object.entries(pokemon.stats).map(([stat, valor]) => (
              <div key={stat} className="grid grid-cols-[6.5rem_2.25rem_1fr] items-center gap-3 sm:grid-cols-[7.5rem_2.5rem_1fr]">
                <dt className="text-sm text-tinta-suave">{STAT_LABELS[stat] ?? stat}</dt>
                <dd className="text-right font-display font-semibold tabular-nums">{valor}</dd>
                <dd>
                  <BarraSegmentada
                    valor={valor}
                    maximo={MAX_STAT}
                    cor={cor}
                    rotulo={`${STAT_LABELS[stat] ?? stat}: ${valor}`}
                  />
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <Fraquezas tipos={pokemon.tipos} />
      </div>

      <OndeEncontrar pokemon={pokemon.nome} />

      {pokemon.formas && pokemon.formas.length > 1 && (
        <Formas formas={pokemon.formas} atual={pokemon.nome} />
      )}

      {pokemon.arvore_evolucao && pokemon.arvore_evolucao.evolui_para.length > 0 && (
        <Evolucao arvore={pokemon.arvore_evolucao} atual={nomeExibido} />
      )}
    </article>
  );
}

/** Como o Pokémon recebe cada tipo de ataque, agrupado por multiplicador. */
function Fraquezas({ tipos }: { tipos: string[] }) {
  const grupos = [
    { titulo: "Muito fraco (4x)", filtro: (m: number) => m >= 4 },
    { titulo: "Fraco (2x)", filtro: (m: number) => m === 2 },
    { titulo: "Resiste (½x)", filtro: (m: number) => m === 0.5 },
    { titulo: "Resiste muito (¼x)", filtro: (m: number) => m > 0 && m <= 0.25 },
    { titulo: "Imune (0x)", filtro: (m: number) => m === 0 },
  ];
  const mults = POKEMON_TYPES.map((atk) => ({ atk, m: efetividade(atk, tipos) }));

  return (
    <section className="rounded-3xl bg-painel p-6 ring-1 ring-tinta/10">
      <h2 className="mb-1 font-display text-xl font-semibold">Fraquezas e resistências</h2>
      <p className="mb-5 text-sm text-tinta-suave">Dano recebido de cada tipo de ataque</p>
      <dl className="flex flex-col gap-4">
        {grupos.map((g) => {
          const lista = mults.filter((x) => g.filtro(x.m));
          if (lista.length === 0) return null;
          return (
            <div key={g.titulo}>
              <dt className="mb-2 text-sm font-medium text-tinta">{g.titulo}</dt>
              <dd className="flex flex-wrap gap-1.5">
                {lista.map((x) => (
                  <span key={x.atk} title={`${formatarMultiplicador(x.m)} de dano`}>
                    <TipoBadge tipo={x.atk} tamanho="p" />
                  </span>
                ))}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/** Estágios da árvore, nível por nível: [[Eevee], [Vaporeon, Jolteon, ...]] */
function estagios(arvore: NoEvolucao): NoEvolucao[][] {
  const niveis: NoEvolucao[][] = [];
  let atuais = [arvore];
  while (atuais.length > 0) {
    niveis.push(atuais);
    atuais = atuais.flatMap((n) => n.evolui_para);
  }
  return niveis;
}

/**
 * Evolução completa, com ramificações (ex: Eevee) e a condição de cada etapa
 * ("Nível 16", "Pedra do Fogo"...). Cada coluna é um estágio.
 */
function Evolucao({ arvore, atual }: { arvore: NoEvolucao; atual: string }) {
  const niveis = estagios(arvore);
  const ramificada = niveis.some((n) => n.length > 1);

  return (
    <section className="rounded-3xl bg-painel p-4 ring-1 ring-tinta/10 sm:p-6">
      <h2 className="mb-1 font-display text-xl font-semibold">Evolução</h2>
      <p className="mb-5 text-sm text-tinta-suave">
        {ramificada ? "Evolui de formas diferentes dependendo da condição" : "Como cada estágio evolui"}
      </p>
      <ol className="-mx-2 -my-1 flex items-center gap-1 overflow-x-auto px-2 py-1 sm:gap-4">
        {niveis.map((nivel, i) => (
          <li key={i} className="flex shrink-0 items-center gap-1 sm:gap-4">
            {i > 0 && (
              <span aria-hidden className="font-display text-xl text-tinta/30">
                ›
              </span>
            )}
            <ul
              className={
                nivel.length > 3
                  ? "grid grid-cols-2 gap-1 sm:grid-cols-4 sm:gap-2"
                  : "flex flex-col gap-1 sm:gap-2"
              }
            >
              {nivel.map((no) => (
                <li key={no.nome}>
                  <CartaoEvolucao no={no} atual={no.nome === atual} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

function CartaoEvolucao({ no, atual }: { no: NoEvolucao; atual: boolean }) {
  return (
    <Link
      href={`/pokemon/${no.nome}`}
      aria-current={atual ? "page" : undefined}
      className={`flex w-20 flex-col items-center gap-1 rounded-2xl p-1.5 transition-colors sm:w-32 sm:p-3 ${
        atual ? "bg-tela ring-2 ring-tinta" : "hover:bg-tela"
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SPRITE_URL(no.id)} alt="" className="size-14 object-contain sm:size-20" loading="lazy" />
      <span className="font-display text-xs text-tinta-suave">{numeroDex(no.id)}</span>
      <span className="w-full break-words text-center font-display text-[11px] font-semibold capitalize leading-tight sm:text-sm">
        {no.nome}
      </span>
      {no.condicao && (
        <span className="mt-0.5 rounded-full bg-tela-funda px-2 py-0.5 text-center text-[10px] leading-tight text-tinta-suave sm:text-xs">
          {no.condicao}
        </span>
      )}
    </Link>
  );
}

/** Formas alternativas do Pokémon: Mega, Gigantamax, regionais (Alola, Galar...). */
function Formas({ formas, atual }: { formas: Forma[]; atual: string }) {
  return (
    <section className="rounded-3xl bg-painel p-4 ring-1 ring-tinta/10 sm:p-6">
      <h2 className="mb-1 font-display text-xl font-semibold">Formas</h2>
      <p className="mb-5 text-sm text-tinta-suave">Versões com aparência, tipos ou stats diferentes</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {formas.map((f) => {
          const eAtual = f.nome === atual;
          return (
            <li key={f.nome}>
              <Link
                href={`/pokemon/${f.nome}`}
                aria-current={eAtual ? "page" : undefined}
                className={`flex flex-col items-center gap-1 rounded-2xl p-2 transition-colors sm:p-3 ${
                  eAtual ? "bg-tela ring-2 ring-tinta" : "hover:bg-tela"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={SPRITE_URL(f.id)} alt="" className="size-16 object-contain sm:size-20" loading="lazy" />
                <span className="text-center font-display text-xs font-semibold sm:text-sm">{f.rotulo}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
