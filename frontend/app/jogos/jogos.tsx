"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLogado } from "@/lib/use-logado";
import { obterResumoDex, type ResumoDex } from "@/lib/dex-do-dia/api";
import { sequenciaDeDias, useDexDoDia } from "@/lib/dex-do-dia/historico";
import { MODOS, NOME_DO_MODO } from "@/lib/dex-do-dia/regras";
import { useGradeDeHoje } from "@/lib/grade/historico";
import { obterRecordes } from "@/lib/maior-menor/api";
import { useDueloDoDia } from "@/lib/duelo/historico";
import { useMasmorraDeHoje } from "@/lib/masmorra/historico";
import { juntarRecordes, useRecordes } from "@/lib/maior-menor/historico";
import { useLigaDeHoje } from "@/lib/liga/historico";
import { ESTAGIOS } from "@/lib/liga/liga";
import { diaCurto } from "@/lib/liga/modo";

function sprite(id: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

export function Chama({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="M8 1.5 C10 4.5 12.5 6 12.5 9.5 A4.5 4.5 0 0 1 3.5 9.5 C3.5 7.5 5 6.5 5.5 4.5 C6.5 6 7.5 6 8 1.5 Z" />
    </svg>
  );
}

/** Resumo do servidor (sequência e acertos de hoje), só pra quem está logado. */
export function useResumoDex(logado: boolean): ResumoDex | null {
  const [resumo, setResumo] = useState<ResumoDex | null>(null);
  useEffect(() => {
    if (!logado) return;
    let cancelado = false;
    obterResumoDex()
      .then((r) => {
        if (!cancelado) setResumo(r);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [logado]);
  return logado ? resumo : null;
}

export default function Jogos() {
  const logado = useLogado();
  const dex = useDexDoDia();
  const resumo = useResumoDex(logado);
  const liga = useLigaDeHoje();
  const grade = useGradeDeHoje();
  const recordes = useRecordes();
  const duelo = useDueloDoDia();
  const textoDuelo = !duelo?.partida
    ? "Duelo do Dia: ainda não jogou"
    : duelo.partida.fase === "fim"
      ? `Duelo do Dia: ${duelo.partida.voce.length > duelo.partida.rival.length ? "venceu" : duelo.partida.voce.length < duelo.partida.rival.length ? "perdeu" : "empatou"}`
      : `Duelo do Dia: rodada ${duelo.partida.rodada}`;
  const recordeMaiorMenor = Math.max(0, ...Object.values(recordes).map(Number));
  const masmorra = useMasmorraDeHoje();
  const textoMasmorra = !masmorra
    ? ""
    : masmorra.andar !== null
      ? masmorra.venceu
        ? "Masmorra do Dia: você conquistou os 10 andares!"
        : `Masmorra do Dia: chegou no andar ${masmorra.andar}`
      : masmorra.emAndamento
        ? `Masmorra do Dia: você está no andar ${masmorra.emAndamento}`
        : "Masmorra do Dia: ainda não desceu hoje";
  useEffect(() => {
    if (logado) obterRecordes().then(juntarRecordes).catch(() => {});
  }, [logado]);

  const hoje = dex?.hoje ?? null;
  const deHoje = hoje ? dex?.historico[hoje] ?? {} : {};
  const sequencia = Math.max(
    hoje && dex ? sequenciaDeDias(dex.historico, hoje) : 0,
    resumo && resumo.hoje === hoje ? resumo.sequencia : 0
  );

  function situacao(modo: (typeof MODOS)[number]) {
    const local = deHoje[modo];
    const daConta = resumo?.hoje === hoje ? resumo?.acertos_de_hoje[modo] : undefined;
    if (local?.acertou) return `Acertou em ${local.palpites.length}`;
    if (daConta) return `Acertou em ${daConta}`;
    if (local && local.palpites.length > 0) return `${local.palpites.length} palpite${local.palpites.length > 1 ? "s" : ""}`;
    return "Ainda não jogou";
  }

  const ligaDeHoje = liga?.resultado;
  const textoLiga = !liga
    ? ""
    : ligaDeHoje
      ? ligaDeHoje.vitorias >= ESTAGIOS.length
        ? "Liga do Dia: você foi campeão!"
        : `Liga do Dia: parou ${ESTAGIOS[ligaDeHoje.vitorias].titulo === "Elite dos Quatro" ? "na" : "no"} ${ESTAGIOS[ligaDeHoje.vitorias].titulo}`
      : "A Liga do Dia de hoje está esperando você.";

  const textoGrade = !grade
    ? ""
    : grade.partida.terminou
      ? `Hoje: ${grade.partida.respostas.filter(Boolean).length} de 9`
      : grade.partida.palpites > 0
        ? `${9 - grade.partida.palpites} palpites restantes`
        : "Ainda não jogou";

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <header>
        <h1 className="font-display text-4xl font-bold tracking-tight text-tinta">Jogos</h1>
        <p className="mt-1 text-tinta-suave">Desafios novos todo dia, à meia-noite (horário de Brasília).</p>
      </header>

      <Link
        href="/jogos/placar"
        className="flex items-center justify-between gap-3 rounded-2xl bg-tinta px-5 py-4 text-tela transition-opacity hover:opacity-90"
      >
        <span>
          <span className="block font-display text-lg font-semibold">Placar de hoje</span>
          <span className="block text-sm opacity-80">Compare seus resultados com amigos e com todo mundo.</span>
        </span>
        <span aria-hidden className="text-2xl">›</span>
      </Link>

      {/* Dex do Dia */}
      <Link
        href="/jogos/dex-do-dia"
        className="group flex flex-col gap-4 rounded-2xl border-2 border-tinta/10 bg-painel p-5 transition-colors hover:border-tinta"
      >
        <div className="flex items-center gap-4">
          <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-[#2B3A44] sm:size-24">
            {/* Silhueta de um Pokémon qualquer só pra ilustrar (não é o do dia) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/94.png"
              alt=""
              className="size-16 object-contain brightness-0 sm:size-20"
            />
          </div>
          <div className="min-w-0">
            <p className="text-sm text-tinta-suave">{hoje ? `Hoje · ${diaCurto(hoje)}` : "Hoje"}</p>
            <h2 className="font-display text-2xl font-bold text-tinta">Dex do Dia</h2>
            <p className="text-sm text-tinta-suave">Descubra o Pokémon de hoje pelas pistas ou pela sombra.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {MODOS.map((m) => (
            <div key={m} className="rounded-xl bg-tela px-3 py-2">
              <p className="text-xs text-tinta-suave">{NOME_DO_MODO[m]}</p>
              <p className="text-sm font-semibold text-tinta">{hoje ? situacao(m) : "…"}</p>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-[#B7791F] dark:text-[#FFD27A]">
            {sequencia > 0 && (
              <>
                <Chama />
                Sequência de {sequencia} {sequencia === 1 ? "dia" : "dias"}
              </>
            )}
          </span>
          <span className="rounded-xl bg-casco px-5 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]">
            Jogar
          </span>
        </div>
      </Link>

      {/* Grade do Dia */}
      <Link
        href="/jogos/grade"
        className="flex flex-col gap-4 rounded-2xl border-2 border-tinta/10 bg-painel p-5 transition-colors hover:border-tinta"
      >
        <div className="flex items-center gap-4">
          <div className="grid size-20 shrink-0 grid-cols-3 gap-1 rounded-2xl bg-[#1F3B33] p-2 sm:size-24" aria-hidden>
            {[1, 0, 4, 0, 25, 0, 7, 0, 133].map((id, i) => (
              <span key={i} className={`flex items-center justify-center rounded-[5px] ${id ? "bg-emerald-400/25" : "bg-white/10"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {id ? <img src={sprite(id)} alt="" className="size-full object-contain [image-rendering:pixelated]" /> : null}
              </span>
            ))}
          </div>
          <div className="min-w-0">
            <p className="text-sm text-tinta-suave">{hoje ? `Hoje · ${diaCurto(hoje)}` : "Hoje"}</p>
            <h2 className="font-display text-2xl font-bold text-tinta">Grade do Dia</h2>
            <p className="text-sm text-tinta-suave">Em cada casa, um Pokémon que cumpra a regra da linha e a da coluna.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-tinta-suave">{textoGrade}</span>
          <span className="shrink-0 rounded-xl bg-casco px-5 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]">
            Jogar
          </span>
        </div>
      </Link>

      {/* Maior ou Menor */}
      <Link
        href="/jogos/maior-ou-menor"
        className="flex flex-col gap-4 rounded-2xl border-2 border-tinta/10 bg-painel p-5 transition-colors hover:border-tinta"
      >
        <div className="flex items-center gap-4">
          <div className="relative flex size-20 shrink-0 items-center justify-center rounded-2xl bg-[#3B2A44] sm:size-24" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sprite(143)} alt="" className="absolute bottom-1 left-0 size-12 object-contain [image-rendering:pixelated] sm:size-14" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sprite(25)} alt="" className="absolute right-0 top-1 size-10 object-contain [image-rendering:pixelated] sm:size-12" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold text-tinta">Maior ou Menor</h2>
            <p className="text-sm text-tinta-suave">Qual é mais pesado, mais alto, mais rápido ou mais forte? Quantos você acerta seguidos?</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-tinta-suave">{recordeMaiorMenor ? `Seu recorde: ${recordeMaiorMenor}` : "Sem limite de partidas"}</span>
          <span className="shrink-0 rounded-xl border-2 border-tinta px-4 py-2 font-display font-semibold text-tinta">Jogar</span>
        </div>
      </Link>

      {/* Masmorra */}
      <Link
        href="/jogos/masmorra"
        className="flex flex-col gap-4 rounded-2xl border-2 border-tinta/10 bg-painel p-5 transition-colors hover:border-tinta"
      >
        <div className="flex items-center gap-4">
          <div
            className="flex size-20 shrink-0 items-end justify-center rounded-2xl pb-2 sm:size-24 [background:radial-gradient(circle_at_50%_62%,#ffb54766_0_18%,#2a2236_42%,#0d0b12_75%)]"
            aria-hidden
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sprite(41)} alt="" className="size-14 object-contain [image-rendering:pixelated] sm:size-16" />
          </div>
          <div className="min-w-0">
            <p className="text-sm text-tinta-suave">{hoje ? `Hoje · ${diaCurto(hoje)}` : "Hoje"}</p>
            <h2 className="font-display text-2xl font-bold text-tinta">Masmorra do Dia</h2>
            <p className="text-sm text-tinta-suave">Desça 10 andares no escuro, monte o time pelo caminho e enfrente os chefes.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-tinta-suave">{textoMasmorra}</span>
          <span className="shrink-0 rounded-xl bg-casco px-5 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]">Jogar</span>
        </div>
      </Link>

      {/* Duelo de stats */}
      <Link
        href="/jogos/duelo"
        className="flex flex-col gap-4 rounded-2xl border-2 border-tinta/10 bg-painel p-5 transition-colors hover:border-tinta"
      >
        <div className="flex items-center gap-4">
          <div className="relative size-20 shrink-0 sm:size-24" aria-hidden>
            <span className="absolute left-0 top-1 flex h-16 w-12 -rotate-6 items-center justify-center rounded-lg bg-[#2f6fdb] ring-2 ring-white sm:h-20 sm:w-14">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sprite(6)} alt="" className="size-12 object-contain [image-rendering:pixelated]" />
            </span>
            <span className="absolute right-0 top-2 h-16 w-12 rotate-6 rounded-lg ring-2 ring-white [background:repeating-linear-gradient(135deg,#7c4dcc_0_6px,#6540ad_6px_12px)] sm:h-20 sm:w-14" />
          </div>
          <div className="min-w-0">
            <p className="text-sm text-tinta-suave">{hoje ? `Hoje · ${diaCurto(hoje)}` : "Hoje"}</p>
            <h2 className="font-display text-2xl font-bold text-tinta">Duelo de stats</h2>
            <p className="text-sm text-tinta-suave">Um jogo de cartas: escolha o stat, e o maior leva as duas. Ganha quem ficar com o baralho.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-tinta-suave">{textoDuelo}</span>
          <span className="shrink-0 rounded-xl bg-casco px-5 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]">Jogar</span>
        </div>
      </Link>

      {/* Liga */}
      <Link
        href="/liga"
        className="flex flex-col gap-4 rounded-2xl border-2 border-tinta/10 bg-painel p-5 transition-colors hover:border-tinta"
      >
        <div className="flex items-center gap-4">
          <div className="flex size-20 shrink-0 items-end justify-center rounded-2xl bg-[#3A3B2C] pb-3 sm:size-24">
            {[149, 248].map((id) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={id} src={sprite(id)} alt="" className="size-10 object-contain [image-rendering:pixelated] sm:size-12" />
            ))}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold text-tinta">Liga</h2>
            <p className="text-sm text-tinta-suave">Monte um time na sorte e enfrente 5 adversários até o Campeão.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-tinta-suave">{textoLiga}</span>
          <span className="shrink-0 rounded-xl border-2 border-tinta px-4 py-2 font-display font-semibold text-tinta">
            Abrir a Liga
          </span>
        </div>
      </Link>
    </div>
  );
}
