"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PokemonCard from "@/components/pokemon-card";
import BarraSegmentada from "@/components/ui/barra-segmentada";
import { getGoogleLoginUrl } from "@/lib/auth";
import { useLogado } from "@/lib/use-logado";
import {
  getColecao,
  NaoAutenticadoError,
  type ColecaoResponse,
  type FiltroColecao,
} from "@/lib/colecao";

const ABAS: { valor: FiltroColecao; label: string }[] = [
  { valor: "todos", label: "Tudo" },
  { valor: "favoritos", label: "Favoritos" },
  { valor: "capturados", label: "Capturados" },
];

type Estado =
  | { filtro: FiltroColecao; status: "ok"; dados: ColecaoResponse }
  | { filtro: FiltroColecao; status: "erro" | "sessao-expirada" };

export default function ColecaoPage() {
  const logado = useLogado();
  const [filtro, setFiltro] = useState<FiltroColecao>("todos");
  const [estado, setEstado] = useState<Estado | null>(null);

  useEffect(() => {
    if (!logado) return;
    let cancelado = false;
    getColecao(filtro)
      .then((dados) => {
        if (!cancelado) setEstado({ filtro, status: "ok", dados });
      })
      .catch((e) => {
        if (cancelado) return;
        setEstado({ filtro, status: e instanceof NaoAutenticadoError ? "sessao-expirada" : "erro" });
      });
    return () => {
      cancelado = true;
    };
  }, [logado, filtro]);

  const atual = estado?.filtro === filtro ? estado : null;

  if (!logado || atual?.status === "sessao-expirada") {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <p className="text-tinta-suave text-center">Entre com sua conta pra ver sua coleção.</p>
        <a
          href={getGoogleLoginUrl()}
          className="bg-casco text-white font-display font-semibold px-6 py-3 rounded-xl shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-colors"
        >
          Entrar com Google
        </a>
        <Link href="/pokemon" className="text-sm text-tinta-suave hover:text-tinta">
          Abrir a Pokédex
        </Link>
      </div>
    );
  }

  const resumo = atual?.status === "ok" ? atual.dados.resumo : null;
  const itens = atual?.status === "ok" ? atual.dados.itens : [];
  const progresso = resumo ? (resumo.total_capturados / resumo.total_pokemon) * 100 : 0;

  return (
    <div>
      <div className="max-w-5xl mx-auto">
        <header className="mb-8">
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight">
            Minha coleção
          </h1>
        </header>

        {/* Progresso da Pokédex: o "medidor" do aparelho */}
        <section className="mb-8 rounded-3xl bg-moldura p-5 text-white sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-white/60">Pokédex Nacional</p>
              <p className="font-display text-4xl font-bold tabular-nums">
                {resumo ? resumo.total_capturados : "—"}
                <span className="text-xl text-white/50"> de {resumo?.total_pokemon ?? 1025}</span>
              </p>
            </div>
            <dl className="flex gap-6 text-sm">
              <div>
                <dt className="text-white/60">Favoritos</dt>
                <dd className="font-display text-xl font-semibold">{resumo?.total_favoritos ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-white/60">Completo</dt>
                <dd className="font-display text-xl font-semibold">
                  {resumo ? `${progresso.toFixed(1)}%` : "—"}
                </dd>
              </div>
            </dl>
          </div>
          <div className="mt-5">
            <BarraSegmentada
              valor={resumo?.total_capturados ?? 0}
              maximo={resumo?.total_pokemon ?? 1025}
              segmentos={40}
              cor="var(--color-led-verde)"
              rotulo="Progresso da Pokédex Nacional"
              trilho="bg-white/10"
            />
          </div>
        </section>

        {/* Abas */}
        <div className="mb-6 flex flex-wrap gap-2">
          {ABAS.map((aba) => (
            <button
              key={aba.valor}
              onClick={() => setFiltro(aba.valor)}
              className={`rounded-xl px-4 py-2 text-sm border transition-colors ${
                filtro === aba.valor
                  ? "bg-contraste text-contraste-texto border-tinta font-display font-semibold"
                  : "bg-painel border-tinta/10 hover:border-tinta"
              }`}
            >
              {aba.label}
            </button>
          ))}
        </div>

        {atual?.status === "erro" && (
          <p className="text-alerta text-sm text-center py-8">
            Não conseguimos carregar sua coleção agora. Tenta de novo em instantes.
          </p>
        )}

        {!atual && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[4/5] animate-pulse rounded-2xl bg-tela-funda"
              />
            ))}
          </div>
        )}

        {atual?.status === "ok" && itens.length === 0 && (
          <div className="text-center py-12">
            <p className="text-tinta-suave mb-4">
              {filtro === "favoritos"
                ? "Você ainda não favoritou nenhum Pokémon."
                : filtro === "capturados"
                  ? "Nenhum Pokémon capturado ainda."
                  : "Sua coleção está vazia."}
            </p>
            <Link href="/pokemon" className="text-sm text-alerta hover:underline">
              Explorar a Pokédex
            </Link>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {itens.map((p) => (
            <PokemonCard
              key={p.pokemon_id}
              id={p.pokemon_id}
              nome={p.pokemon_nome}
              spriteUrl={p.sprite_url}
              tipos={p.tipos}
              marcadores={
                <span className="flex gap-1 font-display text-xs font-semibold">
                  {p.favorito && (
                    <span className="rounded-full bg-casco px-2 py-0.5 text-white" title="Favorito">♥</span>
                  )}
                  {p.capturado && (
                    <span className="rounded-full bg-contraste px-2 py-0.5 text-contraste-texto" title="Capturado">●</span>
                  )}
                </span>
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}
