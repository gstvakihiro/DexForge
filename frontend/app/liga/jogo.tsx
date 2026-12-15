"use client";

import { useEffect, useRef, useState } from "react";
import { getGoogleLoginUrl } from "@/lib/auth";
import { checarConquistas } from "@/lib/dashboard";
import { useLogado } from "@/lib/use-logado";
import Link from "next/link";
import { ItemOrdenavel, ListaOrdenavel, mover as moverNaLista } from "@/components/ordenavel";
import TipoBadge from "@/components/ui/tipo-badge";
import { corDoTextoSobreTipo, corDoTipo, nomeDoTipo, numeroDex } from "@/lib/pokemon";
import { novaSemente } from "@/lib/liga/aleatorio";
import { obterRecorde, type RecordeLiga, registrarResultado } from "@/lib/liga/api";
import { guardarResultadoDoDia, useLigaDeHoje } from "@/lib/liga/historico";
import {
  codificarResultado,
  diaCurto,
  type Modo,
  type ResultadoCompartilhado,
  sementeDoDia,
} from "@/lib/liga/modo";
import { type EventoGolpe, type Lado, type ResultadoBatalha, simularBatalha } from "@/lib/liga/batalha";
import Arena from "./arena";
import { artwork, POR_ID, type PokemonLiga, total } from "@/lib/liga/dados";
import {
  type Draft,
  escolherPokemon,
  escolherTipo,
  novoDraft,
  REROLLS,
  reroll,
  TAMANHO_TIME,
} from "@/lib/liga/draft";
import { type Adversario, aleatorioDaBatalha, ESTAGIOS, gerarLiga } from "@/lib/liga/liga";

/** O que identifica uma liga: o modo e a semente de onde saem todos os sorteios. */
interface Partida {
  modo: Modo;
  semente: number;
  /** Só na Liga do Dia */
  dia: string | null;
}

type Salvamento = "salvando" | "salvo" | "ja-tinha" | "erro" | "sem-login";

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
  | {
      fase: "fim";
      time: PokemonLiga[];
      rerollsUsados: number;
      adversarios: Adversario[];
      vitorias: number;
      salvamento: Salvamento;
      /** XP que a liga rendeu (quando foi salva na conta) */
      xpGanho: number | null;
    };

