"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getGoogleLoginUrl } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";
import { checarConquistas } from "@/lib/dashboard";
import { criarTime, listarTimes, TAMANHO_MAXIMO_TIME, type Team } from "@/lib/teams";
import { useLogado } from "@/lib/use-logado";

type Estado = { status: "ok"; times: Team[] } | { status: "erro" | "sessao-expirada" };

export default function TimesPage() {
  const router = useRouter();
  const logado = useLogado();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [criando, setCriando] = useState(false);
  const [erroCriar, setErroCriar] = useState<string | null>(null);

  useEffect(() => {
    if (!logado) return;
    let cancelado = false;
    listarTimes()
      .then((times) => {
        if (!cancelado) setEstado({ status: "ok", times });
      })
      .catch((e) => {
        if (!cancelado) setEstado({ status: e instanceof NaoAutenticadoError ? "sessao-expirada" : "erro" });
      });
    return () => {
      cancelado = true;
    };
  }, [logado]);

  async function novoTime() {
    setCriando(true);
    setErroCriar(null);
    try {
      const total = estado?.status === "ok" ? estado.times.length : 0;
      const time = await criarTime(`Time ${total + 1}`);
      checarConquistas();
      router.push(`/times/${time.id}`);
    } catch (e) {
      setErroCriar(e instanceof Error ? e.message : "Não deu pra criar o time.");
      setCriando(false);
    }
  }

  if (!logado || estado?.status === "sessao-expirada") {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-neutral-400 text-center">Entre com sua conta pra montar e salvar seus times.</p>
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

  return (
    <main className="min-h-screen bg-neutral-950 text-white px-4 py-10">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8 flex items-end justify-between gap-4">
          <div>
            <Link href="/pokemon" className="text-sm text-neutral-500 hover:text-neutral-300">
              ← Pokédex
            </Link>
            <h1 className="text-3xl font-bold mt-2">
              Meus times<span className="text-red-500">.</span>
            </h1>
          </div>
          <button
            onClick={novoTime}
            disabled={criando}
            className="bg-red-500 hover:bg-red-600 disabled:opacity-60 text-white font-medium px-5 py-2.5 rounded-lg transition-colors text-sm"
          >
            {criando ? "Criando..." : "+ Novo time"}
          </button>
        </header>

        {erroCriar && <p className="text-red-400 text-sm mb-4">{erroCriar}</p>}

        {estado?.status === "erro" && (
          <p className="text-red-400 text-sm text-center py-8">
            Não conseguimos carregar seus times agora. Tenta de novo em instantes.
          </p>
        )}

        {!estado && (
          <div className="grid sm:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-36 bg-neutral-900 border border-neutral-800 rounded-2xl animate-pulse" />
            ))}
          </div>
        )}

        {estado?.status === "ok" && estado.times.length === 0 && (
          <div className="text-center py-16">
            <p className="text-neutral-400 mb-2">Você ainda não montou nenhum time.</p>
            <p className="text-neutral-600 text-sm">
              Crie um time com até {TAMANHO_MAXIMO_TIME} Pokémon e veja as fraquezas e a cobertura dele.
            </p>
          </div>
        )}

        {estado?.status === "ok" && estado.times.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-4">
            {estado.times.map((time) => (
              <Link
                key={time.id}
                href={`/times/${time.id}`}
                className="bg-neutral-900 border border-neutral-800 hover:border-neutral-600 rounded-2xl p-5 transition-colors"
              >
                <div className="flex items-baseline justify-between mb-4">
                  <h2 className="font-semibold">{time.nome}</h2>
                  <span className="text-xs text-neutral-500">
                    {time.membros.length}/{TAMANHO_MAXIMO_TIME}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {Array.from({ length: TAMANHO_MAXIMO_TIME }).map((_, i) => {
                    const m = time.membros[i];
                    return (
                      <div
                        key={i}
                        className="aspect-square rounded-lg bg-neutral-800/60 flex items-center justify-center"
                      >
                        {m && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.sprite_url} alt={m.pokemon_nome} className="w-full h-full object-contain p-1" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
