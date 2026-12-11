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
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <p className="text-tinta-suave text-center">Entre com sua conta pra montar e salvar seus times.</p>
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

  return (
    <div>
      <div className="max-w-5xl mx-auto">
        <header className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h1 className="mt-1 font-display text-4xl font-bold tracking-tight">
              Meus times
            </h1>
          </div>
          <button
            onClick={novoTime}
            disabled={criando}
            className="bg-casco shadow-[0_4px_0_0_var(--color-casco-escuro)] active:translate-y-1 active:shadow-none disabled:opacity-60 text-white font-display font-semibold px-5 py-2.5 rounded-xl transition-colors text-sm"
          >
            {criando ? "Criando..." : "+ Novo time"}
          </button>
        </header>

        {erroCriar && <p className="text-alerta text-sm mb-4">{erroCriar}</p>}

        {estado?.status === "erro" && (
          <p className="text-alerta text-sm text-center py-8">
            Não conseguimos carregar seus times agora. Tenta de novo em instantes.
          </p>
        )}

        {!estado && (
          <div className="grid sm:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-36 bg-painel border-2 border-tinta/10 rounded-2xl animate-pulse" />
            ))}
          </div>
        )}

        {estado?.status === "ok" && estado.times.length === 0 && (
          <div className="text-center py-16">
            <p className="text-tinta-suave mb-2">Você ainda não montou nenhum time.</p>
            <p className="text-tinta-suave/70 text-sm">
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
                className="bg-painel border-2 border-tinta/10 hover:border-tinta rounded-2xl p-5 transition-colors"
              >
                <div className="flex items-baseline justify-between mb-4">
                  <h2 className="font-display text-lg font-semibold">{time.nome}</h2>
                  <span className="text-xs text-tinta-suave">
                    {time.membros.length}/{TAMANHO_MAXIMO_TIME}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {Array.from({ length: TAMANHO_MAXIMO_TIME }).map((_, i) => {
                    const m = time.membros[i];
                    return (
                      <div
                        key={i}
                        className="aspect-square rounded-xl bg-tela flex items-center justify-center"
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
    </div>
  );
}
