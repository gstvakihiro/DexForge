"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ItemOrdenavel, ListaOrdenavel, mover as moverNaLista } from "@/components/ordenavel";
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
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <p className="text-tinta-suave">Entre com sua conta pra editar seus times.</p>
        <a href={getGoogleLoginUrl()} className="bg-casco text-white font-display font-semibold px-6 py-3 rounded-xl shadow-[0_4px_0_0_var(--color-casco-escuro)]">
          Entrar com Google
        </a>
      </div>
    );
  }

  if (!atual) {
    return (
      <div>
        <div className="max-w-5xl mx-auto animate-pulse">
          <div className="h-4 w-24 bg-tela-funda rounded mb-6" />
          <div className="h-10 w-64 bg-tela-funda rounded mb-8" />
          <div className="h-40 bg-painel border-2 border-tinta/10 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (atual.status !== "ok") {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <p className="text-tinta-suave">
          {atual.status === "nao-encontrado"
            ? "Esse time não existe (ou não é seu)."
            : "Não conseguimos carregar o time agora. Tenta de novo em instantes."}
        </p>
        <Link href="/times" className="text-sm text-alerta hover:underline">
          ‹ Meus times
        </Link>
      </div>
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
      return true;
    } catch (e) {
      if (e instanceof NaoAutenticadoError) setEstado({ id, status: "sessao-expirada" });
      else setErroAcao(e instanceof Error ? e.message : "Não deu pra salvar.");
      return false;
    } finally {
      setSalvando(false);
    }
  }

  // Reordenar mostra a nova ordem na hora (sem esperar o servidor) e desfaz se o salvamento falhar
  async function mover(de: number, para: number) {
    const anterior = time;
    const membros = moverNaLista(time.membros, de, para);
    setEstado({ id, status: "ok", time: { ...time, membros } });
    const ok = await salvar({ pokemon_ids: membros.map((m) => m.pokemon_id) });
    if (!ok) setEstado((atual) => (atual?.status === "ok" ? { id, status: "ok", time: anterior } : atual));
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
    <div>
      <div className="max-w-5xl mx-auto">
        <header className="mb-8">
          <Link href="/times" className="text-sm text-tinta-suave hover:text-tinta">
            ‹ Meus times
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
              className="basis-full sm:basis-auto font-display text-4xl font-bold tracking-tight bg-transparent border-b border-transparent hover:border-tinta/15 focus-visible:border-lente focus:outline-none min-w-0 flex-1"
            />
            <div className="flex items-center gap-3 text-sm">
              <span className="text-tinta-suave">{salvando ? "Salvando..." : "✓ Salvo"}</span>
              {confirmandoExclusao ? (
                <>
                  <button onClick={excluir} className="text-alerta hover:underline font-medium">
                    Confirmar exclusão
                  </button>
                  <button onClick={() => setConfirmandoExclusao(false)} className="text-tinta-suave hover:text-tinta">
                    Cancelar
                  </button>
                </>
              ) : (
                <button onClick={() => setConfirmandoExclusao(true)} className="text-tinta-suave hover:text-casco">
                  Apagar time
                </button>
              )}
            </div>
          </div>
        </header>

        {erroAcao && <p className="text-alerta text-sm mb-4">{erroAcao}</p>}

        {/* Slots do time */}
        <section className="bg-painel border-2 border-tinta/10 rounded-2xl p-5 mb-6">
          <ListaOrdenavel ids={ids} onMover={mover} layout="grade" desabilitado={salvando}>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
            {Array.from({ length: TAMANHO_MAXIMO_TIME }).map((_, i) => {
              const m = time.membros[i];
              if (!m) {
                return (
                  <div
                    key={i}
                    className="aspect-[3/4] rounded-xl border-2 border-dashed border-tinta/10 flex items-center justify-center text-tinta/25 text-2xl"
                  >
                    +
                  </div>
                );
              }
              return (
                <ItemOrdenavel
                  id={m.pokemon_id}
                  key={m.pokemon_id}
                  className="group aspect-[3/4] rounded-xl border-2 border-tinta/10 bg-painel flex flex-col items-center justify-center gap-1 p-2"
                  style={{ boxShadow: `inset 0 -40px 40px -30px ${TYPE_COLORS[m.tipos[0]] ?? "#888"}55` }}
                >
                  <button
                    onClick={() => salvar({ pokemon_ids: ids.filter((x) => x !== m.pokemon_id) })}
                    disabled={salvando}
                    aria-label={`Remover ${m.pokemon_nome}`}
                    className="absolute top-1.5 right-2 text-tinta-suave hover:text-casco text-sm"
                  >
                    ✕
                  </button>
                  <Link href={`/pokemon/${m.pokemon_nome}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.sprite_url} alt={m.pokemon_nome} draggable={false} className="w-16 h-16 object-contain" />
                  </Link>
                  <span className="font-display text-sm font-semibold capitalize text-center leading-tight">{m.pokemon_nome}</span>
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
                  <div className="flex gap-1.5">
                    <BotaoMover
                      direcao="esquerda"
                      onClick={() => mover(i, i - 1)}
                      disabled={i === 0 || salvando}
                    />
                    <BotaoMover
                      direcao="direita"
                      onClick={() => mover(i, i + 1)}
                      disabled={i === ids.length - 1 || salvando}
                    />
                  </div>
                </ItemOrdenavel>
              );
            })}
          </div>
          </ListaOrdenavel>
          {ids.length > 1 && (
            <p className="-mt-2 mb-4 text-xs text-tinta-suave">Segure e arraste um Pokémon para mudar a ordem.</p>
          )}

          <PokemonPicker
            placeholder={cheio ? "Time completo (6/6)" : "Adicionar Pokémon ao time..."}
            disabled={cheio || salvando}
            desabilitados={ids}
            onSelect={(p) => salvar({ pokemon_ids: [...ids, p.id] })}
          />
        </section>

        <h2 className="mb-4 font-display text-2xl font-semibold">Análise do time</h2>
        <TeamAnalysis membros={time.membros} />
      </div>
    </div>
  );
}

/** Botão de reordenar o time: ícone desenhado (igual nos dois sentidos) e área de toque confortável. */
function BotaoMover({
  direcao,
  onClick,
  disabled,
}: {
  direcao: "esquerda" | "direita";
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={direcao === "esquerda" ? "Mover pra esquerda" : "Mover pra direita"}
      className="flex size-8 items-center justify-center rounded-lg text-tinta-suave transition-colors hover:bg-tinta/10 hover:text-tinta disabled:pointer-events-none disabled:opacity-25"
    >
      <svg
        viewBox="0 0 20 20"
        className={`size-4 ${direcao === "esquerda" ? "rotate-180" : ""}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M4 10h12M11 5l5 5-5 5" />
      </svg>
    </button>
  );
}
