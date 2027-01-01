"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLogado } from "@/lib/use-logado";
import { diaCurto } from "@/lib/liga/modo";
import {
  existeTreinador,
  melhorNaLiga,
  normalizarNome,
  obterPlacar,
  resultadoDaLiga,
  type EscopoDoPlacar,
  type JogoDoPlacar,
  type LinhaDoPlacar,
  type Placar as PlacarDados,
} from "@/lib/treinador";
import { Avatar, SeloNivel, TrilhaDaLiga } from "@/components/treinador-ui";

type Estado = { status: "carregando" } | { status: "erro" } | { status: "ok"; placar: PlacarDados };

function Abas<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
  pilula = false,
}: {
  opcoes: [T, string][];
  valor: T;
  aoMudar: (v: T) => void;
  rotulo: string;
  pilula?: boolean;
}) {
  return (
    <div
      role="tablist"
      aria-label={rotulo}
      className={
        pilula
          ? "flex gap-2"
          : // Muitas abas: no celular, quebram em duas linhas; no computador, cabem numa só
            `grid gap-1 rounded-2xl bg-tela-funda p-1 ${opcoes.length > 5 ? "grid-cols-4 sm:grid-flow-col sm:grid-cols-none sm:auto-cols-fr" : "auto-cols-fr grid-flow-col"}`
      }
    >
      {opcoes.map(([v, texto]) => {
        const ativo = v === valor;
        return (
          <button
            key={v}
            role="tab"
            aria-selected={ativo}
            onClick={() => aoMudar(v)}
            className={
              pilula
                ? `rounded-full border-2 px-4 py-1 text-sm font-semibold ${ativo ? "border-tinta bg-tinta text-tela" : "border-tinta/15 text-tinta-suave hover:border-tinta/40"}`
                : `rounded-xl px-1 py-2 font-display text-sm font-semibold sm:text-base ${ativo ? "bg-painel text-tinta shadow-sm" : "text-tinta-suave hover:text-tinta"}`
            }
          >
            {texto}
          </button>
        );
      })}
    </div>
  );
}

