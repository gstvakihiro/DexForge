"use client";

import { useState } from "react";
import Link from "next/link";
import { getGoogleLoginUrl } from "@/lib/auth";
import { checarConquistas } from "@/lib/dashboard";
import { useLogado } from "@/lib/use-logado";
import { corDoTextoSobreTipo, corDoTipo, nomeDoTipo } from "@/lib/pokemon";
import { diaCurto } from "@/lib/liga/modo";
import { registrarAcerto } from "@/lib/dex-do-dia/api";
import { artwork, CORES, type EspecieDex, nomeLegivel, POR_ID, sprite, sugestoes } from "@/lib/dex-do-dia/dados";
import { type PartidaDex, salvarPartida, sequenciaDeDias, tempoAteAmanha, useDexDoDia } from "@/lib/dex-do-dia/historico";
import {
  comparar,
  ERROS_PARA_DICA,
  type ModoDex,
  MODOS,
  NOME_DO_MODO,
  pokemonDoDia,
  type Resultado,
  textoDeCompartilhar,
  xpDoAcerto,
  zoomDaSombra,
} from "@/lib/dex-do-dia/regras";
import { Chama, useResumoDex } from "../jogos";

const VAZIA: PartidaDex = { palpites: [], acertou: false };

type Salvo = { estado: "salvando" } | { estado: "salvo"; xp: number } | { estado: "ja-tinha" } | { estado: "erro" };

