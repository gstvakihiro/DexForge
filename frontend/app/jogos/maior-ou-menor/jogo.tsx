"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { getGoogleLoginUrl } from "@/lib/auth";
import { checarConquistas } from "@/lib/dashboard";
import { useLogado } from "@/lib/use-logado";
import { corDoTextoSobreTipo, corDoTipo, nomeDoTipo } from "@/lib/pokemon";
import { sprite } from "@/lib/dex-do-dia/dados";
import { nomeLegivel, pokemonDaGrade, type PokemonGrade } from "@/lib/grade/regras";
import { obterRecordes, registrarPartida } from "@/lib/maior-menor/api";
import { juntarRecordes, useRecordes } from "@/lib/maior-menor/historico";
import {
  acertou,
  ATRIBUTOS,
  atributoDa,
  type ModoMaiorMenor,
  MODOS,
  type Palpite,
  primeiraRodada,
  proximoDesafiante,
  type Rodada,
  textoDeCompartilhar,
} from "@/lib/maior-menor/regras";

type Fase = "pergunta" | "certo" | "errado";
type Partida = { modo: ModoMaiorMenor; rodada: Rodada; sequencia: number; sairam: number[]; fase: Fase; recordeAntes: number };
type Conta = { estado: "nada" } | { estado: "salvando" } | { estado: "ok"; xp: number; novo: boolean } | { estado: "erro" };

const sorte = Math.random;
/** recordeAntes: o recorde do modo quando a partida começou (pra saber se bateu). */
const novaPartida = (modo: ModoMaiorMenor, recordeAntes: number): Partida => ({ modo, rodada: primeiraRodada(modo, sorte), sequencia: 0, sairam: [], fase: "pergunta", recordeAntes });
const nada = () => () => {};

export default function MaiorOuMenor() {
  // A partida é sorteada no navegador: no servidor, mostramos só o "carregando"
  const montado = useSyncExternalStore(nada, () => true, () => false);
  if (!montado) return <p className="py-20 text-center text-tinta-suave">Carregando o Maior ou Menor…</p>;
  return <Jogo />;
}