function Linha({ linha, jogo }: { linha: LinhaDoPlacar; jogo: JogoDoPlacar }) {
  const { hoje } = linha;
  const nome = linha.nome ? `@${linha.nome}` : "você";
  const conteudo = (
    <>
      <span className={`w-5 shrink-0 text-center font-display text-lg font-bold ${linha.posicao === 1 ? "text-[#B7791F] dark:text-[#FFD27A]" : "text-tinta-suave"}`}>
        {linha.posicao ?? "–"}
      </span>
      <Avatar nome={linha.nome} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold text-tinta">{nome}</span>
        {jogo !== "liga" ? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-tinta-suave">
            <SeloNivel nivel={linha.nivel} />
            <span className="truncate">{linha.titulo}</span>
          </span>
        ) : hoje.liga_vitorias !== null ? (
          <span className="mt-0.5">
            <TrilhaDaLiga vitorias={hoje.liga_vitorias} />
          </span>
        ) : (
          <span className="text-xs text-tinta-suave">Ainda não jogou hoje</span>
        )}
      </span>
      {jogo === "abismo" ? (
        hoje.abismo_recorde !== null && (
          <span className="flex shrink-0 flex-col items-end text-right">
            <span className="font-display text-lg font-bold leading-tight text-[#7c4dcc] dark:text-[#c9a6ff]">Andar {hoje.abismo_recorde}</span>
            <span className="text-xs text-tinta-suave">recorde</span>
          </span>
        )
      ) : jogo === "masmorra" ? (
        hoje.masmorra_andar !== null && (
          <span className="flex shrink-0 flex-col items-end text-right">
            <span className={`font-display text-lg font-bold leading-tight ${hoje.masmorra_venceu ? "text-emerald-600 dark:text-emerald-400" : "text-tinta"}`}>
              {hoje.masmorra_venceu ? "Conquistou" : `Andar ${hoje.masmorra_andar}`}
            </span>
            <span className="text-xs text-tinta-suave">{hoje.masmorra_passos} passos</span>
          </span>
        )
      ) : jogo === "duelo" ? (
        hoje.duelo_venceu !== null && (
          <span className="flex shrink-0 flex-col items-end text-right">
            <span className={`text-sm font-semibold leading-tight ${hoje.duelo_venceu ? "text-emerald-600 dark:text-emerald-400" : "text-tinta"}`}>
              {hoje.duelo_venceu ? "Venceu" : "Perdeu"}
            </span>
            <span className="text-xs text-tinta-suave">
              {hoje.duelo_venceu ? `em ${hoje.duelo_rodadas} rodadas` : `com ${hoje.duelo_cartas} cartas`}
            </span>
          </span>
        )
      ) : jogo === "grade" ? (
        hoje.grade_acertos !== null && (
          <span className="flex shrink-0 flex-col items-end text-right">
            <span className="font-display text-lg font-bold leading-tight text-tinta">{hoje.grade_acertos}/9</span>
            <span className="text-xs text-tinta-suave">raridade {hoje.grade_raridade}</span>
          </span>
        )
      ) : jogo === "dex" ? (
        <span className="grid shrink-0 grid-cols-3 text-center font-display tabular-nums">
          <span className="w-8 text-tinta">{hoje.classico ?? "—"}</span>
          <span className="w-8 text-tinta">{hoje.sombra ?? "—"}</span>
          <span className="w-9 text-lg font-bold text-tinta">
            {hoje.classico !== null && hoje.sombra !== null ? hoje.classico + hoje.sombra : "—"}
          </span>
        </span>
      ) : (
        hoje.liga_vitorias !== null && (
          <span className="flex max-w-[45%] shrink-0 flex-col items-end text-right">
            <span className="text-sm font-semibold leading-tight text-tinta">
              <span className="sm:hidden">{melhorNaLiga(hoje.liga_vitorias)}</span>
              <span className="hidden sm:inline">{resultadoDaLiga(hoje.liga_vitorias)}</span>
            </span>
            <span className="text-xs text-tinta-suave">
              {hoje.liga_rerolls === 1 ? "1 sorteio extra" : `${hoje.liga_rerolls} sorteios extras`}
            </span>
          </span>
        )
      )}
    </>
  );
  const classes = `flex items-center gap-2.5 rounded-2xl border-2 px-3 py-3 ${
    linha.eu ? "border-lente bg-lente/10" : "border-transparent bg-painel"
  }`;
  return linha.nome ? (
    <li>
      <Link href={`/treinador/${linha.nome}`} className={`${classes} hover:border-tinta/30`}>
        {conteudo}
      </Link>
    </li>
  ) : (
    <li className={classes}>{conteudo}</li>
  );
}

function ProcurarAmigo() {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [procurando, setProcurando] = useState(false);

  async function procurar(e: React.FormEvent) {
    e.preventDefault();
    const nome = normalizarNome(texto);
    if (!nome) return;
    setProcurando(true);
    setErro(null);
    const existe = await existeTreinador(nome).catch(() => false);
    setProcurando(false);
    if (existe) router.push(`/treinador/${nome}`);
    else setErro(`Não achamos nenhum treinador @${nome} com perfil público.`);
  }

  if (!aberto) {
    return (
      <button
        onClick={() => setAberto(true)}
        className="rounded-2xl border-2 border-dashed border-tinta/25 py-3 font-semibold text-tinta hover:border-tinta/60"
      >
        + Adicionar amigos pelo nome
      </button>
    );
  }
  return (
    <form onSubmit={procurar} className="flex flex-col gap-2 rounded-2xl bg-painel p-4">
      <label htmlFor="amigo" className="text-sm font-semibold text-tinta">
        Nome de treinador do amigo
      </label>
      <div className="flex gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-xl border-2 border-tinta/15 bg-tela px-3 focus-within:border-lente">
          <span className="text-tinta-suave">@</span>
          <input
            id="amigo"
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent py-2 text-tinta outline-none focus-visible:outline-none"
            placeholder="nome"
          />
        </div>
        <button
          disabled={procurando}
          className="rounded-xl bg-casco px-4 font-display font-semibold text-white disabled:opacity-60"
        >
          {procurando ? "…" : "Procurar"}
        </button>
      </div>
      {erro && <p className="text-sm text-alerta">{erro}</p>}
      <p className="text-xs text-tinta-suave">Na página dele, toque em Seguir para ele aparecer aqui.</p>
    </form>
  );
}

