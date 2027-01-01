"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getGoogleLoginUrl } from "@/lib/auth";
import { useLogado } from "@/lib/use-logado";
import { NaoAutenticadoError } from "@/lib/colecao";
import {
  enderecoDoPerfil,
  melhorNaLiga,
  obterPerfil,
  resultadoDaLiga,
  seguir,
  TreinadorNaoEncontradoError,
  type HojeDoTreinador,
  type Perfil,
} from "@/lib/treinador";
import { Avatar, SeloNivel } from "@/components/treinador-ui";
import { Chama } from "@/app/jogos/jogos";

type Estado = { status: "carregando" } | { status: "nao-encontrado" } | { status: "erro" } | { status: "ok"; perfil: Perfil };

function sprite(id: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

function Numero({ valor, detalhe }: { valor: string; detalhe: string }) {
  return (
    <div className="rounded-2xl bg-painel p-4">
      <p className="font-display text-2xl font-bold leading-tight text-tinta">{valor}</p>
      <p className="text-xs text-tinta-suave">{detalhe}</p>
    </div>
  );
}

function textoDoDex(h: HojeDoTreinador): string {
  if (h.classico === null && h.sombra === null) return "ainda não jogou";
  if (h.classico !== null && h.sombra !== null) return `${h.classico + h.sombra} palpites`;
  return `${h.classico ?? h.sombra} palpites (só ${h.classico !== null ? "Clássico" : "Sombra"})`;
}

function textoDoDuelo(h: HojeDoTreinador): string {
  if (h.duelo_venceu === null) return "ainda não jogou";
  return h.duelo_venceu ? `venceu em ${h.duelo_rodadas} rodadas` : `perdeu com ${h.duelo_cartas} cartas`;
}

function textoDaMasmorra(h: HojeDoTreinador): string {
  if (h.masmorra_andar === null) return "ainda não jogou";
  return h.masmorra_venceu ? "conquistou os 10 andares" : `chegou no andar ${h.masmorra_andar}`;
}

/** Quem foi melhor hoje: -1 = eu, 1 = a outra pessoa, 0 = empate ou não dá pra comparar. */
function comparar(eu: HojeDoTreinador, outro: HojeDoTreinador, jogo: "dex" | "liga" | "grade" | "duelo" | "masmorra"): number {
  if (jogo === "masmorra") {
    if (eu.masmorra_andar === null || outro.masmorra_andar === null) return 0;
    if (eu.masmorra_andar !== outro.masmorra_andar) return eu.masmorra_andar > outro.masmorra_andar ? -1 : 1;
    if (!!eu.masmorra_venceu !== !!outro.masmorra_venceu) return eu.masmorra_venceu ? -1 : 1;
    return Math.sign((eu.masmorra_passos ?? 0) - (outro.masmorra_passos ?? 0));
  }
  if (jogo === "duelo") {
    if (eu.duelo_venceu === null || outro.duelo_venceu === null) return 0;
    if (eu.duelo_venceu !== outro.duelo_venceu) return eu.duelo_venceu ? -1 : 1;
    return eu.duelo_venceu
      ? Math.sign((eu.duelo_rodadas ?? 0) - (outro.duelo_rodadas ?? 0))
      : Math.sign((outro.duelo_cartas ?? 0) - (eu.duelo_cartas ?? 0));
  }
  if (jogo === "grade") {
    if (eu.grade_acertos === null || outro.grade_acertos === null) return 0;
    if (eu.grade_acertos !== outro.grade_acertos) return eu.grade_acertos > outro.grade_acertos ? -1 : 1;
    return Math.sign((eu.grade_raridade ?? 0) - (outro.grade_raridade ?? 0));
  }
  if (jogo === "liga") {
    if (eu.liga_vitorias === null || outro.liga_vitorias === null) return 0;
    if (eu.liga_vitorias !== outro.liga_vitorias) return eu.liga_vitorias > outro.liga_vitorias ? -1 : 1;
    return Math.sign((eu.liga_rerolls ?? 0) - (outro.liga_rerolls ?? 0));
  }
  const modos = (h: HojeDoTreinador) => Number(h.classico !== null) + Number(h.sombra !== null);
  const soma = (h: HojeDoTreinador) => (h.classico ?? 0) + (h.sombra ?? 0);
  if (modos(eu) === 0 || modos(outro) === 0) return 0;
  if (modos(eu) !== modos(outro)) return modos(eu) > modos(outro) ? -1 : 1;
  return Math.sign(soma(eu) - soma(outro));
}

function HojeVocesDois({ perfil, meu }: { perfil: Perfil; meu: HojeDoTreinador }) {
  const outro = perfil.hoje;
  const linhas: { jogo: string; deles: string; meu: string; quem: number }[] = [
    { jogo: "Dex do Dia", deles: textoDoDex(outro), meu: textoDoDex(meu), quem: comparar(meu, outro, "dex") },
    {
      jogo: "Grade do Dia",
      deles: outro.grade_acertos === null ? "ainda não jogou" : `${outro.grade_acertos}/9`,
      meu: meu.grade_acertos === null ? "ainda não jogou" : `${meu.grade_acertos}/9`,
      quem: comparar(meu, outro, "grade"),
    },
    {
      jogo: "Duelo do Dia",
      deles: textoDoDuelo(outro),
      meu: textoDoDuelo(meu),
      quem: comparar(meu, outro, "duelo"),
    },
    {
      jogo: "Masmorra do Dia",
      deles: textoDaMasmorra(outro),
      meu: textoDaMasmorra(meu),
      quem: comparar(meu, outro, "masmorra"),
    },
    {
      jogo: "Liga do Dia",
      deles: outro.liga_vitorias === null ? "ainda não jogou" : resultadoDaLiga(outro.liga_vitorias),
      meu: meu.liga_vitorias === null ? "ainda não jogou" : resultadoDaLiga(meu.liga_vitorias),
      quem: comparar(meu, outro, "liga"),
    },
  ];
  return (
    <section className="rounded-2xl bg-painel p-4">
      <h2 className="mb-2 text-sm text-tinta-suave">Hoje, vocês dois</h2>
      <dl className="flex flex-col gap-2">
        {linhas.map((l) => (
          <div key={l.jogo} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
            <dt className="font-semibold text-tinta">{l.jogo}</dt>
            <dd className="text-sm text-tinta-suave">
              <span className={l.quem === 1 ? "font-semibold text-emerald-600 dark:text-emerald-400" : ""}>
                @{perfil.nome}: {l.deles}
              </span>
              {" · "}
              <span className={l.quem === -1 ? "font-semibold text-emerald-600 dark:text-emerald-400" : ""}>você: {l.meu}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function PerfilDoTreinador({ nome }: { nome: string }) {
  const logado = useLogado();
  const [estado, setEstado] = useState<Estado>({ status: "carregando" });
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    obterPerfil(nome)
      .then((perfil) => {
        if (!cancelado) setEstado({ status: "ok", perfil });
      })
      .catch((e) => {
        if (cancelado) return;
        setEstado({ status: e instanceof TreinadorNaoEncontradoError ? "nao-encontrado" : "erro" });
      });
    return () => {
      cancelado = true;
    };
  }, [nome, logado]);

  if (estado.status === "carregando") {
    return (
      <div className="mx-auto flex max-w-2xl animate-pulse flex-col gap-4">
        <div className="h-20 rounded-2xl bg-painel" />
        <div className="h-12 rounded-2xl bg-painel" />
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-painel" />
          ))}
        </div>
      </div>
    );
  }
  if (estado.status !== "ok") {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <p className="text-tinta-suave">
          {estado.status === "nao-encontrado"
            ? `Não existe treinador @${nome}, ou o perfil dele é privado.`
            : "Não deu pra carregar esse perfil agora. Tenta de novo em instantes."}
        </p>
        <Link href="/jogos/placar" className="text-sm font-semibold text-tinta hover:underline">
          Ver o placar de hoje
        </Link>
      </div>
    );
  }

  const { perfil } = estado;

  async function alternarSeguir() {
    setSalvando(true);
    setAviso(null);
    try {
      await seguir(perfil.nome, !perfil.eu_sigo);
      setEstado({
        status: "ok",
        perfil: { ...perfil, eu_sigo: !perfil.eu_sigo, seguidores: perfil.seguidores + (perfil.eu_sigo ? -1 : 1) },
      });
    } catch (e) {
      setAviso(e instanceof NaoAutenticadoError ? "Entre com sua conta para seguir." : "Não deu pra salvar agora.");
    } finally {
      setSalvando(false);
    }
  }

  async function compartilhar() {
    const url = enderecoDoPerfil(perfil.nome);
    const texto = `Perfil de treinador de @${perfil.nome} no DexForge`;
    try {
      if (navigator.share) {
        await navigator.share({ title: texto, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setAviso("Endereço copiado.");
    } catch {
      // A pessoa fechou a janela de compartilhar: nada a fazer
    }
  }

  const botao = "flex-1 rounded-xl py-2.5 font-display font-semibold transition-colors";

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3 text-sm text-tinta-suave">
        <Link href={perfil.sou_eu ? "/dashboard" : "/jogos/placar"} className="hover:text-tinta">
          ‹ {perfil.sou_eu ? "Painel" : "Placar"}
        </Link>
        <span className="truncate">/treinador/{perfil.nome}</span>
      </div>

      <header className="flex items-center gap-4">
        <Avatar nome={perfil.nome} tamanho="lg" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-3xl font-bold text-tinta">@{perfil.nome}</h1>
          <p className="flex items-center gap-2 text-sm text-tinta-suave">
            <SeloNivel nivel={perfil.nivel} />
            <span className="truncate">{perfil.titulo}</span>
          </p>
          <p className="mt-0.5 text-xs text-tinta-suave">
            {perfil.seguidores} {perfil.seguidores === 1 ? "seguidor" : "seguidores"} · segue {perfil.seguindo}
          </p>
        </div>
      </header>

      <div className="flex gap-3">
        {perfil.sou_eu ? (
          <Link href="/dashboard/treinador" className={`${botao} border-2 border-tinta text-center text-tinta hover:bg-tinta/5`}>
            Editar perfil
          </Link>
        ) : logado ? (
          <button
            onClick={alternarSeguir}
            disabled={salvando}
            aria-pressed={perfil.eu_sigo}
            className={`${botao} ${perfil.eu_sigo ? "border-2 border-tinta text-tinta hover:bg-tinta/5" : "bg-lente text-white"} disabled:opacity-60`}
          >
            {perfil.eu_sigo ? "Seguindo" : "Seguir"}
          </button>
        ) : (
          <a href={getGoogleLoginUrl()} className={`${botao} border-2 border-tinta text-center text-tinta hover:bg-tinta/5`}>
            Entrar para seguir
          </a>
        )}
        <button
          onClick={compartilhar}
          className={`${botao} bg-casco text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]`}
        >
          Compartilhar
        </button>
      </div>
      {aviso && <p className="text-sm text-tinta-suave" role="status">{aviso}</p>}

      {perfil.meu_hoje && <HojeVocesDois perfil={perfil} meu={perfil.meu_hoje} />}

      <div className="grid grid-cols-2 gap-3">
        <Numero valor={String(perfil.capturados)} detalhe={`de ${perfil.total_pokemon} na Pokédex`} />
        <Numero valor={`${perfil.conquistas} de ${perfil.total_conquistas}`} detalhe="conquistas" />
        <Numero
          valor={`${perfil.sequencia_dex} ${perfil.sequencia_dex === 1 ? "dia" : "dias"}`}
          detalhe="sequência no Dex do Dia"
        />
        <Numero
          valor={perfil.melhor_liga === null ? "—" : melhorNaLiga(perfil.melhor_liga)}
          detalhe={perfil.melhor_liga === null ? "ainda não jogou a Liga" : "melhor na Liga"}
        />
        <Numero
          valor={String(perfil.grades_completas)}
          detalhe={perfil.grades_completas === 1 ? "Grade do Dia completa" : "Grades do Dia completas"}
        />
        <Numero
          valor={perfil.recorde_maior_menor === null ? "—" : String(perfil.recorde_maior_menor)}
          detalhe={perfil.recorde_maior_menor === null ? "ainda não jogou o Maior ou Menor" : "recorde no Maior ou Menor"}
        />
        <Numero
          valor={String(perfil.vitorias_duelo)}
          detalhe={perfil.vitorias_duelo === 1 ? "vitória no Duelo de stats" : "vitórias no Duelo de stats"}
        />
        <Numero
          valor={perfil.recorde_masmorra === null ? "—" : perfil.recorde_masmorra >= 10 ? "10 de 10" : `andar ${perfil.recorde_masmorra}`}
          detalhe={perfil.recorde_masmorra === null ? "ainda não desceu na Masmorra" : "mais fundo na Masmorra"}
        />
        {perfil.recorde_abismo !== null && (
          <Numero valor={`andar ${perfil.recorde_abismo}`} detalhe="mais fundo no Abismo sem fundo" />
        )}
      </div>

      {perfil.sequencia_dex >= 3 && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-[#B7791F] dark:text-[#FFD27A]">
          <Chama /> Acertando o Dex do Dia há {perfil.sequencia_dex} dias seguidos
        </p>
      )}

      {perfil.time.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm text-tinta-suave">
            Time favorito{perfil.time_favorito ? `: ${perfil.time_favorito}` : ""}
          </h2>
          <ul className="grid grid-cols-6 gap-2">
            {perfil.time.map((m) => (
              <li key={m.pokemon_id}>
                <Link
                  href={`/pokemon/${m.pokemon_nome}`}
                  title={m.pokemon_nome}
                  className="flex aspect-square items-center justify-center rounded-xl bg-painel hover:ring-2 hover:ring-tinta/20"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sprite(m.pokemon_id)} alt={m.pokemon_nome} className="size-full object-contain [image-rendering:pixelated]" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {perfil.conquistas_recentes.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm text-tinta-suave">Conquistas recentes</h2>
          <ul className="flex flex-wrap items-center gap-2">
            {perfil.conquistas_recentes.map((c) => (
              <li key={c.codigo} className="flex items-center gap-2 rounded-xl bg-painel px-3 py-2 text-sm text-tinta">
                <span aria-hidden>{c.emoji}</span>
                {c.titulo}
              </li>
            ))}
            {perfil.mais_conquistas > 0 && <li className="text-sm text-tinta-suave">+{perfil.mais_conquistas}</li>}
          </ul>
        </section>
      )}
    </div>
  );
}
