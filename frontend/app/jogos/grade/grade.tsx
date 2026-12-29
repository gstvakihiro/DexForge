"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getGoogleLoginUrl } from "@/lib/auth";
import { checarConquistas } from "@/lib/dashboard";
import { useLogado } from "@/lib/use-logado";
import { corDoTextoSobreTipo, corDoTipo } from "@/lib/pokemon";
import { diaCurto } from "@/lib/liga/modo";
import { sprite, sugestoes } from "@/lib/dex-do-dia/dados";
import { tempoAteAmanha } from "@/lib/dex-do-dia/historico";
import { obterResultadoGrade, registrarGrade, type ResultadoGrade } from "@/lib/grade/api";
import { type PartidaGrade, salvarPartida, useGradeDeHoje } from "@/lib/grade/historico";
import {
  CASAS,
  colunaDa,
  conferir,
  type Grade,
  gradeDoDia,
  linhaDa,
  nomeLegivel,
  PALPITES,
  pokemonDaGrade,
  type Regra,
  textoDeCompartilhar,
  xpDaGrade,
} from "@/lib/grade/regras";

type Servidor =
  | { estado: "nada" }
  | { estado: "salvando" }
  | { estado: "ok"; resultado: ResultadoGrade; xp: number | null }
  | { estado: "erro" };

function RotuloDaRegra({ regra, lado }: { regra: Regra; lado: "linha" | "coluna" }) {
  const alinhamento = lado === "linha" ? "items-end text-right pr-1" : "items-center text-center";
  return (
    <div className={`flex flex-col justify-center gap-0.5 px-0.5 py-1 text-[13px] font-semibold leading-tight text-tinta sm:text-sm ${alinhamento}`}>
      {regra.tipo ? (
        <span
          className="max-w-full rounded-full px-2 py-0.5 text-xs font-bold sm:px-2.5 sm:text-sm"
          style={{ background: corDoTipo(regra.tipo), color: corDoTextoSobreTipo(regra.tipo) }}
        >
          {regra.texto.replace("Tipo ", "")}
        </span>
      ) : (
        <span>{regra.texto}</span>
      )}
      {regra.detalhe && <span className="text-xs font-medium text-tinta-suave">{regra.detalhe}</span>}
    </div>
  );
}

