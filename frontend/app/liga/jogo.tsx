"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ItemOrdenavel, ListaOrdenavel, mover as moverNaLista } from "@/components/ordenavel";
import TipoBadge from "@/components/ui/tipo-badge";
import { corDoTextoSobreTipo, corDoTipo, nomeDoTipo, numeroDex } from "@/lib/pokemon";
import { type Aleatorio, criarAleatorio, novaSemente } from "@/lib/liga/aleatorio";
import { type EventoNocaute, type ResultadoBatalha, simularBatalha } from "@/lib/liga/batalha";
import { artwork, type PokemonLiga, total } from "@/lib/liga/dados";
import {
  type Draft,
  escolherPokemon,
  escolherTipo,
  novoDraft,
  REROLLS,
  reroll,
  TAMANHO_TIME,
} from "@/lib/liga/draft";
import { type Adversario, gerarLiga } from "@/lib/liga/liga";

const PASSO_NARRACAO_MS = 1100;

type Fase =
  | { fase: "inicio" }
  | { fase: "draft"; draft: Draft }
  | { fase: "preparo"; time: PokemonLiga[]; rerollsUsados: number }
  | {
      fase: "liga";
      time: PokemonLiga[];
      rerollsUsados: number;
      adversarios: Adversario[];
      /** Partida atual (0 a 4) */
      partida: number;
      batalha: ResultadoBatalha | null;
    }
  | { fase: "fim"; time: PokemonLiga[]; rerollsUsados: number; adversarios: Adversario[]; vitorias: number };

