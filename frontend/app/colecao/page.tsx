"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  { valor: "favoritos", label: "❤️ Favoritos" },
  { valor: "capturados", label: "✅ Capturados" },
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
      <main className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-neutral-400 text-center">Entre com sua conta pra ver sua coleção.</p>
        <a
          href={getGoogleLoginUrl()}
          className="bg-white text-neutral-900 font-medium px-6 py-3 rounded-lg hover:bg-neutral-200 transition-colors"
        >
          Entrar com Google
        </a>
        <Link href="/pokemon" className="text-sm text-neutral-500 hover:text-neutral-300">
          ← Voltar pra Pokédex
        </Link>
      </main>
    );
  }

  const resumo = atual?.status === "ok" ? atual.dados.resumo : null;
  const itens = atual?.status === "ok" ? atual.dados.itens : [];
  const progresso = resumo ? (resumo.total_capturados / resumo.total_pokemon) * 100 : 0;

  return (
    <main className="min-h-screen bg-neutral-950 text-white px-4 py-10">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8">
          <Link href="/pokemon" className="text-sm text-neutral-500 hover:text-neutral-300">
            ← Pokédex
          </Link>
          <h1 className="text-3xl font-bold mt-2">
            Minha coleção<span className="text-red-500">.</span>
          </h1>
        </header>

        {/* Progresso da Pokédex */}
        <section className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 mb-8">
          <div className="flex items-baseline justify-between mb-3">
            <span className="text-sm text-neutral-400">Progresso da Pokédex Nacional</span>
            <span className="text-sm font-mono">
              {resumo ? `${resumo.total_capturados} / ${resumo.total_pokemon}` : "—"}
            </span>
          </div>
          <div className="h-3 bg-neutral-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all"
              style={{ width: `${progresso}%` }}
            />
          </div>
          <div className="flex gap-6 mt-4 text-sm text-neutral-400">
            <span>✅ {resumo?.total_capturados ?? "—"} capturados</span>
            <span>❤️ {resumo?.total_favoritos ?? "—"} favoritos</span>
            {resumo && <span>{progresso.toFixed(1)}% completo</span>}
          </div>
        </section>

        {/* Abas */}
        <div className="flex gap-2 mb-6">
          {ABAS.map((aba) => (
            <button
              key={aba.valor}
              onClick={() => setFiltro(aba.valor)}
              className={`rounded-lg px-4 py-2 text-sm border transition-colors ${
                filtro === aba.valor
                  ? "bg-white text-neutral-900 border-white font-medium"
                  : "bg-neutral-900 border-neutral-800 hover:border-neutral-600"
              }`}
            >
              {aba.label}
            </button>
          ))}
        </div>

        {atual?.status === "erro" && (
          <p className="text-red-400 text-sm text-center py-8">
            Não conseguimos carregar sua coleção agora. Tenta de novo em instantes.
          </p>
        )}

        {!atual && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="bg-neutral-900 border border-neutral-800 rounded-xl h-40 animate-pulse"
              />
            ))}
          </div>
        )}

        {atual?.status === "ok" && itens.length === 0 && (
          <div className="text-center py-12">
            <p className="text-neutral-500 mb-4">
              {filtro === "favoritos"
                ? "Você ainda não favoritou nenhum Pokémon."
                : filtro === "capturados"
                  ? "Nenhum Pokémon capturado ainda."
                  : "Sua coleção está vazia."}
            </p>
            <Link href="/pokemon" className="text-sm text-red-400 hover:text-red-300">
              Explorar a Pokédex →
            </Link>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {itens.map((p) => (
            <Link
              key={p.pokemon_id}
              href={`/pokemon/${p.pokemon_nome}`}
              className="group relative bg-neutral-900 border border-neutral-800 rounded-xl p-4 flex flex-col items-center gap-2 hover:border-neutral-600 transition-colors"
            >
              <div className="absolute top-2 right-2 flex gap-1 text-xs">
                {p.favorito && <span title="Favorito">❤️</span>}
                {p.capturado && <span title="Capturado">✅</span>}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.sprite_url}
                alt={p.pokemon_nome}
                className="w-20 h-20 object-contain group-hover:scale-110 transition-transform"
                loading="lazy"
              />
              <span className="text-xs text-neutral-500">
                #{String(p.pokemon_id).padStart(3, "0")}
              </span>
              <span className="text-sm font-medium capitalize">{p.pokemon_nome}</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