export default function GradeDoDia() {
  const logado = useLogado();
  const dados = useGradeDeHoje();
  const [casaAberta, setCasaAberta] = useState<number | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; casa: number | null; erro: boolean } | null>(null);
  const [servidor, setServidor] = useState<Servidor>({ estado: "nada" });
  const pediuResultado = useRef(false);

  const hoje = dados?.hoje;
  const partida = dados?.partida;

  // Quem já terminou (neste ou em outro aparelho) vê a raridade guardada no servidor
  useEffect(() => {
    if (!logado || !hoje || !partida?.terminou || pediuResultado.current) return;
    pediuResultado.current = true;
    obterResultadoGrade(hoje)
      .then((resultado) => {
        if (resultado) setServidor({ estado: "ok", resultado, xp: null });
        else enviar(hoje, partida);
      })
      .catch(() => setServidor({ estado: "erro" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logado, hoje, partida?.terminou]);

  if (!dados || !hoje || !partida) {
    return <p className="py-20 text-center text-tinta-suave">Carregando a Grade do Dia…</p>;
  }

  const grade = gradeDoDia(hoje);
  const acertos = partida.respostas.filter(Boolean).length;
  const restam = PALPITES - partida.palpites;

  function enviar(dia: string, p: PartidaGrade) {
    setServidor({ estado: "salvando" });
    registrarGrade({ dia, respostas: p.respostas, palpites: p.palpites })
      .then((r) => {
        setServidor({ estado: "ok", resultado: r.resultado, xp: r.registrado ? r.xp_ganho : null });
        checarConquistas();
      })
      .catch(() => setServidor({ estado: "erro" }));
  }

  function atualizar(nova: PartidaGrade) {
    salvarPartida(hoje!, nova);
    if (nova.terminou && logado) {
      pediuResultado.current = true;
      enviar(hoje!, nova);
    }
  }

  function chutar(casa: number, id: number) {
    const p = pokemonDaGrade(id)!;
    const conferencia = conferir(grade, casa, p);
    const respostas = [...partida!.respostas];
    const palpites = partida!.palpites + 1;
    const erros = conferencia.certo ? partida!.erros : [...partida!.erros, id];
    if (conferencia.certo) {
      respostas[casa] = id;
      setAviso({ texto: `Isso! ${nomeLegivel(p)} vale nas duas regras.`, casa, erro: false });
    } else {
      const falhou = conferencia.falhou.map((r) => `“${r.texto}”`).join(" e ");
      setAviso({ texto: `${nomeLegivel(p)} não serve: falha em ${falhou}.`, casa, erro: true });
    }
    const terminou = palpites >= PALPITES || respostas.every(Boolean);
    atualizar({ respostas, palpites, erros, terminou });
    setCasaAberta(null);
  }

  function desistir() {
    atualizar({ ...partida!, terminou: true });
    setAviso({ texto: "Toque numa casa para ver o que valia.", casa: null, erro: false });
  }

  const resultado = servidor.estado === "ok" ? servidor.resultado : null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link href="/jogos" className="flex items-center gap-1 text-sm font-semibold text-tinta-suave hover:text-tinta">
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M10 3 L5 8 L10 13" />
          </svg>
          Jogos
        </Link>
        <span className="text-sm text-tinta-suave">Hoje, {diaCurto(hoje)}</span>
      </div>

      <div className="-mt-2 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h1 className="font-display text-4xl font-bold tracking-tight text-tinta">Grade do Dia</h1>
        <div className="flex items-center gap-2.5 text-sm font-semibold text-tinta" aria-label={`${restam} palpites restantes`}>
          {restam === 1 ? "1 palpite" : `${restam} palpites`}
          <span className="flex gap-1" aria-hidden>
            {Array.from({ length: PALPITES }, (_, i) => (
              <span key={i} className={`size-3 rounded-[3px] ${i < restam ? "bg-casco" : "bg-tinta/15"}`} />
            ))}
          </span>
        </div>
      </div>

      <Tabuleiro
        grade={grade}
        partida={partida}
        resultado={resultado}
        casaQueTreme={aviso?.erro ? aviso.casa : null}
        onAbrir={setCasaAberta}
      />

      <p className={`min-h-6 text-center text-sm ${aviso?.erro ? "text-alerta" : "text-tinta-suave"}`} role="status">
        {aviso?.texto}
      </p>

      {partida.terminou ? (
        <Resultado
          hoje={hoje}
          partida={partida}
          acertos={acertos}
          servidor={servidor}
          logado={logado}
          onTentarDeNovo={() => enviar(hoje, partida)}
        />
      ) : (
        <div className="flex justify-center">
          <button
            onClick={desistir}
            className="rounded-xl border-2 border-tinta/20 px-5 py-2.5 font-display font-semibold text-tinta-suave hover:border-tinta hover:text-tinta"
          >
            Desistir e ver as respostas
          </button>
        </div>
      )}

      <details className="rounded-2xl bg-painel px-4 py-3 text-sm text-tinta-suave" open={!partida.palpites && !partida.terminou}>
        <summary className="cursor-pointer py-1 font-display text-base font-semibold text-tinta">Como jogar</summary>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>Cada casa pede um Pokémon que cumpra <strong className="text-tinta">a regra da linha e a da coluna</strong>.</li>
          <li>Toque numa casa e digite o nome. São {PALPITES} palpites para {CASAS} casas: errar gasta um.</li>
          <li>Não vale repetir Pokémon. O número no canto mostra quantos serviam ali.</li>
          <li>No fim, cada casa mostra quantos % dos jogadores escolheram o mesmo Pokémon: quanto menos, mais original.</li>
        </ul>
      </details>

      {casaAberta !== null && (
        <JanelaDaCasa
          grade={grade}
          casa={casaAberta}
          partida={partida}
          resultado={resultado}
          onChutar={chutar}
          onFechar={() => setCasaAberta(null)}
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Tabuleiro({
  grade,
  partida,
  resultado,
  casaQueTreme,
  onAbrir,
}: {
  grade: Grade;
  partida: PartidaGrade;
  resultado: ResultadoGrade | null;
  casaQueTreme: number | null;
  onAbrir: (casa: number) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(80px,0.8fr)_repeat(3,minmax(0,1fr))] gap-1.5 sm:gap-2.5" role="grid" aria-label="Grade do Dia">
      <div aria-hidden />
      {grade.colunas.map((c) => (
        <RotuloDaRegra key={c.id} regra={c} lado="coluna" />
      ))}
      {grade.linhas.map((l, i) => (
        <div key={l.id} className="contents" role="row">
          <RotuloDaRegra regra={l} lado="linha" />
          {grade.colunas.map((c, j) => {
            const casa = i * 3 + j;
            const id = partida.respostas[casa];
            const p = id ? pokemonDaGrade(id) : null;
            const qtd = grade.respostas[casa].length;
            const porcento = resultado?.raridade[casa];
            const rotulo = `${l.texto} e ${c.texto}${p ? `: ${nomeLegivel(p)}` : ""}`;
            return (
              <button
                key={`${casa}-${partida.palpites}`}
                role="gridcell"
                aria-label={rotulo}
                onClick={() => onAbrir(casa)}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 p-1 transition-colors ${
                  p
                    ? "border-emerald-500/60 bg-emerald-500/15"
                    : partida.terminou
                      ? "border-transparent bg-tela-funda"
                      : "border-transparent bg-painel shadow-[0_2px_0_0_rgb(0_0_0/0.06)] hover:border-tinta/30"
                } ${casaQueTreme === casa ? "animate-[treme_0.35s]" : ""}`}
              >
                <span className="absolute right-2 top-1.5 text-[11px] text-tinta-suave">{qtd}</span>
                {p ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sprite(p.id)} alt="" className="size-[72%] object-contain [image-rendering:pixelated]" />
                    <span className="max-w-full truncate px-1 text-[11px] font-semibold text-tinta sm:text-[13px]">{nomeLegivel(p)}</span>
                    {porcento != null && (
                      <span className="absolute left-1.5 top-1.5 rounded-md bg-tinta px-1 text-[11px] font-semibold text-tela">{porcento}%</span>
                    )}
                  </>
                ) : (
                  !partida.terminou && <span className="text-3xl font-light text-tinta/25" aria-hidden>+</span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- */

function JanelaDaCasa({
  grade,
  casa,
  partida,
  resultado,
  onChutar,
  onFechar,
}: {
  grade: Grade;
  casa: number;
  partida: PartidaGrade;
  resultado: ResultadoGrade | null;
  onChutar: (casa: number, id: number) => void;
  onFechar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [destaque, setDestaque] = useState(0);
  const linha = grade.linhas[linhaDa(casa)];
  const coluna = grade.colunas[colunaDa(casa)];
  const usados = new Set(partida.respostas.filter(Boolean));
  const mostrarRespostas = partida.terminou || Boolean(partida.respostas[casa]);
  const lista = mostrarRespostas ? [] : sugestoes(texto, new Set(), 8);

  useEffect(() => {
    const fechar = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [onFechar]);

  function escolher(id: number | undefined) {
    if (!id) return;
    if (usados.has(id)) return;
    onChutar(casa, id);
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center bg-black/60 px-3 pt-[8vh]"
      onClick={(e) => e.target === e.currentTarget && onFechar()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="titulo-casa" className="flex max-h-[80vh] w-full max-w-md flex-col gap-3 rounded-3xl border-[6px] border-moldura bg-tela p-4">
        <div className="flex items-start gap-2">
          <h2 id="titulo-casa" className="flex-1 font-display text-lg font-semibold leading-tight text-tinta">
            {linha.texto} + {coluna.texto}
          </h2>
          <button onClick={onFechar} aria-label="Fechar" className="-mr-1 -mt-1 flex size-11 items-center justify-center rounded-full text-2xl text-tinta-suave hover:bg-tinta/10">
            ×
          </button>
        </div>

        {mostrarRespostas ? (
          <>
            <p className="text-sm text-tinta-suave">{grade.respostas[casa].length} Pokémon serviam aqui.</p>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-1.5 overflow-auto">
              {grade.respostas[casa].map((p) => {
                const seu = partida.respostas[casa] === p.id;
                return (
                  <li key={p.id} className={`flex flex-col items-center rounded-xl bg-painel p-1 text-center text-xs text-tinta ${seu ? "ring-2 ring-emerald-500" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sprite(p.id)} alt="" loading="lazy" className="size-14 object-contain [image-rendering:pixelated]" />
                    {nomeLegivel(p)}
                    {seu && resultado?.raridade[casa] != null && <span className="text-tinta-suave">{resultado.raridade[casa]}% escolheram</span>}
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              escolher(lista[destaque]?.id);
            }}
            className="flex flex-col gap-2"
          >
            <label htmlFor="palpite-grade" className="sr-only">Nome do Pokémon</label>
            <input
              id="palpite-grade"
              autoFocus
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
              placeholder="Nome do Pokémon"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              role="combobox"
              aria-expanded={lista.length > 0}
              aria-controls="sugestoes-grade"
              aria-activedescendant={lista[destaque] ? `grade-sugestao-${lista[destaque].id}` : undefined}
              className="rounded-xl border-2 border-tinta bg-painel px-4 py-3 text-base text-tinta placeholder:text-tinta-suave/70 focus:outline-none focus-visible:border-lente"
            />
            {texto && lista.length === 0 && <p className="px-1 text-sm text-tinta-suave">Nenhum Pokémon com esse nome.</p>}
            <ul id="sugestoes-grade" role="listbox" className="flex flex-col gap-1 overflow-auto">
              {lista.map((p, i) => {
                const usado = usados.has(p.id);
                return (
                  <li key={p.id} id={`grade-sugestao-${p.id}`} role="option" aria-selected={i === destaque} aria-disabled={usado}>
                    <button
                      type="button"
                      disabled={usado}
                      onClick={() => escolher(p.id)}
                      onMouseEnter={() => setDestaque(i)}
                      className={`flex min-h-12 w-full items-center gap-3 rounded-xl bg-painel px-2 text-left text-tinta disabled:opacity-50 ${i === destaque ? "ring-2 ring-lente" : ""}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={sprite(p.id)} alt="" className="size-10 object-contain [image-rendering:pixelated]" />
                      <span className="flex-1 font-medium">{nomeLegivel(p)}</span>
                      <span className="text-xs text-tinta-suave">{usado ? "já usado" : `Nº ${p.id}`}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Resultado({
  hoje,
  partida,
  acertos,
  servidor,
  logado,
  onTentarDeNovo,
}: {
  hoje: string;
  partida: PartidaGrade;
  acertos: number;
  servidor: Servidor;
  logado: boolean;
  onTentarDeNovo: () => void;
}) {
  const [copiado, setCopiado] = useState(false);
  const pontos = servidor.estado === "ok" ? servidor.resultado.pontos_raridade : null;
  const titulo = acertos === CASAS ? "Grade completa!" : `${acertos} de ${CASAS}`;
  const subtitulo =
    acertos === CASAS
      ? partida.erros.length === 0
        ? "Sem errar nenhum palpite."
        : `Com ${partida.erros.length} ${partida.erros.length === 1 ? "erro" : "erros"} no caminho.`
      : acertos >= 6
        ? "Quase lá."
        : "Essa estava difícil.";

  async function compartilhar() {
    const texto = `${textoDeCompartilhar(hoje, partida.respostas, pontos)}\n${window.location.origin}/jogos/grade`;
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

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-painel p-5" aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-3xl font-bold text-tinta">{titulo}</h2>
        {pontos != null && (
          <p className="text-sm text-tinta-suave">
            Raridade <strong className="font-display text-xl text-tinta">{pontos}</strong>
            <span className="block text-xs">quanto menor, mais original</span>
          </p>
        )}
      </div>
      <p className="-mt-2 text-tinta-suave">{subtitulo}</p>

      {!logado ? (
        <p className="text-sm text-tinta-suave">
          <a href={getGoogleLoginUrl()} className="font-semibold text-tinta underline">Entre com sua conta</a> para ganhar XP, ver
          a raridade das suas escolhas e aparecer no placar.
        </p>
      ) : servidor.estado === "salvando" ? (
        <p className="text-sm text-tinta-suave">Salvando o resultado…</p>
      ) : servidor.estado === "erro" ? (
        <p className="text-sm text-alerta">
          Não deu pra salvar agora.{" "}
          <button onClick={onTentarDeNovo} className="font-semibold underline">Tentar de novo</button>
        </p>
      ) : servidor.estado === "ok" ? (
        <p className="text-sm text-tinta-suave">
          {servidor.xp ? <strong className="text-tinta">+{servidor.xp} XP · </strong> : null}
          {servidor.resultado.jogadores === 1
            ? "Você foi a primeira pessoa a jogar hoje: a raridade muda conforme mais gente joga."
            : `${servidor.resultado.jogadores} pessoas jogaram hoje.`}
        </p>
      ) : (
        <p className="text-sm text-tinta-suave">Vale até {xpDaGrade(CASAS)} XP por dia.</p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={compartilhar}
          className="rounded-xl bg-casco px-5 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] active:translate-y-1 active:shadow-none"
        >
          {copiado ? "Copiado!" : "Compartilhar"}
        </button>
        <Link href="/jogos/placar?jogo=grade" className="rounded-xl border-2 border-tinta px-5 py-2.5 font-display font-semibold text-tinta hover:bg-tinta/5">
          Placar de hoje
        </Link>
      </div>
      <p className="text-xs text-tinta-suave">Nova grade em {tempoAteAmanha()}. Toque numa casa para ver todas as respostas.</p>
    </section>
  );
}