function sprite(id: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

function nome(p: PokemonLiga) {
  return p.nome.charAt(0).toUpperCase() + p.nome.slice(1);
}

function rotuloAdversario(a: Adversario) {
  return a.tipo ? `${a.titulo} de ${nomeDoTipo(a.tipo)}` : a.titulo;
}

export default function Jogo() {
  const rng = useRef<Aleatorio | null>(null);
  const [estado, setEstado] = useState<Fase>({ fase: "inicio" });

  function aleatorio(): Aleatorio {
    if (!rng.current) rng.current = criarAleatorio(novaSemente());
    return rng.current;
  }

  function comecar() {
    rng.current = criarAleatorio(novaSemente());
    setEstado({ fase: "draft", draft: novoDraft(rng.current) });
    window.scrollTo({ top: 0 });
  }

  function atualizarDraft(proximo: Draft) {
    if (proximo.atual.etapa === "completo") {
      setEstado({ fase: "preparo", time: proximo.time, rerollsUsados: REROLLS - proximo.rerolls });
    } else {
      setEstado({ fase: "draft", draft: proximo });
    }
  }

  if (estado.fase === "inicio") return <Inicio onComecar={comecar} />;

  if (estado.fase === "draft") {
    const d = estado.draft;
    return (
      <TelaDraft
        draft={d}
        onTipo={(t) => atualizarDraft(escolherTipo(d, t, aleatorio()))}
        onPokemon={(id) => atualizarDraft(escolherPokemon(d, id, aleatorio()))}
        onReroll={() => atualizarDraft(reroll(d, aleatorio()))}
      />
    );
  }

  if (estado.fase === "preparo") {
    return (
      <TelaPreparo
        time={estado.time}
        onReordenar={(time) => setEstado({ ...estado, time })}
        onEntrar={() => {
          setEstado({
            fase: "liga",
            time: estado.time,
            rerollsUsados: estado.rerollsUsados,
            adversarios: gerarLiga(aleatorio()),
            partida: 0,
            batalha: null,
          });
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  if (estado.fase === "liga") {
    const adversario = estado.adversarios[estado.partida];
    return (
      <TelaLiga
        key={estado.partida}
        time={estado.time}
        adversarios={estado.adversarios}
        partida={estado.partida}
        batalha={estado.batalha}
        onLutar={() =>
          setEstado({ ...estado, batalha: simularBatalha(estado.time, adversario.time, aleatorio()) })
        }
        onSeguir={() => {
          const venceu = estado.batalha?.vencedor === "jogador";
          const ultima = estado.partida === estado.adversarios.length - 1;
          if (venceu && !ultima) {
            setEstado({ ...estado, partida: estado.partida + 1, batalha: null });
          } else {
            setEstado({
              fase: "fim",
              time: estado.time,
              rerollsUsados: estado.rerollsUsados,
              adversarios: estado.adversarios,
              vitorias: estado.partida + (venceu ? 1 : 0),
            });
          }
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return <TelaFim {...estado} onDeNovo={comecar} />;
}

/* ------------------------------------------------------------------ */
/* Início                                                              */
/* ------------------------------------------------------------------ */

function Inicio({ onComecar }: { onComecar: () => void }) {
  const passos = [
    { titulo: "Escolha um tipo", texto: "A cada rodada, três tipos são sorteados. Você fica com um deles." },
    { titulo: "Escolha um Pokémon", texto: "Aparecem três Pokémon daquele tipo. Lendários são raros." },
    { titulo: "Enfrente a liga", texto: "Cinco adversários, cada um mais forte. Perdeu uma, acabou." },
  ];
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-4xl font-bold tracking-tight text-tinta sm:text-5xl">Liga DexForge</h1>
      <p className="mt-3 max-w-xl text-tinta-suave">
        Monte um time de 6 em seis rodadas de sorteio e tente chegar ao fim da liga. Você tem {REROLLS} chances de
        sortear de novo quando não gostar das opções.
      </p>

      <ol className="mt-8 grid gap-3 sm:grid-cols-3">
        {passos.map((p, i) => (
          <li key={p.titulo} className="rounded-2xl border-2 border-tinta/10 bg-painel p-5">
            <span className="font-display text-sm font-semibold text-tinta-suave">{i + 1}</span>
            <p className="mt-1 font-display text-lg font-semibold text-tinta">{p.titulo}</p>
            <p className="mt-1 text-sm text-tinta-suave">{p.texto}</p>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={onComecar}
        className="mt-8 rounded-xl bg-casco px-6 py-3 font-display text-lg font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none"
      >
        Montar meu time
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Montagem do time                                                    */
/* ------------------------------------------------------------------ */

function TimeEmMontagem({ time }: { time: PokemonLiga[] }) {
  return (
    <ol aria-label="Seu time" className="grid grid-cols-6 gap-1.5 sm:gap-2">
      {Array.from({ length: TAMANHO_TIME }, (_, i) => {
        const p = time[i];
        return (
          <li
            key={i}
            className={`flex aspect-square items-center justify-center rounded-xl ${
              p ? "bg-painel ring-1 ring-tinta/10" : "border-2 border-dashed border-tinta/15"
            }`}
            title={p ? nome(p) : undefined}
          >
            {p ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sprite(p.id)} alt={nome(p)} className="size-full object-contain [image-rendering:pixelated]" />
            ) : (
              <span className="font-display text-xs text-tinta-suave/60">{i + 1}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const STATS = ["HP", "Atq", "Def", "AtE", "DfE", "Vel"];

function CartaoOpcao({ p, onEscolher }: { p: PokemonLiga; onEscolher: () => void }) {
  const cor = corDoTipo(p.tipos[0]);
  return (
    <button
      type="button"
      onClick={onEscolher}
      className="group flex flex-col overflow-hidden rounded-2xl bg-painel text-left ring-1 ring-tinta/10 transition-shadow hover:shadow-[0_6px_0_0_var(--color-tinta)] hover:ring-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lente"
    >
      <div
        className="relative flex aspect-[4/3] items-center justify-center"
        style={{ background: `linear-gradient(160deg, ${cor}40, ${cor}14 70%)` }}
      >
        <span className="absolute left-3 top-2.5 font-display text-xs font-semibold text-tinta/60">
          {numeroDex(p.id)}
        </span>
        {p.lendario && (
          <span className="absolute right-3 top-2 rounded-full bg-contraste px-2 py-0.5 font-display text-[11px] font-semibold text-contraste-texto">
            Lendário
          </span>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={artwork(p.id)}
          alt=""
          className="h-[78%] w-[78%] object-contain drop-shadow-[0_6px_6px_rgb(0_0_0/0.18)] transition-transform duration-200 group-hover:-translate-y-1"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 px-3 pb-3 pt-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-display text-base font-semibold capitalize leading-tight text-tinta">{p.nome}</span>
          <span className="shrink-0 font-display text-sm font-semibold text-tinta" title="Soma dos stats base">
            {total(p)}
          </span>
        </div>
        <span className="flex flex-wrap gap-1">
          {p.tipos.map((t) => (
            <TipoBadge key={t} tipo={t} tamanho="p" />
          ))}
        </span>
        <dl className="mt-1 grid grid-cols-6 gap-1 text-center">
          {p.stats.map((v, i) => (
            <div key={STATS[i]} className="rounded-md bg-tela py-1">
              <dt className="text-[10px] leading-none text-tinta-suave">{STATS[i]}</dt>
              <dd className="mt-0.5 font-display text-xs font-semibold leading-none text-tinta">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </button>
  );
}

function TelaDraft({
  draft,
  onTipo,
  onPokemon,
  onReroll,
}: {
  draft: Draft;
  onTipo: (tipo: string) => void;
  onPokemon: (id: number) => void;
  onReroll: () => void;
}) {
  const rodada = draft.time.length + 1;
  const atual = draft.atual;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-display text-sm font-semibold text-tinta-suave">Rodada {rodada} de {TAMANHO_TIME}</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-tinta">
            {atual.etapa === "pokemon" ? `Escolha um Pokémon de ${nomeDoTipo(atual.tipo)}` : "Escolha um tipo"}
          </h1>
        </div>
        <button
          type="button"
          onClick={onReroll}
          disabled={draft.rerolls === 0}
          className="flex items-center gap-2 rounded-xl border-2 border-tinta bg-painel px-4 py-2 font-display font-semibold text-tinta transition-colors hover:bg-tela disabled:border-tinta/20 disabled:text-tinta-suave/60 disabled:hover:bg-painel"
        >
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3.2h-3.2" />
          </svg>
          Sortear de novo
          <span className="rounded-md bg-tinta/10 px-1.5 text-sm" aria-label={`${draft.rerolls} restantes`}>
            {draft.rerolls}
          </span>
        </button>
      </div>

      <div className="mt-5">
        <TimeEmMontagem time={draft.time} />
      </div>

      {atual.etapa === "tipos" && (
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {atual.opcoes.map((tipo) => (
            <button
              key={tipo}
              type="button"
              onClick={() => onTipo(tipo)}
              className="flex h-28 items-center justify-center rounded-2xl font-display text-2xl font-bold shadow-[0_5px_0_0_rgb(0_0_0/0.25)] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lente active:translate-y-1 active:shadow-none sm:h-36"
              style={{ backgroundColor: corDoTipo(tipo), color: corDoTextoSobreTipo(tipo) }}
            >
              {nomeDoTipo(tipo)}
            </button>
          ))}
        </div>
      )}

      {atual.etapa === "pokemon" && (
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {atual.opcoes.map((p) => (
            <CartaoOpcao key={p.id} p={p} onEscolher={() => onPokemon(p.id)} />
          ))}
        </div>
      )}

      <p className="mt-6 text-sm text-tinta-suave">
        O número ao lado do nome é a soma dos stats base. Vantagem de tipo também pesa nas batalhas.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Preparação                                                          */
/* ------------------------------------------------------------------ */

function BotaoMover({ direcao, onClick, disabled }: { direcao: "cima" | "baixo"; onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={direcao === "cima" ? "Subir na ordem" : "Descer na ordem"}
      className="flex size-9 items-center justify-center rounded-lg text-tinta-suave transition-colors hover:bg-tinta/10 hover:text-tinta disabled:pointer-events-none disabled:opacity-25"
    >
      <svg
        viewBox="0 0 20 20"
        className={`size-4 ${direcao === "cima" ? "-rotate-90" : "rotate-90"}`}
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

function TelaPreparo({
  time,
  onReordenar,
  onEntrar,
}: {
  time: PokemonLiga[];
  onReordenar: (time: PokemonLiga[]) => void;
  onEntrar: () => void;
}) {
  function mover(de: number, para: number) {
    onReordenar(moverNaLista(time, de, para));
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-bold tracking-tight text-tinta">Time pronto</h1>
      <p className="mt-2 text-tinta-suave">
        Os Pokémon entram em campo nesta ordem, um depois do outro. Quem abre a batalha enfrenta o adversário inteiro
        até cair, então vale começar com alguém forte e rápido. Segure e arraste para mudar a ordem.
      </p>

      <ListaOrdenavel ids={time.map((p) => p.id)} onMover={mover}>
      <ol className="mt-6 flex flex-col gap-2">
        {time.map((p, i) => (
          <ItemOrdenavel as="li" id={p.id} key={p.id} className="flex items-center gap-3 rounded-2xl bg-painel py-2 pl-3 pr-2 ring-1 ring-tinta/10">
            <span className="w-4 font-display text-sm font-semibold text-tinta-suave">{i + 1}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sprite(p.id)} alt="" draggable={false} className="size-14 shrink-0 object-contain [image-rendering:pixelated]" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display font-semibold capitalize text-tinta">{p.nome}</p>
              <span className="mt-1 flex flex-wrap gap-1">
                {p.tipos.map((t) => (
                  <TipoBadge key={t} tipo={t} tamanho="p" />
                ))}
              </span>
            </div>
            <span className="hidden text-right text-sm text-tinta-suave sm:block">
              Total <span className="font-display font-semibold text-tinta">{total(p)}</span>
              <br />
              Vel. <span className="font-display font-semibold text-tinta">{p.stats[5]}</span>
            </span>
            <div className="flex flex-col">
              <BotaoMover direcao="cima" onClick={() => mover(i, i - 1)} disabled={i === 0} />
              <BotaoMover direcao="baixo" onClick={() => mover(i, i + 1)} disabled={i === time.length - 1} />
            </div>
          </ItemOrdenavel>
        ))}
      </ol>
      </ListaOrdenavel>

      <button
        type="button"
        onClick={onEntrar}
        className="mt-6 w-full rounded-xl bg-casco px-6 py-3 font-display text-lg font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none sm:w-auto"
      >
        Entrar na liga
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Liga                                                                */
/* ------------------------------------------------------------------ */

const CURTO: Record<string, string> = {
  "Líder de Ginásio": "Ginásio",
  "Elite dos Quatro": "Elite",
  "Mestre da Elite": "Mestre",
};

function Trilha({ adversarios, partida, perdeu }: { adversarios: Adversario[]; partida: number; perdeu?: boolean }) {
  return (
    <ol aria-label="Partidas da liga" className="grid grid-cols-5 gap-1.5">
      {adversarios.map((a, i) => {
        const vencida = i < partida;
        const atual = i === partida;
        const derrota = atual && perdeu;
        return (
          <li
            key={i}
            aria-current={atual ? "step" : undefined}
            className={`rounded-xl px-2 py-2 text-center ${
              derrota
                ? "bg-alerta/15 ring-2 ring-alerta"
                : vencida
                  ? "bg-contraste text-contraste-texto"
                  : atual
                    ? "bg-painel ring-2 ring-tinta"
                    : "bg-tinta/5 text-tinta-suave"
            }`}
          >
            <span className="block font-display text-xs font-semibold">{i + 1}</span>
            <span className="block truncate text-[11px] leading-tight sm:hidden">{CURTO[a.titulo] ?? a.titulo}</span>
            <span className="hidden truncate text-xs leading-tight sm:block">{a.titulo}</span>
          </li>
        );
      })}
    </ol>
  );
}

function FilaDeTime({ time, caidos, rotulo }: { time: PokemonLiga[]; caidos: number; rotulo: string }) {
  return (
    <ol aria-label={rotulo} className="flex gap-1">
      {time.map((p, i) => (
        <li
          key={`${p.id}-${i}`}
          className={`flex size-10 items-center justify-center rounded-lg transition-opacity sm:size-12 ${
            i < caidos ? "bg-white/10 opacity-25 grayscale" : i === caidos ? "bg-white/25 ring-2 ring-white" : "bg-white/10"
          }`}
          title={`${nome(p)}${i < caidos ? " (nocauteado)" : ""}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sprite(p.id)} alt={nome(p)} className="size-full object-contain [image-rendering:pixelated]" />
        </li>
      ))}
    </ol>
  );
}

function frase(e: EventoNocaute, time: PokemonLiga[], adversario: Adversario): string {
  const doLado = (lado: "jogador" | "adversario", i: number) => (lado === "jogador" ? time[i] : adversario.time[i]);
  const atacante = nome(doLado(e.atacante.lado, e.atacante.indice));
  const caido = nome(doLado(e.nocauteado.lado, e.nocauteado.indice));
  const efeito = e.efeito === "super" ? " Foi super efetivo!" : e.efeito === "pouco" ? " Pouco efetivo, mas bastou." : "";
  return e.atacante.lado === "jogador"
    ? `Seu ${atacante} derrubou ${caido}.${efeito}`
    : `${atacante} derrubou seu ${caido}.${efeito}`;
}

function TelaLiga({
  time,
  adversarios,
  partida,
  batalha,
  onLutar,
  onSeguir,
}: {
  time: PokemonLiga[];
  adversarios: Adversario[];
  partida: number;
  batalha: ResultadoBatalha | null;
  onLutar: () => void;
  onSeguir: () => void;
}) {
  const adversario = adversarios[partida];
  // Quantos nocautes já foram narrados (a batalha já está calculada; aqui só revelamos aos poucos)
  const [narrados, setNarrados] = useState(0);
  const total_ = batalha?.nocautes.length ?? 0;
  const terminou = batalha !== null && narrados >= total_;

  useEffect(() => {
    if (!batalha || narrados >= total_) return;
    const t = setTimeout(() => setNarrados((n) => n + 1), narrados === 0 ? 500 : PASSO_NARRACAO_MS);
    return () => clearTimeout(t);
  }, [batalha, narrados, total_]);

  const eventos = batalha?.nocautes.slice(0, narrados) ?? [];
  const caidosJogador = eventos.filter((e) => e.nocauteado.lado === "jogador").length;
  const caidosAdversario = eventos.filter((e) => e.nocauteado.lado === "adversario").length;
  const venceu = batalha?.vencedor === "jogador";
  const ultima = partida === adversarios.length - 1;

  const listaRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    listaRef.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [narrados]);

  return (
    <div className="mx-auto max-w-3xl">
      <Trilha adversarios={adversarios} partida={partida} perdeu={terminou && !venceu} />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-display text-sm font-semibold text-tinta-suave">Partida {partida + 1} de {adversarios.length}</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-tinta">{rotuloAdversario(adversario)}</h1>
        </div>
        {adversario.tipo && <TipoBadge tipo={adversario.tipo} />}
      </div>

      {/* Visor da batalha */}
      <div className="mt-4 rounded-3xl bg-moldura p-3">
        <div className="rounded-2xl bg-[#1b2a30] p-4 text-white">
          <div className="flex flex-col gap-4">
            <div>
              <p className="mb-1.5 text-xs text-white/60">{adversario.titulo}</p>
              <FilaDeTime time={adversario.time} caidos={caidosAdversario} rotulo={`Time do ${adversario.titulo}`} />
            </div>
            <div>
              <p className="mb-1.5 text-xs text-white/60">Você</p>
              <FilaDeTime time={time} caidos={caidosJogador} rotulo="Seu time" />
            </div>
          </div>

          <div className="mt-4 min-h-32 border-t border-white/10 pt-3">
            {!batalha ? (
              <p className="text-sm text-white/70">
                O adversário mostrou o time. Quando estiver pronto, comece a batalha.
              </p>
            ) : (
              <ol ref={listaRef} aria-live="polite" className="flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-1 text-sm">
                {eventos.map((e, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span
                      aria-hidden
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${
                        e.atacante.lado === "jogador" ? "bg-led-verde" : "bg-led-vermelho"
                      }`}
                    />
                    <span>{frase(e, time, adversario)}</span>
                  </li>
                ))}
                {terminou && (
                  <li className={`mt-2 font-display text-lg font-semibold ${venceu ? "text-led-verde" : "text-led-vermelho"}`}>
                    {venceu
                      ? `Vitória! Sobraram ${batalha.restantes.jogador} de pé.`
                      : `Derrota. ${adversario.titulo} venceu com ${batalha.restantes.adversario} de pé.`}
                  </li>
                )}
              </ol>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {!batalha && (
          <button
            type="button"
            onClick={onLutar}
            className="rounded-xl bg-casco px-6 py-3 font-display text-lg font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none"
          >
            Começar batalha
          </button>
        )}
        {batalha && !terminou && (
          <button
            type="button"
            onClick={() => setNarrados(total_)}
            className="rounded-xl border-2 border-tinta bg-painel px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tela"
          >
            Pular narração
          </button>
        )}
        {terminou && (
          <button
            type="button"
            onClick={onSeguir}
            className="rounded-xl bg-casco px-6 py-3 font-display text-lg font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none"
          >
            {venceu && !ultima ? "Próxima partida" : "Ver resultado"}
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Resultado                                                           */
/* ------------------------------------------------------------------ */

function TelaFim({
  time,
  rerollsUsados,
  adversarios,
  vitorias,
  onDeNovo,
}: {
  time: PokemonLiga[];
  rerollsUsados: number;
  adversarios: Adversario[];
  vitorias: number;
  onDeNovo: () => void;
}) {
  const campeao = vitorias === adversarios.length;
  const [aviso, setAviso] = useState<string | null>(null);

  const ARTIGO: Record<string, string> = { "Elite dos Quatro": "na" };
  const parou = campeao ? null : adversarios[vitorias].titulo;
  const titulo = campeao ? "Campeão da liga!" : `Parou ${ARTIGO[parou!] ?? "no"} ${parou}`;

  const resumo = campeao
    ? "Venci as 5 partidas da Liga DexForge"
    : `Venci ${vitorias} de 5 partidas na Liga DexForge`;

  async function compartilhar() {
    const url = `${window.location.origin}/liga`;
    const texto = `${resumo} com ${time.map(nome).join(", ")}. Consegue ir mais longe?`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Liga DexForge", text: texto, url });
        return;
      }
      await navigator.clipboard.writeText(`${texto} ${url}`);
      setAviso("Resultado copiado. É só colar onde quiser.");
    } catch (e) {
      // Fechar a janela de compartilhar não é erro
      if (e instanceof DOMException && e.name === "AbortError") return;
      setAviso("Não deu pra copiar. Tente de novo.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Trilha adversarios={adversarios} partida={vitorias} perdeu={!campeao} />

      <h1 className="mt-6 font-display text-4xl font-bold tracking-tight text-tinta sm:text-5xl">{titulo}</h1>
      <p className="mt-2 text-tinta-suave">
        {campeao ? "Você venceu as 5 partidas" : `Você venceu ${vitorias} de 5 partidas`}
        {rerollsUsados > 0
          ? `, usando ${rerollsUsados} de ${REROLLS} sorteios extras.`
          : " sem usar nenhum sorteio extra."}
      </p>

      <ul className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {time.map((p) => (
          <li key={p.id} className="flex flex-col items-center rounded-2xl bg-painel p-2 text-center ring-1 ring-tinta/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={artwork(p.id)} alt="" className="aspect-square w-full object-contain" />
            <Link
              href={`/pokemon/${p.id}`}
              className="mt-1 w-full truncate font-display text-sm font-semibold capitalize text-tinta hover:underline"
            >
              {p.nome}
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onDeNovo}
          className="rounded-xl bg-casco px-6 py-3 font-display text-lg font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none"
        >
          Jogar de novo
        </button>
        <button
          type="button"
          onClick={compartilhar}
          className="rounded-xl border-2 border-tinta bg-painel px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tela"
        >
          Compartilhar resultado
        </button>
        {aviso && (
          <p role="status" className="text-sm text-tinta-suave">
            {aviso}
          </p>
        )}
      </div>
    </div>
  );
}