export default function DexDoDia({ modo }: { modo: ModoDex }) {
  const logado = useLogado();
  const dex = useDexDoDia();
  const resumo = useResumoDex(logado);
  const [salvo, setSalvo] = useState<Record<string, Salvo>>({});

  if (!dex) {
    return <p className="py-20 text-center text-tinta-suave">Carregando o Dex do Dia…</p>;
  }

  const { hoje, historico } = dex;
  const secreto = pokemonDoDia(hoje, modo);
  const partida = historico[hoje]?.[modo] ?? VAZIA;
  const outroModo = MODOS.find((m) => m !== modo)!;
  const outroFeito = historico[hoje]?.[outroModo]?.acertou || Boolean(resumo?.hoje === hoje && resumo.acertos_de_hoje[outroModo]);
  const sequencia = Math.max(sequenciaDeDias(historico, hoje), resumo?.hoje === hoje ? resumo.sequencia : 0);
  const chaveSalvo = `${hoje}:${modo}`;

  function chutar(p: EspecieDex) {
    if (partida.acertou || partida.palpites.includes(p.id)) return;
    const acertou = p.id === secreto.id;
    const palpites = [...partida.palpites, p.id];
    salvarPartida(hoje, modo, { palpites, acertou });
    if (!acertou || !logado) return;
    setSalvo((s) => ({ ...s, [chaveSalvo]: { estado: "salvando" } }));
    registrarAcerto({ dia: hoje, modo, tentativas: palpites.length, pokemon_id: p.id })
      .then((r) => {
        setSalvo((s) => ({
          ...s,
          [chaveSalvo]: r.registrado ? { estado: "salvo", xp: r.xp_ganho } : { estado: "ja-tinha" },
        }));
        checarConquistas();
      })
      .catch(() => setSalvo((s) => ({ ...s, [chaveSalvo]: { estado: "erro" } })));
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex items-center justify-between">
        <Link href="/jogos" className="flex items-center gap-1 text-sm font-semibold text-tinta-suave hover:text-tinta">
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M10 3 L5 8 L10 13" />
          </svg>
          Jogos
        </Link>
        <span className="text-sm text-tinta-suave">Hoje, {diaCurto(hoje)}</span>
      </div>
      <h1 className="-mt-2 font-display text-4xl font-bold tracking-tight text-tinta">Dex do Dia</h1>

      <nav aria-label="Modo" className="flex gap-1 rounded-2xl bg-tela-funda p-1">
        {MODOS.map((m) => (
          <Link
            key={m}
            href={m === "classico" ? "/jogos/dex-do-dia" : "/jogos/dex-do-dia?modo=sombra"}
            aria-current={m === modo ? "page" : undefined}
            className={`flex-1 rounded-xl py-2.5 text-center font-display font-semibold transition-colors ${
              m === modo ? "bg-painel text-tinta shadow-sm" : "text-tinta-suave hover:text-tinta"
            }`}
          >
            {NOME_DO_MODO[m]}
          </Link>
        ))}
      </nav>

      {partida.acertou ? (
        <Acerto
          modo={modo}
          secreto={secreto}
          tentativas={partida.palpites.length}
          hoje={hoje}
          palpites={partida.palpites}
          sequencia={sequencia}
          salvo={salvo[chaveSalvo]}
          logado={logado}
          outroModo={outroFeito ? null : outroModo}
        />
      ) : (
        <CampoDePalpite key={`${hoje}:${modo}`} excluir={new Set(partida.palpites)} onChutar={chutar} />
      )}

      {modo === "classico" ? (
        <GradeClassico secreto={secreto} palpites={partida.palpites} />
      ) : (
        <Sombra secreto={secreto} palpites={partida.palpites} acertou={partida.acertou} />
      )}

      {!partida.acertou && sequencia > 0 && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-[#B7791F] dark:text-[#FFD27A]">
          <Chama /> Sequência de {sequencia} {sequencia === 1 ? "dia" : "dias"}: acerte hoje pra continuar
        </p>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Campo de palpite com sugestões                                   */
/* ---------------------------------------------------------------- */

function CampoDePalpite({ excluir, onChutar }: { excluir: Set<number>; onChutar: (p: EspecieDex) => void }) {
  const [texto, setTexto] = useState("");
  const [destaque, setDestaque] = useState(0);
  const lista = sugestoes(texto, excluir);

  function escolher(p: EspecieDex | undefined) {
    if (!p) return;
    onChutar(p);
    setTexto("");
    setDestaque(0);
  }

  return (
    <form
      role="search"
      className="relative flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        escolher(lista[destaque]);
      }}
    >
      <label htmlFor="palpite" className="sr-only">
        Nome do Pokémon
      </label>
      <input
        id="palpite"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setDestaque(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setDestaque((d) => Math.min(d + 1, lista.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setDestaque((d) => Math.max(d - 1, 0));
          }
        }}
        placeholder="Digite o nome de um Pokémon"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        role="combobox"
        aria-expanded={lista.length > 0}
        aria-controls="sugestoes-palpite"
        aria-activedescendant={lista[destaque] ? `sugestao-${lista[destaque].id}` : undefined}
        className="min-w-0 flex-1 rounded-xl border-2 border-tinta bg-painel px-4 py-3 text-base text-tinta placeholder:text-tinta-suave/70 focus:outline-none focus-visible:border-lente"
      />
      <button
        type="submit"
        disabled={lista.length === 0}
        className="rounded-xl bg-casco px-5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none disabled:opacity-50"
      >
        Chutar
      </button>

      {lista.length > 0 && (
        <ul
          id="sugestoes-palpite"
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-xl bg-painel p-1 shadow-[0_12px_30px_rgb(0_0_0/0.3)] ring-1 ring-tinta/15 sm:right-24"
        >
          {lista.map((p, i) => (
            <li key={p.id} id={`sugestao-${p.id}`} role="option" aria-selected={i === destaque}>
              <button
                type="button"
                onClick={() => escolher(p)}
                onMouseEnter={() => setDestaque(i)}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-tinta ${i === destaque ? "bg-tela" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sprite(p.id)} alt="" className="size-9 object-contain [image-rendering:pixelated]" />
                <span className="font-semibold">{nomeLegivel(p)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

/* ---------------------------------------------------------------- */
/* Clássico                                                          */
/* ---------------------------------------------------------------- */

const ESTILO: Record<Resultado, string> = {
  igual: "bg-[#1F6B3A] text-[#DDF7E6]",
  parcial: "bg-[#7A5A0C] text-[#FFF0C2]",
  diferente: "bg-[#4E1C23] text-[#F5D3D8]",
  maior: "bg-[#4E1C23] text-[#F5D3D8]",
  menor: "bg-[#4E1C23] text-[#F5D3D8]",
};
const DESCRICAO: Record<Resultado, string> = {
  igual: "igual",
  parcial: "existe, mas na outra posição",
  diferente: "diferente",
  maior: "o secreto é maior",
  menor: "o secreto é menor",
};

function Icone({ r, className = "size-3" }: { r: Resultado; className?: string }) {
  const d = {
    igual: "M3 8.5 L6.5 12 L13 4.5",
    diferente: "M4 4 L12 12 M12 4 L4 12",
    parcial: "M2.5 6 H12.5 M10 3.5 L12.5 6 L10 8.5 M13.5 10 H3.5 M6 7.5 L3.5 10 L6 12.5",
    maior: "M8 13 V3 M4 7 L8 3 L12 7",
    menor: "M8 3 V13 M4 9 L8 13 L12 9",
  }[r];
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
// [no celular, no computador]: no celular as colunas são estreitas
const COLUNAS: [string, string][] = [
  ["Tipo 1", "Tipo 1"],
  ["Tipo 2", "Tipo 2"],
  ["Ger.", "Geração"],
  ["Cor", "Cor"],
  ["Estág.", "Estágio"],
  ["Alt. (m)", "Altura (m)"],
  ["Peso (kg)", "Peso (kg)"],
];

/** Nome curto do tipo pro celular (até 5 letras). */
function tipoCurto(tipo: string | undefined): string {
  if (!tipo) return "—";
  const nome = nomeDoTipo(tipo);
  return nome.length <= 5 ? nome : `${nome.slice(0, 4)}.`;
}

function Celula({
  r,
  rotulo,
  curto,
  titulo,
  cor,
}: {
  r: Resultado;
  rotulo?: string;
  /** Versão curta do rótulo, pro celular */
  curto?: string;
  titulo: string;
  cor?: string;
}) {
  return (
    <div
      className={`flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg px-0.5 sm:h-14 ${ESTILO[r]}`}
      title={`${titulo}: ${DESCRICAO[r]}`}
    >
      {cor ? (
        <span className="size-3.5 rounded-full ring-2 ring-current/70" style={{ backgroundColor: cor }} />
      ) : (
        <>
          <span className="w-full text-center text-[11px] font-semibold leading-tight sm:hidden">{curto ?? rotulo}</span>
          <span className="hidden w-full text-center text-sm font-semibold leading-tight sm:block">{rotulo}</span>
        </>
      )}
      <Icone r={r} />
      <span className="sr-only">
        {titulo}: {rotulo ?? ""} ({DESCRICAO[r]})
      </span>
    </div>
  );
}

function GradeClassico({ secreto, palpites }: { secreto: EspecieDex; palpites: number[] }) {
  const linhas = [...palpites].reverse().map((id) => POR_ID.get(id)!);
  return (
    <section aria-label="Seus palpites" className="flex flex-col gap-1.5">
      {linhas.length > 0 && (
        <div className="grid grid-cols-[2.25rem_repeat(7,minmax(0,1fr))] gap-1 sm:grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] sm:gap-1.5">
          <span />
          {COLUNAS.map(([curto, longo]) => (
            <span key={longo} className="text-center text-[10px] leading-tight text-tinta-suave sm:text-xs">
              <span className="sm:hidden">{curto}</span>
              <span className="hidden sm:inline">{longo}</span>
            </span>
          ))}
        </div>
      )}
      {linhas.map((p) => {
        const c = comparar(p, secreto);
        return (
          <div
            key={p.id}
            className="grid grid-cols-[2.25rem_repeat(7,minmax(0,1fr))] items-center gap-1 sm:grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] sm:gap-1.5"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sprite(p.id)} alt={nomeLegivel(p)} title={nomeLegivel(p)} className="size-9 object-contain [image-rendering:pixelated] sm:size-13" />
            <Celula r={c.tipo1} rotulo={nomeDoTipo(p.tipos[0])} curto={tipoCurto(p.tipos[0])} titulo="Tipo 1" />
            <Celula r={c.tipo2} rotulo={p.tipos[1] ? nomeDoTipo(p.tipos[1]) : "Nenhum"} curto={tipoCurto(p.tipos[1])} titulo="Tipo 2" />
            <Celula r={c.geracao} rotulo={String(p.geracao)} titulo="Geração" />
            <Celula r={c.cor} cor={CORES[p.cor]?.hex} rotulo={CORES[p.cor]?.nome} titulo="Cor" />
            <Celula r={c.estagio} rotulo={`${p.estagio}º`} titulo="Estágio" />
            <Celula r={c.altura} rotulo={decimal.format(p.altura / 10)} titulo="Altura (m)" />
            <Celula r={c.peso} rotulo={decimal.format(p.peso / 10)} titulo="Peso (kg)" />
          </div>
        );
      })}
      {linhas.length === 0 ? (
        <p className="rounded-2xl bg-painel p-4 text-sm text-tinta-suave ring-1 ring-tinta/10">
          Chute qualquer Pokémon pra começar. Cada palpite mostra o que ele tem em comum com o secreto: tipos, geração,
          cor, estágio na evolução, altura e peso.
        </p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-tinta-suave" aria-label="Legenda">
          {(["igual", "parcial", "diferente", "maior"] as Resultado[]).map((r) => (
            <li key={r} className="flex items-center gap-1.5">
              <span className={`flex size-5 items-center justify-center rounded ${ESTILO[r]}`}>
                <Icone r={r} />
              </span>
              {{ igual: "Igual", parcial: "Outra posição", diferente: "Diferente", maior: "O secreto é maior / menor", menor: "" }[r]}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- */
/* Sombra                                                            */
/* ---------------------------------------------------------------- */

function Sombra({ secreto, palpites, acertou }: { secreto: EspecieDex; palpites: number[]; acertou: boolean }) {
  const erros = palpites.filter((id) => id !== secreto.id);
  const zoom = acertou ? 1 : zoomDaSombra(erros.length);
  const dica = !acertou && erros.length >= ERROS_PARA_DICA;
  const faltam = Math.max(0, ERROS_PARA_DICA - erros.length);

  return (
    <section aria-label="Sombra" className="flex flex-col gap-3">
      <div className="relative h-72 overflow-hidden rounded-2xl bg-[#2B3A44] sm:h-96">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={artwork(secreto.id)}
          alt={acertou ? nomeLegivel(secreto) : "Silhueta do Pokémon secreto"}
          draggable={false}
          className={`absolute inset-0 m-auto h-[88%] w-[88%] select-none object-contain transition-[transform,filter] duration-700 ${
            acertou ? "" : "brightness-0"
          }`}
          style={{ transform: `scale(${zoom})`, transformOrigin: "50% 40%" }}
        />
      </div>

      {dica ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl bg-[#3B3215] px-3 py-2.5 text-sm text-[#FFF0C2] ring-1 ring-[#7A5A0C]">
          Dica: é do tipo
          {secreto.tipos.map((t) => (
            <span key={t} className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: corDoTipo(t), color: corDoTextoSobreTipo(t) }}>
              {nomeDoTipo(t)}
            </span>
          ))}
        </p>
      ) : (
        !acertou && (
          <p className="flex items-center gap-3 text-sm text-tinta-suave">
            <span className="flex gap-1" aria-hidden>
              {Array.from({ length: ERROS_PARA_DICA }, (_, i) => (
                <span key={i} className={`h-1.5 w-6 rounded-full ${i < erros.length ? "bg-alerta" : "bg-tinta/15"}`} />
              ))}
            </span>
            {erros.length === 0
              ? "A imagem se afasta a cada erro."
              : `Dica dos tipos em ${faltam} ${faltam === 1 ? "erro" : "erros"}.`}
          </p>
        )
      )}

      {erros.length > 0 && (
        <ul aria-label="Palpites errados" className="flex flex-wrap gap-1.5">
          {erros.map((id) => {
            const p = POR_ID.get(id)!;
            return (
              <li key={id} className="flex items-center gap-1 rounded-full bg-[#4E1C23] py-0.5 pl-0.5 pr-3 text-sm text-[#F5D3D8]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sprite(id)} alt="" className="size-7 object-contain [image-rendering:pixelated]" />
                {nomeLegivel(p)}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- */
/* Acertou                                                           */
/* ---------------------------------------------------------------- */

function Acerto({
  modo,
  secreto,
  tentativas,
  hoje,
  palpites,
  sequencia,
  salvo,
  logado,
  outroModo,
}: {
  modo: ModoDex;
  secreto: EspecieDex;
  tentativas: number;
  hoje: string;
  palpites: number[];
  sequencia: number;
  salvo: Salvo | undefined;
  logado: boolean;
  outroModo: ModoDex | null;
}) {
  const [aviso, setAviso] = useState<string | null>(null);

  async function compartilhar() {
    const url = `${window.location.origin}/jogos`;
    const texto = textoDeCompartilhar(hoje, modo, palpites);
    try {
      if (navigator.share) {
        await navigator.share({ title: "Dex do Dia", text: texto, url });
        return;
      }
      await navigator.clipboard.writeText(`${texto}\n${url}`);
      setAviso("Resultado copiado. É só colar onde quiser.");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setAviso("Não deu pra copiar. Tente de novo.");
    }
  }

  const linhaXp = !logado ? (
    <>
      <a href={getGoogleLoginUrl()} className="font-semibold underline">
        Entre com Google
      </a>{" "}
      pra ganhar XP e manter a sequência na conta.
    </>
  ) : salvo?.estado === "salvo" ? (
    <b>+{salvo.xp} XP</b>
  ) : salvo?.estado === "salvando" ? (
    "Salvando…"
  ) : salvo?.estado === "erro" ? (
    "Não deu pra salvar na conta agora."
  ) : salvo?.estado === "ja-tinha" ? (
    "Esse acerto já estava salvo na sua conta."
  ) : (
    <>Vale {xpDoAcerto(tentativas)} XP</>
  );

  return (
    <section aria-live="polite" className="flex flex-col gap-3">
      <div className="flex items-center gap-4 rounded-2xl bg-[#1F3A2A] p-4 text-white ring-2 ring-[#3DBE6A]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={artwork(secreto.id)} alt="" className="size-20 shrink-0 object-contain sm:size-24" />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold">Era o {nomeLegivel(secreto)}!</p>
          <p className="text-sm text-[#DDF7E6]">
            Acertou em {tentativas} {tentativas === 1 ? "palpite" : "palpites"} · {linhaXp}
          </p>
          {sequencia > 0 && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-[#FFD27A]">
              <Chama /> Sequência de {sequencia} {sequencia === 1 ? "dia" : "dias"}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={compartilhar}
          className="flex-1 rounded-xl border-2 border-tinta bg-painel px-4 py-2.5 font-display font-semibold text-tinta hover:bg-tela"
        >
          Compartilhar
        </button>
        {outroModo ? (
          <Link
            href={outroModo === "sombra" ? "/jogos/dex-do-dia?modo=sombra" : "/jogos/dex-do-dia"}
            className="flex-1 rounded-xl bg-casco px-4 py-2.5 text-center font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]"
          >
            Jogar {outroModo === "sombra" ? "a Sombra" : "o Clássico"}
          </Link>
        ) : (
          <Link
            href="/jogos"
            className="flex-1 rounded-xl bg-casco px-4 py-2.5 text-center font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]"
          >
            Voltar aos jogos
          </Link>
        )}
      </div>
      <Link href="/jogos/placar" className="text-center text-sm font-semibold text-tinta underline-offset-4 hover:underline">
        Ver o placar de hoje
      </Link>
      {aviso && (
        <p role="status" className="text-sm text-tinta-suave">
          {aviso}
        </p>
      )}
      <p className="text-center text-sm text-tinta-suave">
        {outroModo ? "" : "Você fechou os dois desafios de hoje. "}Novo Pokémon em {tempoAteAmanha()}.
      </p>
    </section>
  );
}
