"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getGoogleLoginUrl } from "@/lib/auth";
import { checarConquistas } from "@/lib/dashboard";
import { useLogado } from "@/lib/use-logado";
import { corDoTextoSobreTipo, corDoTipo, nomeDoTipo } from "@/lib/pokemon";
import { sprite } from "@/lib/dex-do-dia/dados";
import { tempoAteAmanha } from "@/lib/dex-do-dia/historico";
import { diaCurto } from "@/lib/liga/modo";
import { novaSemente } from "@/lib/liga/aleatorio";
import type { PokemonLiga } from "@/lib/liga/dados";
import { registrarDuelo } from "@/lib/duelo/api";
import { salvarDueloDoDia, useDueloDoDia } from "@/lib/duelo/historico";
import {
  carta,
  escolherStat,
  jogadaDoRival,
  NIVEIS,
  type NivelRival,
  novaPartida,
  type Partida,
  proximaRodada,
  RODADAS,
  sementeDoDia,
  STATS,
  STATS_LONGOS,
  textoDeCompartilhar,
  TURBO,
  type Truque,
  usarTruque,
  valorSeu,
  vencedor,
} from "@/lib/duelo/regras";

type Modo = "dia" | "livre";
type Conta = { estado: "nada" } | { estado: "salvando" } | { estado: "ok"; xp: number; registrado: boolean } | { estado: "erro" };

const CORES_STAT = ["#3fae5a", "#e0703a", "#c99a10", "#4f86e0", "#8e6fe0", "#e0588a"];
const nomeLegivel = (nome: string) => nome.split("-").map((p) => p[0].toUpperCase() + p.slice(1)).join(" ");