function Jogo() {
  const logado = useLogado();
  const recordes = useRecordes();
  const [partida, setPartida] = useState<Partida>(() => novaPartida("misto", recordes.misto ?? 0));
  const [conta, setConta] = useState<Conta>({ estado: "nada" });
  const [copiado, setCopiado] = useState(false);
  const proxima = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Traz os recordes da conta (de outros aparelhos) pra este navegador
  useEffect(() => {
    if (logado) obterRecordes().then(juntarRecordes).catch(() => {});
  }, [logado]);
  useEffect(() => () => {
    if (proxima.current) clearTimeout(proxima.current);
  }, []);

  const { modo, rodada, sequencia, fase } = partida;
  const conhecido = pokemonDaGrade(rodada.conhecido)!;
  const desafiante = pokemonDaGrade(rodada.desafiante)!;
  const recorde = Math.max(recordes[modo] ?? 0, sequencia);

  function trocarModo(m: ModoMaiorMenor) {
    if (proxima.current) clearTimeout(proxima.current);
    setConta({ estado: "nada" });
    setPartida(novaPartida(m, recordes[m] ?? 0));
  }

  const responder = useCallback(
    (palpite: Palpite) => {
      if (partida.fase !== "pergunta") return;
      const certo = acertou(conhecido, desafiante, rodada.atributo, palpite);
      if (certo) {
        const seq = partida.sequencia + 1;
        setPartida({ ...partida, sequencia: seq, fase: "certo" });
        if (seq > (recordes[modo] ?? 0)) juntarRecordes({ [modo]: seq });
        proxima.current = setTimeout(() => {
          const sairam = [...partida.sairam, conhecido.id];
          const atributo = atributoDa(modo, sorte);
          const novo = proximoDesafiante(desafiante, atributo, new Set([...sairam, desafiante.id]), sorte);
          setPartida({ ...partida, sequencia: seq, sairam, fase: "pergunta", rodada: { conhecido: desafiante.id, desafiante: novo.id, atributo } });
        }, 1300);
      } else {
        setPartida({ ...partida, fase: "errado" });
        if (logado && partida.sequencia > 0) {
          setConta({ estado: "salvando" });
          registrarPartida(modo, partida.sequencia)
            .then((r) => {
              juntarRecordes(r.recordes);
              setConta({ estado: "ok", xp: r.xp_ganho, novo: r.novo_recorde });
              if (r.novo_recorde) checarConquistas();
            })
            .catch(() => setConta({ estado: "erro" }));
        }
      }
    },
    [partida, conhecido, desafiante, rodada.atributo, modo, recordes, logado]
  );

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp") responder("mais");
      if (e.key === "ArrowDown") responder("menos");
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [responder]);

  async function compartilhar() {
    const texto = `${textoDeCompartilhar(modo, sequencia)}\n${window.location.origin}/jogos/maior-ou-menor`;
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

  const atributo = ATRIBUTOS[rodada.atributo];
  // Logado, quem diz se é recorde é a conta (o recorde pode ter vindo de outro aparelho)
  const novoRecordeLocal =
    fase === "errado" && sequencia > 0 && (logado ? conta.estado === "ok" && conta.novo : sequencia > partida.recordeAntes);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <Link href="/jogos" className="flex w-fit items-center gap-1 text-sm font-semibold text-tinta-suave hover:text-tinta">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M10 3 L5 8 L10 13" />
        </svg>
        Jogos
      </Link>

      <div className="-mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl font-bold tracking-tight text-tinta">Maior ou Menor</h1>
        <dl className="flex gap-5 font-display">
          <div className="flex flex-col items-end">
            <dd className="text-3xl font-bold leading-none text-tinta">{sequencia}</dd>
            <dt className="font-sans text-xs text-tinta-suave">sequência</dt>
          </div>
          <div className="flex flex-col items-end">
            <dd className="text-3xl font-bold leading-none text-tinta">{recorde}</dd>
            <dt className="font-sans text-xs text-tinta-suave">recorde</dt>
          </div>
        </dl>
      </div>

      <div role="group" aria-label="O que comparar" className="flex flex-wrap gap-2">
        {MODOS.map((m) => (
          <button
            key={m.modo}
            aria-pressed={m.modo === modo}
            onClick={() => trocarModo(m.modo)}
            className={`min-h-10 rounded-full border-2 px-4 text-sm font-semibold ${
              m.modo === modo ? "border-tinta bg-tinta text-tela" : "border-tinta/15 text-tinta-suave hover:border-tinta/40"
            }`}
          >
            {m.nome}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <Carta pokemon={conhecido} valor={atributo.mostrar(atributo.valor(conhecido))} rotulo={atributo.nome} />
        <span
          aria-hidden
          className="z-10 -my-6 flex size-12 items-center justify-center self-center justify-self-center rounded-full bg-casco font-display font-bold text-white shadow-[0_3px_0_0_var(--color-casco-escuro)] sm:my-0"
        >
          VS
        </span>
        <Carta
          key={desafiante.id}
          pokemon={desafiante}
          entrando
          destaque={fase === "certo" ? "certo" : fase === "errado" ? "errado" : null}
          valor={fase === "pergunta" ? null : atributo.mostrar(atributo.valor(desafiante))}
          numeroFinal={atributo.valor(desafiante)}
          mostrar={atributo.mostrar}
          rotulo={atributo.nome}
        >
          {fase === "pergunta" && (
            <>
              <p className="col-span-full mt-1 font-semibold text-tinta sm:text-center">{atributo.pergunta(nomeLegivel(conhecido))}</p>
              <div className="col-span-full flex gap-2 sm:mt-1 sm:w-full sm:flex-col">
                <button
                  onClick={() => responder("mais")}
                  className="min-h-13 flex-1 rounded-2xl bg-casco px-3 py-3 font-display text-lg font-bold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] active:translate-y-1 active:shadow-none"
                >
                  {atributo.mais}
                </button>
                <button
                  onClick={() => responder("menos")}
                  className="min-h-13 flex-1 rounded-2xl bg-tinta px-3 py-3 font-display text-lg font-bold text-tela shadow-[0_4px_0_0_rgb(0_0_0/0.35)] active:translate-y-1 active:shadow-none"
                >
                  {atributo.menos}
                </button>
              </div>
            </>
          )}
        </Carta>
      </div>

      <p className="min-h-6 text-center font-semibold text-tinta" role="status">
        {fase === "certo" &&
          (atributo.valor(desafiante) === atributo.valor(conhecido) ? "Empate! Conta como acerto." : "Acertou!")}
        {fase === "errado" && `${nomeLegivel(desafiante)} tem ${atributo.mostrar(atributo.valor(desafiante))}.`}
      </p>

      {fase === "errado" && (
        <section className="flex flex-col items-center gap-3 rounded-2xl bg-painel p-5 text-center" aria-live="polite">
          <h2 className="font-display text-3xl font-bold text-tinta">{sequencia === 0 ? "Não foi dessa vez" : `Sequência de ${sequencia}`}</h2>
          <p className="text-tinta-suave">
            {novoRecordeLocal ? "Novo recorde!" : `Seu recorde no modo ${MODOS.find((m) => m.modo === modo)!.nome} é ${recorde}.`}
          </p>
          {!logado ? (
            sequencia > 0 && (
              <p className="text-sm text-tinta-suave">
                <a href={getGoogleLoginUrl()} className="font-semibold text-tinta underline">Entre com sua conta</a> para guardar o recorde e ganhar XP.
              </p>
            )
          ) : conta.estado === "ok" && conta.xp > 0 ? (
            <p className="text-sm font-semibold text-tinta">+{conta.xp} XP pelo recorde novo</p>
          ) : conta.estado === "erro" ? (
            <p className="text-sm text-alerta">Não deu pra salvar o recorde agora.</p>
          ) : null}
          <div className="flex flex-wrap justify-center gap-2">
            <button
              autoFocus
              onClick={() => trocarModo(modo)}
              className="rounded-xl bg-casco px-5 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] active:translate-y-1 active:shadow-none"
            >
              Jogar de novo
            </button>
            {sequencia > 0 && (
              <button onClick={compartilhar} className="rounded-xl border-2 border-tinta px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tinta/5">
                {copiado ? "Copiado!" : "Compartilhar"}
              </button>
            )}
          </div>
        </section>
      )}

      <p className="border-t-2 border-tela-funda pt-3 text-sm text-tinta-suave">
        <strong className="text-tinta">Como jogar:</strong> o da esquerda mostra o número; diga se o outro tem mais ou menos.
        Empate conta como acerto, e o primeiro erro encerra a partida. No <strong className="text-tinta">Misto</strong>, o que se
        compara muda a cada rodada. No computador, dá para usar as setas ↑ e ↓. Cada ponto de recorde vale 5 XP.
      </p>
    </div>
  );
}

function Carta({
  pokemon,
  valor,
  rotulo,
  destaque = null,
  entrando = false,
  numeroFinal,
  mostrar,
  children,
}: {
  pokemon: PokemonGrade;
  valor: string | null;
  rotulo: string;
  destaque?: "certo" | "errado" | null;
  entrando?: boolean;
  numeroFinal?: number;
  mostrar?: (v: number) => string;
  children?: React.ReactNode;
}) {
  return (
    <article
      className={`grid grid-cols-[88px_minmax(0,1fr)] items-center gap-x-4 gap-y-1 rounded-3xl bg-painel p-4 shadow-[0_3px_0_0_rgb(0_0_0/0.06)] sm:flex sm:flex-col sm:text-center ${
        destaque === "certo" ? "ring-4 ring-emerald-500" : destaque === "errado" ? "ring-4 ring-casco" : ""
      } ${entrando ? "motion-safe:animate-[entra_0.35s_ease-out]" : ""}`}
    >
      <div className="row-span-3 flex justify-center sm:w-full sm:rounded-2xl sm:bg-tela sm:py-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sprite(pokemon.id)} alt="" className="size-22 object-contain [image-rendering:pixelated] sm:size-36" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-tinta-suave">Nº {pokemon.id}</p>
        <h2 className="truncate font-display text-xl font-bold text-tinta sm:text-2xl">{nomeLegivel(pokemon)}</h2>
        <div className="mt-0.5 flex flex-wrap gap-1 sm:justify-center">
          {pokemon.tipos.map((t) => (
            <span key={t} className="rounded-full px-2 py-px text-xs font-bold" style={{ background: corDoTipo(t), color: corDoTextoSobreTipo(t) }}>
              {nomeDoTipo(t)}
            </span>
          ))}
        </div>
      </div>
      {valor !== null && (
        <div className="sm:mt-2">
          {numeroFinal !== undefined && mostrar ? (
            <Contador ate={numeroFinal} mostrar={mostrar} />
          ) : (
            <p className="font-display text-3xl font-bold leading-none text-tinta sm:text-4xl">{valor}</p>
          )}
          <p className="text-sm text-tinta-suave">{rotulo}</p>
        </div>
      )}
      {children}
    </article>
  );
}

/** O número do desafiante sobe de 0 até o valor, rapidinho. */
function Contador({ ate, mostrar }: { ate: number; mostrar: (v: number) => string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const inicio = performance.now();
    let quadro = 0;
    const passo = (t: number) => {
      const k = reduzir ? 1 : Math.min(1, (t - inicio) / 600);
      setV(ate * (1 - (1 - k) ** 3));
      if (k < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [ate]);
  return <p className="font-display text-3xl font-bold leading-none text-tinta tabular-nums sm:text-4xl">{mostrar(v >= ate ? ate : v)}</p>;
}
