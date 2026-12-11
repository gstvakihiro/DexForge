"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import PokemonPicker from "@/components/pokemon-picker";
import TeamAnalysis from "@/components/team-analysis";
import { getGoogleLoginUrl } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";
import { checarConquistas } from "@/lib/dashboard";
import { TYPE_COLORS } from "@/lib/pokemon";
import {
  apagarTime,
  atualizarTime,
  obterTime,
  TAMANHO_MAXIMO_TIME,
  TimeNaoEncontradoError,
  type Team,
} from "@/lib/teams";
import { useLogado } from "@/lib/use-logado";

type Estado =
  | { id: string; status: "ok"; time: Team }
  | { id: string; status: "nao-encontrado" | "erro" | "sessao-expirada" };

export default function EditarTimePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const logado = useLogado();

  const [estado, setEstado] = useState<Estado | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [nomeEditado, setNomeEditado] = useState<string | null>(null);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);

  useEffect(() => {
    if (!logado) return;
    let cancelado = false;
    obterTime(id)
      .then((time) => {
        if (!cancelado) setEstado({ id, status: "ok", time });
      })
      .catch((e) => {
        if (cancelado) return;
        const status =
          e instanceof NaoAutenticadoError
            ? "sessao-expirada"
            : e instanceof TimeNaoEncontradoError
              ? "nao-encontrado"
              : "erro";
        setEstado({ id, status });
      });
    return () => {
      cancelado = true;
    };
  }, [logado, id]);

  const atual = estado?.id === id ? estado : null;

  if (!logado || atual?.status === "sessao-expirada") {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-neutral-400">Entre com sua conta pra editar seus times.</p>
        <a href={getGoogleLoginUrl()} className="bg-white text-neutral-900 font-medium px-6 py-3 rounded-lg">
          Entrar com Google
        </a>
      </main>
    );
  }

  if (!atual) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white px-4 py-10">
        <div className="max-w-5xl mx-auto animate-pulse">
          <div className="h-4 w-24 bg-neutral-800 rounded mb-6" />
          <div className="h-10 w-64 bg-neutral-800 rounded mb-8" />
          <div className="h-40 bg-neutral-900 border border-neutral-800 rounded-2xl" />
        </div>
      </main>
    );
  }

  if (atual.status !== "ok") {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-neutral-400">
          {atual.status === "nao-encontrado"
            ? "Esse time não existe (ou não é seu)."
            : "Não conseguimos carregar o time agora. Tenta de novo em instantes."}
        </p>
        <Link href="/times" className="text-sm text-red-400 hover:text-red-300">
          ← Meus times
        </Link>
      </main>
    );
  }

  const { time } = atual;
  const ids = time.membros.map((m) => m.pokemon_id);
  const cheio = ids.length >= TAMANHO_MAXIMO_TIME;

  // Toda alteração é salva na hora (autosave) e a tela usa a resposta do servidor
  async function salvar(dados: { nome?: string; pokemon_ids?: number[] }) {
    setSalvando(true);
    setErroAcao(null);
    try {
      const novo = await atualizarTime(id, dados);
      setEstado({ id, status: "ok", time: novo });
      checarConquistas();
    } catch (e) {
      if (e instanceof NaoAutenticadoError) setEstado({ id, status: "sessao-expirada" });
      else setErroAcao(e instanceof Error ? e.message : "Não deu pra salvar.");
    } finally {
      setSalvando(false);
    }
  }

  function mover(posicao: number, direcao: -1 | 1) {
    const novos = [...ids];
    const alvo = posicao + direcao;
    [novos[posicao], novos[alvo]] = [novos[alvo], novos[posicao]];
    salvar({ pokemon_ids: novos });
  }

  function confirmarNome() {
    if (nomeEditado === null) return;
    const limpo = nomeEditado.trim();
    setNomeEditado(null);
    if (limpo && limpo !== time.nome) salvar({ nome: limpo });
  }

  async function excluir() {
    setSalvando(true);
    try {
      await apagarTime(id);
      router.push("/times");
    } catch {
      setErroAcao("Não deu pra apagar o time.");
      setSalvando(false);
    }
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-white px-4 py-10">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8">
          <Link href="/times" className="text-sm text-neutral-500 hover:text-neutral-300">
            ← Meus times
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-4 mt-2">
            <input
              value={nomeEditado ?? time.nome}
              onChange={(e) => setNomeEditado(e.target.value)}
              onBlur={confirmarNome}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") setNomeEditado(null);
              }}
              maxLength={60}
              aria-label="Nome do time"
              className="text-3xl font-bold bg-transparent border-b border-transparent hover:border-neutral-700 focus:border-neutral-500 focus:outline-none min-w-0 flex-1"
            />
            <div className="flex items-center gap-3 text-sm">
              <span className="text-neutral-500">{salvando ? "Salvando..." : "✓ Salvo"}</span>
              {confirmandoExclusao ? (
                <>
                  <button onClick={excluir} className="text-red-400 hover:text-red-300 font-medium">
                    Confirmar exclusão
                  </button>
                  <button onClick={() => setConfirmandoExclusao(false)} className="text-neutral-500 hover:text-neutral-300">
                    Cancelar
                  </button>
                </>
              ) : (
                <button onClick={() => setConfirmandoExclusao(true)} className="text-neutral-500 hover:text-red-400">
                  Apagar time
                </button>
              )}
            </div>
          </div>
        </header>

        {erroAcao && <p className="text-red-400 text-sm mb-4">{erroAcao}</p>}

        {/* Slots do time */}
        <section className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-5 mb-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
            {Array.from({ length: TAMANHO_MAXIMO_TIME }).map((_, i) => {
              const m = time.membros[i];
              if (!m) {
                return (
                  <div
                    key={i}
                    className="aspect-[3/4] rounded-xl border border-dashed border-neutral-800 flex items-center justify-center text-neutral-700 text-2xl"
                  >
                    +
                  </div>
                );
              }
              return (
                <div
                  key={m.pokemon_id}
                  className="group relative aspect-[3/4] rounded-xl border border-neutral-800 bg-neutral-900 flex flex-col items-center justify-center gap-1 p-2"
                  style={{ boxShadow: `inset 0 -40px 40px -30px ${TYPE_COLORS[m.tipos[0]] ?? "#888"}55` }}
                >
                  <button
                    onClick={() => salvar({ pokemon_ids: ids.filter((x) => x !== m.pokemon_id) })}
                    disabled={salvando}
                    aria-label={`Remover ${m.pokemon_nome}`}
                    className="absolute top-1.5 right-2 text-neutral-500 hover:text-red-400 text-sm"
                  >
                    ✕
                  </button>
                  <Link href={`/pokemon/${m.pokemon_nome}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.sprite_url} alt={m.pokemon_nome} className="w-16 h-16 object-contain" />
                  </Link>
                  <span className="text-xs font-medium capitalize text-center leading-tight">{m.pokemon_nome}</span>
                  <div className="flex gap-1">
                    {m.tipos.map((t) => (
                      <span
                        key={t}
                        className="w-2.5 h-2.5 rounded-full"
                        title={t}
                        style={{ backgroundColor: TYPE_COLORS[t] ?? "#888" }}
                      />
                    ))}
                  </div>
                  <div className="flex gap-2 text-xs text-neutral-600">
                    <button
                      onClick={() => mover(i, -1)}
                      disabled={i === 0 || salvando}
                      aria-label="Mover pra esquerda"
                      className="hover:text-white disabled:opacity-20"
                    >
                      ←
                    </button>
                    <button
                      onClick={() => mover(i, 1)}
                      disabled={i === ids.length - 1 || salvando}
                      aria-label="Mover pra direita"
                      className="hover:text-white disabled:opacity-20"
                    >
                      →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <PokemonPicker
            placeholder={cheio ? "Time completo (6/6)" : "Adicionar Pokémon ao time..."}
            disabled={cheio || salvando}
            desabilitados={ids}
            onSelect={(p) => salvar({ pokemon_ids: [...ids, p.id] })}
          />
        </section>

        <h2 className="text-lg font-semibold mb-4">Análise do time</h2>
        <TeamAnalysis membros={time.membros} />
      </div>
    </main>
  );
}