export default function Placar({ jogoInicial }: { jogoInicial: JogoDoPlacar }) {
  const router = useRouter();
  const logado = useLogado();
  const [jogo, setJogo] = useState<JogoDoPlacar>(jogoInicial);
  // null = ainda não decidido: começa em Amigos se você segue alguém, senão em Todos
  const [escolhido, setEscolhido] = useState<EscopoDoPlacar | null>(null);
  const [estado, setEstado] = useState<Estado>({ status: "carregando" });
  const escopo: EscopoDoPlacar = logado ? escolhido ?? "amigos" : "todos";

  useEffect(() => {
    let cancelado = false;
    obterPlacar(jogo, escopo)
      .then((placar) => {
        if (cancelado) return;
        // Ainda não segue ninguém: mostra o placar geral (o efeito busca de novo)
        if (escolhido === null && escopo === "amigos" && !placar.segue_alguem) setEscolhido("todos");
        else setEstado({ status: "ok", placar });
      })
      .catch(() => {
        if (!cancelado) setEstado({ status: "erro" });
      });
    return () => {
      cancelado = true;
    };
  }, [jogo, escopo, escolhido]);

  function mudarJogo(j: JogoDoPlacar) {
    setJogo(j);
    setEstado({ status: "carregando" });
    router.replace(j === "dex" ? "/jogos/placar" : `/jogos/placar?jogo=${j}`, { scroll: false });
  }

  function mudarEscopo(e: EscopoDoPlacar) {
    setEscolhido(e);
    setEstado({ status: "carregando" });
  }

  const placar = estado.status === "ok" ? estado.placar : null;
  const mostrado = placar && placar.jogo === jogo ? placar : null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between text-sm text-tinta-suave">
        <Link href="/jogos" className="hover:text-tinta">
          ‹ Jogos
        </Link>
        {mostrado && <span>Hoje, {diaCurto(mostrado.dia)}</span>}
      </div>
      <h1 className="font-display text-4xl font-bold tracking-tight text-tinta">Placar de hoje</h1>

      <Abas
        rotulo="Jogo"
        opcoes={[
          ["dex", "Dex"],
          ["grade", "Grade"],
          ["duelo", "Duelo"],
          ["masmorra", "Masmorra"],
          ["abismo", "Abismo"],
          ["liga", "Liga"],
        ]}
        valor={jogo}
        aoMudar={mudarJogo}
      />
      {logado && (
        <Abas
          pilula
          rotulo="Quem aparece"
          opcoes={[
            ["amigos", "Amigos"],
            ["todos", "Todos"],
          ]}
          valor={escopo}
          aoMudar={mudarEscopo}
        />
      )}

      {/* Avisos sobre você */}
      {!logado && (
        <p className="rounded-2xl bg-painel p-4 text-sm text-tinta-suave">
          Entre com sua conta para aparecer no placar e seguir amigos.
        </p>
      )}
      {logado && mostrado && !mostrado.tem_nome && (
        <Link href="/dashboard/treinador" className="rounded-2xl bg-painel p-4 text-sm text-tinta hover:ring-2 hover:ring-tinta/20">
          <strong className="font-display">Escolha seu nome de treinador</strong>
          <span className="block text-tinta-suave">Só assim os amigos te acham e você aparece no placar.</span>
        </Link>
      )}
      {logado && mostrado && mostrado.tem_nome && !mostrado.perfil_publico && (
        <Link href="/dashboard/treinador" className="rounded-2xl bg-painel p-4 text-sm text-tinta-suave hover:ring-2 hover:ring-tinta/20">
          Seu perfil está privado: só você vê sua linha. <span className="font-semibold text-tinta">Mudar</span>
        </Link>
      )}

      {estado.status === "erro" ? (
        <p className="py-10 text-center text-tinta-suave">Não deu pra carregar o placar agora. Tenta de novo em instantes.</p>
      ) : !mostrado ? (
        <ul className="flex animate-pulse flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-16 rounded-2xl bg-painel" />
          ))}
        </ul>
      ) : (
        <>
          {jogo === "dex" && mostrado.linhas.length > 0 && (
            <div className="flex items-center gap-3 px-3 text-xs text-tinta-suave">
              <span className="flex-1 pl-8">Treinador</span>
              <span className="grid grid-cols-3 text-center">
                <span className="w-8">Clás.</span>
                <span className="w-8">Somb.</span>
                <span className="w-9">Total</span>
              </span>
            </div>
          )}
          {mostrado.linhas.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-painel px-4 py-10 text-center">
              <p className="text-tinta-suave">Ninguém jogou {jogo === "dex" ? "o Dex do Dia" : jogo === "grade" ? "a Grade do Dia" : jogo === "duelo" ? "o Duelo do Dia" : jogo === "masmorra" ? "a Masmorra do Dia" : jogo === "abismo" ? "o Abismo sem fundo" : "a Liga do Dia"} ainda{jogo === "abismo" ? "" : " hoje"}.</p>
              <Link
                href={jogo === "dex" ? "/jogos/dex-do-dia" : jogo === "grade" ? "/jogos/grade" : jogo === "duelo" ? "/jogos/duelo" : jogo === "masmorra" || jogo === "abismo" ? "/jogos/masmorra" : "/liga"}
                className="rounded-xl bg-casco px-5 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]"
              >
                Jogar agora
              </Link>
            </div>
          ) : (
            <ol className="flex flex-col gap-2">
              {mostrado.linhas.map((l) => (
                <Linha key={l.nome ?? "eu"} linha={l} jogo={jogo} />
              ))}
            </ol>
          )}
          {mostrado.minha_linha && (
            <>
              <p className="text-center text-xs text-tinta-suave">· · ·</p>
              <ol>
                <Linha linha={mostrado.minha_linha} jogo={jogo} />
              </ol>
            </>
          )}
          <p className="text-xs text-tinta-suave">
            {jogo === "dex"
              ? "Quem acertou os dois modos fica na frente; entre eles, menos palpites somados. Clique num nome para ver o perfil."
              : jogo === "abismo"
                ? "O andar mais fundo que cada um já alcançou no Abismo sem fundo (o modo infinito da Masmorra, liberado depois de conquistar os 10 andares); empate: quem chegou lá antes. Clique num nome para ver o perfil."
              : jogo === "masmorra"
                ? "Quem desceu mais fundo na Masmorra do Dia fica na frente; empate: menos passos. Clique num nome para ver o perfil."
              : jogo === "duelo"
                ? "Quem venceu o Duelo do Dia fica na frente, e entre eles quem venceu em menos rodadas; quem perdeu, pelas cartas que ficaram na mão. Clique num nome para ver o perfil."
                : jogo === "grade"
                ? "Quem preencheu mais casas fica na frente; empate: menos pontos de raridade (escolhas mais originais). Clique num nome para ver o perfil."
                : "Quem foi mais longe fica na frente; empate: menos sorteios extras. Clique num nome para ver o perfil."}
            {escopo === "todos" && " Aparecem só os 50 primeiros de quem tem perfil público."}
          </p>
          {logado && escopo === "amigos" && !mostrado.segue_alguem && (
            <p className="text-sm text-tinta-suave">Você ainda não segue ninguém.</p>
          )}
        </>
      )}

      {logado && <ProcurarAmigo />}
    </div>
  );
}