export default function Duelo() {
  const logado = useLogado();
  const dados = useDueloDoDia();
  const [modo, setModo] = useState<Modo>("dia");
  const [nivel, setNivel] = useState<NivelRival>("normal");
  const [livre, setLivre] = useState<Partida | null>(null);
  const [conta, setConta] = useState<Conta>({ estado: "nada" });
  const [copiado, setCopiado] = useState(false);
  const enviada = useRef<string | null>(null);

  const hoje = dados?.hoje ?? null;
  const partidaDoDia = dados && hoje ? dados.partida ?? novaPartida(sementeDoDia(hoje), "normal") : null;
  const partida = modo === "dia" ? partidaDoDia : livre;

  function atualizar(p: Partida) {
    if (modo === "dia" && hoje) salvarDueloDoDia(hoje, p);
    else setLivre(p);
    if (p.fase === "fim") enviar(p);
  }

  function enviar(p: Partida) {
    const chave = `${modo}:${p.semente}`;
    if (!logado || enviada.current === chave) return;
    enviada.current = chave;
    setConta({ estado: "salvando" });
    registrarDuelo({
      modo,
      dia: modo === "dia" ? hoje ?? undefined : undefined,
      nivel: p.nivel,
      venceu: vencedor(p) === "voce",
      cartas: p.voce.length,
      rodadas: p.rodada,
      usou_truques: p.usouTruque,
    })
      .then((r) => {
        setConta({ estado: "ok", xp: r.xp_ganho, registrado: r.registrado });
        if (r.xp_ganho) checarConquistas();
      })
      .catch(() => setConta({ estado: "erro" }));
  }

  // Vez do rival: ele "pensa" um pouco e escolhe
  useEffect(() => {
    if (!partida || partida.fase !== "escolher" || partida.vez !== "rival") return;
    const t = setTimeout(() => atualizar(jogadaDoRival(partida)), 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida]);

  function trocarModo(m: Modo) {
    setModo(m);
    setConta({ estado: "nada" });
  }

  function novoLivre(n: NivelRival) {
    setNivel(n);
    setConta({ estado: "nada" });
    setLivre(novaPartida(novaSemente(), n));
  }

  async function compartilhar(p: Partida) {
    const texto = `${textoDeCompartilhar(p, modo === "dia" ? hoje : null)}\n${window.location.origin}/jogos/duelo`;
    try {
      if (navigator.share) await navigator.share({ text: texto });
      else {
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 2000);
      }
    } catch {
      // A pessoa fechou a janela de compartilhar
    }
  }

  if (!dados || !hoje) return <p className="py-20 text-center text-tinta-suave">Carregando o Duelo de stats…</p>;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link href="/jogos" className="flex items-center gap-1 text-sm font-semibold text-tinta-suave hover:text-tinta">
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M10 3 L5 8 L10 13" />
          </svg>
          Jogos
        </Link>
        <span className="text-sm text-tinta-suave">Hoje, {diaCurto(hoje)}</span>
      </div>
      <h1 className="-mt-2 font-display text-4xl font-bold tracking-tight text-tinta">Duelo de stats</h1>

      <div role="tablist" aria-label="Modo" className="grid grid-cols-2 gap-1 rounded-2xl bg-tela-funda p-1">
        {(
          [
            ["dia", "Duelo do Dia"],
            ["livre", "Duelo livre"],
          ] as const
        ).map(([m, nome]) => (
          <button
            key={m}
            role="tab"
            aria-selected={modo === m}
            onClick={() => trocarModo(m)}
            className={`rounded-xl py-2 font-display font-semibold ${modo === m ? "bg-painel text-tinta shadow-sm" : "text-tinta-suave hover:text-tinta"}`}
          >
            {nome}
          </button>
        ))}
      </div>

      {modo === "livre" && !livre ? (
        <EscolherNivel nivel={nivel} onJogar={novoLivre} />
      ) : partida ? (
        <Mesa
          partida={partida}
          onAtualizar={atualizar}
          rodape={
            partida.fase === "fim" ? (
              <Fim
                partida={partida}
                modo={modo}
                logado={logado}
                conta={conta}
                copiado={copiado}
                onCompartilhar={() => compartilhar(partida)}
                onDeNovo={() => (modo === "livre" ? novoLivre(partida.nivel) : trocarModo("livre"))}
                onTentarSalvar={() => {
                  enviada.current = null;
                  enviar(partida);
                }}
              />
            ) : null
          }
        />
      ) : null}

      <p className="border-t-2 border-tela-funda pt-3 text-sm text-tinta-suave">
        <strong className="text-tinta">Como jogar:</strong> cada um começa com 10 cartas. Quem está na vez escolhe um stat da própria
        carta, e o maior valor leva as duas para o fim do monte. Empate deixa as cartas na mesa para quem vencer a próxima. A carta
        do rival fica virada, mas os tipos aparecem. Você tem três truques, um uso cada: <strong className="text-tinta">Espiar</strong>{" "}
        mostra um stat dele, <strong className="text-tinta">Trocar</strong> manda sua carta para o fim do monte e{" "}
        <strong className="text-tinta">Turbo</strong> faz o stat valer 1,5×. Ganha quem tiver mais cartas no fim de {RODADAS} rodadas
        (ou ficar com todas antes). O Duelo do Dia é igual para todo mundo e vale uma partida por dia.
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function EscolherNivel({ nivel, onJogar }: { nivel: NivelRival; onJogar: (n: NivelRival) => void }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-painel p-5">
      <h2 className="font-display text-xl font-semibold text-tinta">Escolha o rival</h2>
      <p className="-mt-2 text-sm text-tinta-suave">Baralho novo a cada partida. As 5 primeiras vitórias do dia dão XP (o Difícil vale mais).</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {NIVEIS.map((n) => (
          <button
            key={n.nivel}
            onClick={() => onJogar(n.nivel)}
            className={`flex flex-col items-start rounded-xl border-2 px-4 py-3 text-left hover:border-tinta ${n.nivel === nivel ? "border-tinta/50" : "border-tinta/15"}`}
          >
            <span className="font-display text-lg font-bold text-tinta">{n.nome}</span>
            <span className="text-sm text-tinta-suave">{n.detalhe}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- */

function Mesa({ partida: p, onAtualizar, rodape }: { partida: Partida; onAtualizar: (p: Partida) => void; rodape: React.ReactNode }) {
  const minha = p.voce[0] ? carta(p.voce[0]) : null;
  const dele = p.rival[0] ? carta(p.rival[0]) : null;
  const minhaVez = p.fase === "escolher" && p.vez === "voce";
  const revelado = p.fase === "revelado";
  const total = p.voce.length + p.rival.length;

  let aviso = "";
  if (revelado && minha && dele && p.stat !== null) {
    const a = valorSeu(p, p.stat), b = dele.stats[p.stat];
    aviso =
      p.resultado === "empate"
        ? `Empate em ${STATS_LONGOS[p.stat]}! As cartas ficam na mesa.`
        : p.resultado === "voce"
          ? `Você venceu e leva ${2 + p.mesa.length} cartas.`
          : `O rival venceu essa: ${b} contra ${a}.`;
  } else if (p.fase === "escolher") {
    aviso = minhaVez ? `Rodada ${p.rodada} de ${RODADAS} · sua vez: escolha um stat` : `Rodada ${p.rodada} de ${RODADAS} · o rival está escolhendo…`;
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <Monte cor="bg-lente" n={p.voce.length} rotulo="suas cartas" />
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#7c4dcc]" aria-hidden>
          <div className="h-full bg-lente transition-[width] duration-500" style={{ width: `${(100 * p.voce.length) / Math.max(1, total)}%` }} />
        </div>
        <Monte cor="bg-[#7c4dcc]" n={p.rival.length} rotulo="do rival" />
      </div>

      <p className="min-h-6 text-center font-semibold text-tinta" role="status">
        {aviso}
        {revelado && p.resultado === "voce" && p.sequencia >= 2 && (
          <span className="ml-2 rounded-full bg-[#ffd84a] px-2.5 py-0.5 text-sm text-[#3a2a00]">{p.sequencia} seguidas</span>
        )}
      </p>

      {revelado && minha && dele && p.stat !== null && <Comparacao partida={p} minha={minha} dele={dele} />}

      {p.fase !== "fim" && minha && dele && (
        <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-5">
          <Carta
            pokemon={minha}
            dono="voce"
            stat={p.stat}
            venceu={p.resultado === "voce"}
            onEscolher={minhaVez ? (i) => onAtualizar(escolherStat(p, i)) : undefined}
          />
          {revelado ? (
            <Carta key={`rev-${p.rodada}`} pokemon={dele} dono="rival" stat={p.stat} venceu={p.resultado === "rival"} />
          ) : (
            <Verso pokemon={dele} espiado={p.espiado} />
          )}
        </div>
      )}
      {p.mesa.length > 0 && p.fase !== "fim" && (
        <p className="-mt-1 text-center text-sm text-tinta-suave">{p.mesa.length} cartas na mesa, para quem vencer a próxima</p>
      )}

      {p.fase !== "fim" && (
        <div role="group" aria-label="Truques" className="grid grid-cols-3 gap-2">
          {(
            [
              ["espiar", "Espiar", "Mostra um stat do rival"],
              ["trocar", "Trocar", "Sua carta vai pro fim"],
              ["turbo", "Turbo", `O stat vale ${String(TURBO).replace(".", ",")}×`],
            ] as [Truque, string, string][]
          ).map(([id, nome, texto]) => {
            const ligado = id === "turbo" && p.turbo;
            const pode = minhaVez && p.truques[id] && !(id === "trocar" && p.voce.length < 2);
            return (
              <button
                key={id}
                disabled={!pode}
                onClick={() => onAtualizar(usarTruque(p, id))}
                className={`flex min-h-14 flex-col items-start rounded-xl border-2 bg-painel px-3 py-2 text-left disabled:cursor-default disabled:opacity-45 ${
                  ligado ? "border-[#e0a400] bg-[#ffd84a]/30" : "border-tinta/15 enabled:hover:border-lente"
                }`}
              >
                <span className="font-display font-bold text-tinta">
                  {nome}
                  {ligado ? " · ligado" : !p.truques[id] ? " · usado" : ""}
                </span>
                <span className="text-xs leading-tight text-tinta-suave">{texto}</span>
              </button>
            );
          })}
        </div>
      )}

      {revelado && (
        <div className="flex justify-center">
          <button
            autoFocus
            onClick={() => onAtualizar(proximaRodada(p))}
            className="rounded-xl bg-casco px-6 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] active:translate-y-1 active:shadow-none"
          >
            Próxima rodada
          </button>
        </div>
      )}
      {rodape}
    </>
  );
}

function Monte({ cor, n, rotulo }: { cor: string; n: number; rotulo: string }) {
  return (
    <span className="flex items-center gap-2 rounded-xl bg-painel py-1.5 pl-2 pr-3">
      <span className={`h-7 w-5 rounded ${cor}`} aria-hidden />
      <span className="leading-none">
        <span className="block font-display text-xl font-bold text-tinta">{n}</span>
        <span className="text-[11px] text-tinta-suave">{rotulo}</span>
      </span>
    </span>
  );
}

function Tipos({ tipos, grande = false }: { tipos: string[]; grande?: boolean }) {
  return (
    <span className="flex flex-wrap gap-1">
      {tipos.map((t) => (
        <span
          key={t}
          className={`rounded-full font-bold ${grande ? "px-3 py-0.5 text-sm ring-2 ring-white/40" : "px-2 py-px text-xs"}`}
          style={{ background: corDoTipo(t), color: corDoTextoSobreTipo(t) }}
        >
          {nomeDoTipo(t)}
        </span>
      ))}
    </span>
  );
}

function Carta({
  pokemon: p,
  dono,
  stat,
  venceu,
  onEscolher,
}: {
  pokemon: PokemonLiga;
  dono: "voce" | "rival";
  stat: number | null;
  venceu: boolean;
  onEscolher?: (stat: number) => void;
}) {
  const cor1 = corDoTipo(p.tipos[0]), cor2 = corDoTipo(p.tipos[1] ?? p.tipos[0]);
  return (
    <article
      className={`relative flex flex-col gap-2 rounded-3xl bg-painel p-2.5 ring-[3px] sm:p-3 ${dono === "voce" ? "ring-lente" : "ring-[#7c4dcc] motion-safe:animate-[vira_0.35s_ease-out]"} ${
        venceu ? "motion-safe:animate-[brilha_1.1s_ease-out]" : ""
      }`}
    >
      <span className={`absolute -top-3 left-4 z-10 rounded-full px-2.5 py-0.5 text-xs font-bold text-white ${dono === "voce" ? "bg-lente" : "bg-[#7c4dcc]"}`}>
        {dono === "voce" ? "Sua carta" : "Carta do rival"}
      </span>
      <div className="relative flex justify-center rounded-2xl py-1" style={{ background: `linear-gradient(135deg, ${cor1}, ${cor2})` }}>
        <span className="absolute left-2.5 top-1.5 text-xs font-semibold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.4)]">Nº {p.id}</span>
        {p.lendario && <span className="absolute right-2 top-1.5 rounded-full bg-[#ffd84a] px-2 text-[11px] font-bold text-[#3a2a00]">Lendário</span>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sprite(p.id)} alt="" className="size-24 object-contain [image-rendering:pixelated] sm:size-32" />
      </div>
      <h2 className="truncate font-display text-lg font-bold leading-tight text-tinta sm:text-2xl">{nomeLegivel(p.nome)}</h2>
      <Tipos tipos={p.tipos} />
      <ul className="flex flex-col gap-1">
        {p.stats.map((v, i) => {
          const escolhido = stat === i;
          const conteudo = (
            <>
              <span className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-tinta sm:text-[13px]">
                {STATS[i]}
                <span className="h-1.5 overflow-hidden rounded-full bg-tinta/10">
                  <span className="block h-full rounded-full" style={{ width: `${Math.min(100, v / 1.8)}%`, background: CORES_STAT[i] }} />
                </span>
              </span>
              <span className={`text-right font-display text-base font-bold sm:text-lg ${escolhido && venceu ? "text-emerald-600 dark:text-emerald-400" : "text-tinta"}`}>{v}</span>
            </>
          );
          const classes = `grid min-h-10 w-full grid-cols-[minmax(0,1fr)_2.4em] items-center gap-1.5 rounded-xl border-2 px-2 py-1 text-left ${
            escolhido ? "border-tinta bg-lente/15" : "border-transparent bg-tela"
          }`;
          return (
            <li key={i}>
              {onEscolher ? (
                <button onClick={() => onEscolher(i)} aria-label={`Escolher ${STATS_LONGOS[i]}: ${v}`} className={`${classes} hover:border-lente`}>
                  {conteudo}
                </button>
              ) : (
                <div className={classes}>{conteudo}</div>
              )}
            </li>
          );
        })}
      </ul>
    </article>
  );
}

function Verso({ pokemon: p, espiado }: { pokemon: PokemonLiga; espiado: number | null }) {
  return (
    <div
      aria-label={`Carta do rival, virada: tipo ${p.tipos.map(nomeDoTipo).join(" e ")}`}
      className="relative flex min-h-80 flex-col items-center justify-center gap-4 rounded-3xl p-4 ring-[3px] ring-[#7c4dcc] [background:repeating-linear-gradient(135deg,#7c4dcc_0_14px,#6540ad_14px_28px)]"
    >
      <span className="absolute -top-3 left-4 rounded-full bg-[#7c4dcc] px-2.5 py-0.5 text-xs font-bold text-white">Carta do rival</span>
      <span
        aria-hidden
        className="aspect-square w-2/5 max-w-36 rounded-full border-[6px] border-white shadow-[0_0_0_4px_rgb(0_0_0/0.2)] [background:radial-gradient(circle_at_35%_35%,#e5dcff_0_12%,#b59bff_13%_58%,#6a43c9_59%)]"
      />
      <Tipos tipos={p.tipos} grande />
      {espiado !== null && (
        <span className="rounded-xl bg-white px-3 py-1.5 text-center text-sm font-bold text-[#2a1a52]">
          {STATS_LONGOS[espiado]}: {p.stats[espiado]}
        </span>
      )}
      {p.lendario && <span className="text-center text-sm font-semibold text-white">Cuidado: é lendário</span>}
    </div>
  );
}

function Comparacao({ partida: p, minha, dele }: { partida: Partida; minha: PokemonLiga; dele: PokemonLiga }) {
  const stat = p.stat!;
  const a = valorSeu(p, stat), b = dele.stats[stat], max = Math.max(a, b, 1);
  const linha = (nome: string, v: number, cor: string, venceu: boolean) => (
    <div className="grid grid-cols-[6em_minmax(0,1fr)_3em] items-center gap-2 text-sm font-semibold text-tinta">
      <span className="truncate">{nome}</span>
      <span className="h-4 overflow-hidden rounded-full bg-tinta/10">
        <span className="block h-full rounded-full motion-safe:animate-[cresce_0.7s_cubic-bezier(.2,.8,.2,1)]" style={{ width: `${(100 * v) / max}%`, background: cor }} />
      </span>
      <span className={`text-right font-display text-xl font-bold ${venceu ? "text-emerald-600 dark:text-emerald-400" : ""}`}>{v}</span>
    </div>
  );
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-painel px-4 py-3" aria-hidden>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-display text-lg font-bold text-tinta">{STATS_LONGOS[stat]}</span>
        {p.turbo && (
          <span className="text-xs font-semibold text-tinta-suave">
            Turbo: {minha.stats[stat]} × {String(TURBO).replace(".", ",")}
          </span>
        )}
      </div>
      {linha(nomeLegivel(minha.nome), a, "var(--color-lente)", p.resultado === "voce")}
      {linha(nomeLegivel(dele.nome), b, "#7c4dcc", p.resultado === "rival")}
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Fim({
  partida: p,
  modo,
  logado,
  conta,
  copiado,
  onCompartilhar,
  onDeNovo,
  onTentarSalvar,
}: {
  partida: Partida;
  modo: Modo;
  logado: boolean;
  conta: Conta;
  copiado: boolean;
  onCompartilhar: () => void;
  onDeNovo: () => void;
  onTentarSalvar: () => void;
}) {
  const v = vencedor(p);
  const titulo = v === "voce" ? "Você venceu o duelo!" : v === "rival" ? "O rival venceu" : "Empate";
  const resumo = !p.rival.length
    ? `Ficou com o baralho inteiro em ${p.rodada} rodadas.`
    : !p.voce.length
      ? "Ele ficou com todas as cartas."
      : `Depois de ${p.rodada} rodadas: ${p.voce.length} cartas suas contra ${p.rival.length} do rival.`;
  return (
    <section className="flex flex-col items-center gap-3 rounded-2xl bg-painel p-5 text-center" aria-live="polite">
      <h2 className="font-display text-3xl font-bold text-tinta">{titulo}</h2>
      <p className="-mt-1 text-tinta-suave">
        {resumo} Maior sequência: {p.melhorSequencia}.
      </p>
      {!logado ? (
        <p className="text-sm text-tinta-suave">
          <a href={getGoogleLoginUrl()} className="font-semibold text-tinta underline">Entre com sua conta</a> para ganhar XP e aparecer no placar.
        </p>
      ) : conta.estado === "salvando" ? (
        <p className="text-sm text-tinta-suave">Salvando o resultado…</p>
      ) : conta.estado === "erro" ? (
        <p className="text-sm text-alerta">
          Não deu pra salvar agora. <button onClick={onTentarSalvar} className="font-semibold underline">Tentar de novo</button>
        </p>
      ) : conta.estado === "ok" && conta.xp > 0 ? (
        <p className="text-sm font-semibold text-tinta">+{conta.xp} XP</p>
      ) : conta.estado === "ok" && v === "voce" && modo === "livre" ? (
        <p className="text-sm text-tinta-suave">As 5 vitórias livres de hoje que dão XP já foram.</p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-2">
        <button
          onClick={onDeNovo}
          className="rounded-xl bg-casco px-5 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] active:translate-y-1 active:shadow-none"
        >
          {modo === "livre" ? "Jogar de novo" : "Jogar o Duelo livre"}
        </button>
        <button onClick={onCompartilhar} className="rounded-xl border-2 border-tinta px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tinta/5">
          {copiado ? "Copiado!" : "Compartilhar"}
        </button>
        {modo === "dia" && (
          <Link href="/jogos/placar?jogo=duelo" className="rounded-xl border-2 border-tinta px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tinta/5">
            Placar de hoje
          </Link>
        )}
      </div>
      {modo === "dia" && <p className="text-xs text-tinta-suave">Novo Duelo do Dia em {tempoAteAmanha()}.</p>}
    </section>
  );
}