function sprite(id: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

function nome(p: PokemonLiga) {
  return p.nome.charAt(0).toUpperCase() + p.nome.slice(1);
}

function rotuloAdversario(a: Adversario) {
  return a.tipo ? `${a.titulo} de ${nomeDoTipo(a.tipo)}` : a.titulo;
}

export default function Jogo({ compartilhado }: { compartilhado: ResultadoCompartilhado | null }) {
  const [partida, setPartida] = useState<Partida | null>(null);
  const [estado, setEstado] = useState<Fase>({ fase: "inicio" });
  const logado = useLogado();

  function comecar(nova: Partida) {
    setPartida(nova);
    setEstado({ fase: "draft", draft: novoDraft(nova.semente) });
    window.scrollTo({ top: 0 });
  }

  function atualizarDraft(proximo: Draft) {
    if (proximo.atual.etapa === "completo") {
      setEstado({ fase: "preparo", time: proximo.time, rerollsUsados: REROLLS - proximo.rerolls });
    } else {
      setEstado({ fase: "draft", draft: proximo });
    }
  }

  /** Guarda o resultado: no navegador (Liga do Dia) e na conta, se estiver logado. */
  function guardar(p: Partida, time: PokemonLiga[], vitorias: number, rerollsUsados: number) {
    if (p.modo === "dia" && p.dia) {
      guardarResultadoDoDia(p.dia, { vitorias, rerolls: rerollsUsados, ids: time.map((x) => x.id) });
    }
    if (!logado) return "sem-login" as const;
    const marcar = (salvamento: Salvamento, xpGanho: number | null = null) =>
      setEstado((e) => (e.fase === "fim" ? { ...e, salvamento, xpGanho } : e));
    registrarResultado({
      modo: p.modo,
      dia: p.dia,
      vitorias,
      rerolls_usados: rerollsUsados,
      pokemon_ids: time.map((x) => x.id),
    })
      .then((r) => {
        marcar(r.registrado ? "salvo" : "ja-tinha", r.xp_ganho);
        checarConquistas();
      })
      .catch(() => marcar("erro"));
    return "salvando" as const;
  }

  if (estado.fase === "inicio" || !partida) {
    return <Inicio compartilhado={compartilhado} logado={logado} onComecar={comecar} />;
  }

  if (estado.fase === "draft") {
    const d = estado.draft;
    return (
      <TelaDraft
        draft={d}
        partida={partida}
        onTipo={(t) => atualizarDraft(escolherTipo(d, t))}
        onPokemon={(id) => atualizarDraft(escolherPokemon(d, id))}
        onReroll={() => atualizarDraft(reroll(d))}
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
            adversarios: gerarLiga(partida.semente),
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
          setEstado({
            ...estado,
            batalha: simularBatalha(estado.time, adversario.time, aleatorioDaBatalha(partida.semente, estado.partida)),
          })
        }
        onSeguir={() => {
          const venceu = estado.batalha?.vencedor === "jogador";
          const ultima = estado.partida === estado.adversarios.length - 1;
          if (venceu && !ultima) {
            setEstado({ ...estado, partida: estado.partida + 1, batalha: null });
          } else {
            const vitorias = estado.partida + (venceu ? 1 : 0);
            setEstado({
              fase: "fim",
              time: estado.time,
              rerollsUsados: estado.rerollsUsados,
              adversarios: estado.adversarios,
              vitorias,
              salvamento: guardar(partida, estado.time, vitorias, estado.rerollsUsados),
              xpGanho: null,
            });
          }
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return (
    <TelaFim
      {...estado}
      partida={partida}
      onLivre={() => comecar({ modo: "livre", semente: novaSemente(), dia: null })}
      onInicio={() => {
        setEstado({ fase: "inicio" });
        window.scrollTo({ top: 0 });
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Resultado: textos e compartilhamento                                */
/* ------------------------------------------------------------------ */

const ARTIGO: Record<string, string> = { "Elite dos Quatro": "na" };

function tituloDoResultado(vitorias: number) {
  if (vitorias >= ESTAGIOS.length) return "Campeão da liga!";
  const parou = ESTAGIOS[vitorias].titulo;
  return `Parou ${ARTIGO[parou] ?? "no"} ${parou}`;
}

/** "foi campeão" ou "parou no Mestre da Elite", pra usar no meio de uma frase */
function fraseDoResultado(vitorias: number) {
  if (vitorias >= ESTAGIOS.length) return "foi campeão";
  const parou = ESTAGIOS[vitorias].titulo;
  return `parou ${ARTIGO[parou] ?? "no"} ${parou}`;
}

/** 🟩🟩🟩🟥⬛: uma casa por partida, como nos jogos diários */
function trilhaEmoji(vitorias: number) {
  return ESTAGIOS.map((_, i) => (i < vitorias ? "🟩" : i === vitorias ? "🟥" : "⬛")).join("") +
    (vitorias >= ESTAGIOS.length ? " 🏆" : "");
}

function BotaoCompartilhar({
  modo,
  dia,
  vitorias,
  rerolls,
  time,
  className,
}: {
  modo: Modo;
  dia: string | null;
  vitorias: number;
  rerolls: number;
  time: PokemonLiga[];
  className?: string;
}) {
  const [aviso, setAviso] = useState<string | null>(null);

  async function compartilhar() {
    const codigo = codificarResultado({ modo, dia, vitorias, rerolls, time });
    const url = `${window.location.origin}/liga?r=${codigo}`;
    const cabecalho = modo === "dia" && dia ? `Liga do Dia DexForge ${diaCurto(dia)}` : "Liga DexForge";
    const texto = `${cabecalho}\n${trilhaEmoji(vitorias)}\n${
      vitorias >= ESTAGIOS.length ? "Fui campeão" : `Venci ${vitorias} de 5`
    } com ${time.map(nome).join(", ")}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: cabecalho, text: texto, url });
        return;
      }
      await navigator.clipboard.writeText(`${texto}\n${url}`);
      setAviso("Resultado copiado. É só colar onde quiser.");
    } catch (e) {
      // Fechar a janela de compartilhar não é erro
      if (e instanceof DOMException && e.name === "AbortError") return;
      setAviso("Não deu pra copiar. Tente de novo.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={compartilhar}
        className={`rounded-xl border-2 border-tinta bg-painel px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tela ${className ?? ""}`}
      >
        Compartilhar resultado
      </button>
      {aviso && (
        <p role="status" className="text-sm text-tinta-suave">
          {aviso}
        </p>
      )}
    </>
  );
}

function FileiraDoTime({ time }: { time: PokemonLiga[] }) {
  return (
    <ul className="flex flex-wrap gap-1">
      {time.map((p) => (
        <li key={p.id} title={nome(p)} className="size-11 rounded-lg bg-tela">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sprite(p.id)} alt={nome(p)} className="size-full object-contain [image-rendering:pixelated]" />
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Início                                                              */
/* ------------------------------------------------------------------ */

function textoDoRecorde(r: RecordeLiga) {
  if (r.ligas_jogadas === 0) return "Você ainda não jogou nenhuma liga com a sua conta.";
  const melhor = r.melhor >= ESTAGIOS.length ? "campeão" : `${r.melhor} de 5 vitórias`;
  const titulos = r.titulos === 1 ? "1 título" : `${r.titulos} títulos`;
  const ligas = r.ligas_jogadas === 1 ? "1 liga jogada" : `${r.ligas_jogadas} ligas jogadas`;
  return `Seu recorde: ${melhor}. ${titulos}, ${ligas}.`;
}

function Inicio({
  compartilhado,
  logado,
  onComecar,
}: {
  compartilhado: ResultadoCompartilhado | null;
  logado: boolean;
  onComecar: (p: Partida) => void;
}) {
  const local = useLigaDeHoje();
  const [recorde, setRecorde] = useState<RecordeLiga | null>(null);

  useEffect(() => {
    if (!logado) return;
    let cancelado = false;
    obterRecorde()
      .then((r) => {
        if (!cancelado) setRecorde(r);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [logado]);

  // Liga do Dia já jogada: neste navegador ou (com login) em outro aparelho
  const hoje = local?.hoje ?? null;
  const daConta = logado && recorde && recorde.hoje === hoje ? recorde.resultado_de_hoje : null;
  const jogadaHoje = local?.resultado
    ? local.resultado
    : daConta
      ? { vitorias: daConta.vitorias, rerolls: daConta.rerolls_usados, ids: daConta.pokemon_ids }
      : null;
  const timeDeHoje = jogadaHoje?.ids.map((id) => POR_ID.get(id)).filter((p): p is PokemonLiga => !!p) ?? [];

  const passos = [
    { titulo: "Escolha um tipo", texto: "A cada rodada, três tipos são sorteados. Você fica com um deles." },
    { titulo: "Escolha um Pokémon", texto: "Aparecem três Pokémon daquele tipo. Lendários são raros." },
    { titulo: "Enfrente a liga", texto: "Cinco adversários, cada um mais forte. Perdeu uma, acabou." },
  ];

  const livre = () => onComecar({ modo: "livre", semente: novaSemente(), dia: null });

  return (
    <div className="mx-auto max-w-3xl">
      {compartilhado && (
        <section
          aria-label="Resultado compartilhado"
          className="mb-8 rounded-2xl border-2 border-tinta bg-painel p-4 sm:p-5"
        >
          <p className="font-display text-sm font-semibold text-tinta-suave">
            {compartilhado.modo === "dia" && compartilhado.dia
              ? `Liga do Dia ${diaCurto(compartilhado.dia)}`
              : "Liga livre"}
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-tinta">
            Alguém {fraseDoResultado(compartilhado.vitorias)}
          </p>
          <p className="mt-1 text-lg" aria-label={`${compartilhado.vitorias} de 5 vitórias`}>
            {trilhaEmoji(compartilhado.vitorias)}
          </p>
          <div className="mt-3">
            <FileiraDoTime time={compartilhado.time} />
          </div>
          <p className="mt-3 text-sm text-tinta-suave">Consegue ir mais longe? Monte o seu time abaixo.</p>
        </section>
      )}

      <h1 className="font-display text-4xl font-bold tracking-tight text-tinta sm:text-5xl">Liga DexForge</h1>
      <p className="mt-3 max-w-xl text-tinta-suave">
        Monte um time de 6 em seis rodadas de sorteio e tente chegar ao fim da liga. Você tem {REROLLS} chances de
        sortear de novo quando não gostar das opções.
      </p>


      {/* Liga do Dia */}
      <section className="mt-6 rounded-2xl bg-moldura p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold">Liga do Dia</h2>
          {hoje && <span className="font-display text-sm text-white/60">{diaCurto(hoje)}</span>}
        </div>
        {!hoje ? (
          <p className="mt-2 text-sm text-white/70">Carregando…</p>
        ) : jogadaHoje ? (
          <>
            <p className="mt-2 text-white/80">
              Você já jogou a de hoje e {fraseDoResultado(jogadaHoje.vitorias)}.
            </p>
            <p className="mt-1 text-lg">{trilhaEmoji(jogadaHoje.vitorias)}</p>
            <p className="mt-1 text-sm text-white/60">Amanhã tem uma nova. Enquanto isso, dá pra treinar na liga livre.</p>
            {timeDeHoje.length === 6 && (
              <div className="mt-4 flex flex-wrap items-center gap-3 [&_button]:border-white [&_button]:bg-transparent [&_button]:text-white [&_button:hover]:bg-white/10 [&_p]:text-white/70">
                <BotaoCompartilhar modo="dia" dia={hoje} vitorias={jogadaHoje.vitorias} rerolls={jogadaHoje.rerolls} time={timeDeHoje} />
              </div>
            )}
          </>
        ) : (
          <>
            <p className="mt-2 max-w-xl text-white/80">
              Os mesmos sorteios e adversários para todo mundo, o dia inteiro. Só vale a primeira tentativa: compare com
              os amigos quem foi mais longe.
            </p>
            <button
              type="button"
              onClick={() => onComecar({ modo: "dia", semente: sementeDoDia(hoje), dia: hoje })}
              className="mt-5 rounded-xl bg-casco px-6 py-3 font-display text-lg font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none"
            >
              Jogar a Liga do Dia
            </button>
          </>
        )}
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-tinta/10 bg-painel p-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-tinta">Liga livre</h2>
          <p className="text-sm text-tinta-suave">Sorteios novos a cada partida. Jogue quantas vezes quiser.</p>
        </div>
        <button
          type="button"
          onClick={livre}
          className="rounded-xl border-2 border-tinta bg-painel px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tela"
        >
          Jogar liga livre
        </button>
      </div>

      <h2 className="mt-10 font-display text-lg font-semibold text-tinta">Como funciona</h2>
      <ol className="mt-3 grid gap-3 sm:grid-cols-3">
        {passos.map((p, i) => (
          <li key={p.titulo} className="rounded-2xl border-2 border-tinta/10 bg-painel p-5">
            <span className="font-display text-sm font-semibold text-tinta-suave">{i + 1}</span>
            <p className="mt-1 font-display text-lg font-semibold text-tinta">{p.titulo}</p>
            <p className="mt-1 text-sm text-tinta-suave">{p.texto}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-tinta-suave">
        {logado ? (
          recorde ? (
            textoDoRecorde(recorde)
          ) : (
            "Carregando seu recorde…"
          )
        ) : (
          <>
            <a href={getGoogleLoginUrl()} className="font-semibold text-alerta hover:underline">
              Entre com Google
            </a>{" "}
            para guardar seu recorde e ganhar as conquistas da Liga.
          </>
        )}
      </p>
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
  partida,
  onTipo,
  onPokemon,
  onReroll,
}: {
  draft: Draft;
  partida: Partida;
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
          <p className="font-display text-sm font-semibold text-tinta-suave">
            {partida.modo === "dia" && partida.dia ? `Liga do Dia ${diaCurto(partida.dia)} · ` : ""}
            Rodada {rodada} de {TAMANHO_TIME}
          </p>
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

type Membro = { lado: Lado; indice: number };

function fraseDoGolpe(g: EventoGolpe, time: PokemonLiga[], adversario: Adversario): string {
  const quem = (m: Membro) => nome(m.lado === "jogador" ? time[m.indice] : adversario.time[m.indice]);
  const efeito = g.efeito === "super" ? " Foi super efetivo!" : g.efeito === "pouco" ? " Pouco efetivo, mas bastou." : "";
  return g.atacante.lado === "jogador"
    ? `Seu ${quem(g.atacante)} derrubou ${quem(g.defensor)}.${efeito}`
    : `${quem(g.atacante)} derrubou seu ${quem(g.defensor)}.${efeito}`;
}

function legendaDoGolpe(g: EventoGolpe, time: PokemonLiga[], adversario: Adversario): string {
  const quem = (m: Membro) => nome(m.lado === "jogador" ? time[m.indice] : adversario.time[m.indice]);
  if (g.nocaute) return `${quem(g.defensor)} foi nocauteado!`;
  const extra = g.critico ? " Acerto crítico!" : g.efeito === "super" ? " Super efetivo!" : g.efeito === "pouco" ? " Pouco efetivo." : "";
  return `${quem(g.atacante)} atacou ${quem(g.defensor)}.${extra}`;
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
  // A batalha já está calculada; aqui só mostramos golpe a golpe
  const [passo, setPasso] = useState(0);
  const [rapido, setRapido] = useState(false);
  const ritmo = rapido ? 0.5 : 1;
  const golpes = batalha?.golpes ?? [];
  const terminou = batalha !== null && passo >= golpes.length;

  useEffect(() => {
    if (!batalha || passo >= batalha.golpes.length) return;
    const anterior = batalha.golpes[passo - 1];
    const espera = passo === 0 ? 450 : anterior?.nocaute ? 1250 : 760;
    const t = setTimeout(() => setPasso((n) => n + 1), espera * ritmo);
    return () => clearTimeout(t);
  }, [batalha, passo, ritmo]);

  const nocautes = golpes.slice(0, passo).filter((g) => g.nocaute);
  const atual = passo > 0 ? golpes[passo - 1] : null;
  const venceu = batalha?.vencedor === "jogador";
  const ultima = partida === adversarios.length - 1;

  const listaRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const lista = listaRef.current;
    if (lista) lista.scrollTop = lista.scrollHeight;
  }, [nocautes.length]);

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
      <div className="mt-4 rounded-3xl bg-moldura p-2 sm:p-3">
        <div className="rounded-2xl bg-[#1b2a30] p-2.5 text-white sm:p-4">
          <Arena
            time={time}
            adversario={adversario.time}
            rotuloAdversario={CURTO[adversario.titulo] ?? adversario.titulo}
            batalha={batalha}
            passo={passo}
            ritmo={ritmo}
            estagio={partida}
            tipo={adversario.tipo}
          />

          <p aria-live="polite" className="mt-3 min-h-6 text-center font-display text-sm font-semibold sm:text-base">
            {!batalha
              ? "O adversário mostrou o time. Quando estiver pronto, comece a batalha."
              : terminou
                ? venceu
                  ? `Vitória! Sobraram ${batalha.restantes.jogador} de pé.`
                  : `Derrota. ${adversario.titulo} venceu com ${batalha.restantes.adversario} de pé.`
                : atual
                  ? legendaDoGolpe(atual, time, adversario)
                  : "Os dois primeiros entram na arena…"}
          </p>

          {nocautes.length > 0 && (
            <ol ref={listaRef} className="mt-3 flex max-h-32 flex-col gap-1 overflow-y-auto border-t border-white/10 pt-3 text-sm">
              {nocautes.map((g, i) => (
                <li key={i} className="flex items-start gap-2 text-white/85">
                  <span
                    aria-hidden
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${
                      g.atacante.lado === "jogador" ? "bg-led-verde" : "bg-led-vermelho"
                    }`}
                  />
                  <span>{fraseDoGolpe(g, time, adversario)}</span>
                </li>
              ))}
            </ol>
          )}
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
          <>
            <button
              type="button"
              onClick={() => setRapido((r) => !r)}
              aria-pressed={rapido}
              className="rounded-xl border-2 border-tinta bg-painel px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tela aria-pressed:bg-contraste aria-pressed:text-contraste-texto"
            >
              Velocidade {rapido ? "2x" : "1x"}
            </button>
            <button
              type="button"
              onClick={() => setPasso(golpes.length)}
              className="rounded-xl border-2 border-tinta bg-painel px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tela"
            >
              Pular batalha
            </button>
          </>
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
  salvamento,
  xpGanho,
  partida,
  onLivre,
  onInicio,
}: {
  time: PokemonLiga[];
  rerollsUsados: number;
  adversarios: Adversario[];
  vitorias: number;
  salvamento: Salvamento;
  xpGanho: number | null;
  partida: Partida;
  onLivre: () => void;
  onInicio: () => void;
}) {
  const campeao = vitorias === adversarios.length;
  const doDia = partida.modo === "dia" && partida.dia;

  const avisoSalvamento: Record<Salvamento, React.ReactNode> = {
    salvando: "Salvando na sua conta…",
    salvo:
      xpGanho && xpGanho > 0
        ? `Resultado salvo na sua conta. +${xpGanho} XP${partida.modo === "dia" ? " (a Liga do Dia vale o dobro)" : ""}.`
        : partida.modo === "livre" && vitorias > 0
          ? "Resultado salvo na sua conta. Só as 5 primeiras ligas livres do dia rendem XP."
          : "Resultado salvo na sua conta.",
    "ja-tinha": "Na Liga do Dia vale a primeira tentativa, e a de hoje já estava salva na sua conta.",
    erro: "Não deu pra salvar na sua conta agora.",
    "sem-login": (
      <>
        <a href={getGoogleLoginUrl()} className="font-semibold text-alerta hover:underline">
          Entre com Google
        </a>{" "}
        para guardar seu recorde e ganhar as conquistas da Liga.
      </>
    ),
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Trilha adversarios={adversarios} partida={vitorias} perdeu={!campeao} />

      {doDia && (
        <p className="mt-6 font-display text-sm font-semibold text-tinta-suave">Liga do Dia {diaCurto(partida.dia!)}</p>
      )}
      <h1 className={`${doDia ? "mt-1" : "mt-6"} font-display text-4xl font-bold tracking-tight text-tinta sm:text-5xl`}>
        {tituloDoResultado(vitorias)}
      </h1>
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
          onClick={onLivre}
          className="rounded-xl bg-casco px-6 py-3 font-display text-lg font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none"
        >
          {doDia ? "Jogar liga livre" : "Jogar de novo"}
        </button>
        <BotaoCompartilhar
          modo={partida.modo}
          dia={partida.dia}
          vitorias={vitorias}
          rerolls={rerollsUsados}
          time={time}
        />
        {doDia && (
          <Link href="/jogos/placar?jogo=liga" className="px-2 py-2.5 text-sm font-semibold text-tinta hover:underline">
            Placar de hoje
          </Link>
        )}
        <button type="button" onClick={onInicio} className="px-2 py-2.5 text-sm font-semibold text-tinta-suave hover:text-tinta">
          Voltar ao início
        </button>
      </div>

      <p role="status" className="mt-5 text-sm text-tinta-suave">
        {avisoSalvamento[salvamento]}
      </p>
    </div>
  );
}
