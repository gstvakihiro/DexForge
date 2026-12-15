"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchCurrentUser, sair as encerrarSessao, type CurrentUser } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";
import { anunciarConquistas, getDashboard, type Conquista, type Dashboard } from "@/lib/dashboard";
import TipoBadge from "@/components/ui/tipo-badge";
import { nomeDoTipo } from "@/lib/pokemon";
import CartaoNivel from "@/components/cartao-nivel";
import CartaoPerfil from "@/components/cartao-perfil";
import { anunciarSubida, avisarQueNivelMudou } from "@/lib/nivel";

type Estado =
  | { status: "ok"; user: CurrentUser; dados: Dashboard; agora: number }
  | { status: "erro" };

const formatador = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

function tempoRelativo(iso: string, agora: number): string {
  const segundos = Math.round((new Date(iso).getTime() - agora) / 1000);
  const passos: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unidade, tamanho] of passos) {
    if (Math.abs(segundos) >= tamanho) return formatador.format(Math.round(segundos / tamanho), unidade);
  }
  return "agora mesmo";
}

function porcentagem(parte: number, total: number): string {
  if (total === 0) return "0%";
  const p = (parte / total) * 100;
  return p > 0 && p < 0.1 ? "<0.1%" : `${p.toFixed(p < 10 ? 1 : 0)}%`;
}

export default function DashboardPage() {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado | null>(null);

  useEffect(() => {
    let cancelado = false;
    fetchCurrentUser()
      .then(async (user) => {
        if (!user) {
          router.replace("/");
          return;
        }
        const dados = await getDashboard();
        // Anuncia antes do "cancelado": o backend só devolve uma conquista como
        // nova UMA vez, então mesmo se essa resposta for descartada (ex: o React
        // montando o componente duas vezes em dev), o aviso não pode se perder.
        anunciarConquistas(dados.conquistas.filter((c) => dados.novas_conquistas.includes(c.codigo)));
        if (dados.subiu_para) anunciarSubida(dados.subiu_para);
        // O Painel recalcula conquistas (que dão XP): o selo do topo se atualiza
        avisarQueNivelMudou();
        if (cancelado) return;
        setEstado({ status: "ok", user, dados, agora: Date.now() });
      })
      .catch((e) => {
        if (cancelado) return;
        if (e instanceof NaoAutenticadoError) router.replace("/");
        else setEstado({ status: "erro" });
      });
    return () => {
      cancelado = true;
    };
  }, [router]);

  async function sair() {
    await encerrarSessao();
    router.replace("/");
  }

  if (!estado) {
    return (
      <div>
        <div className="max-w-5xl mx-auto animate-pulse flex flex-col gap-6">
          <div className="h-16 w-72 bg-painel rounded-xl" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 bg-painel border-2 border-tinta/10 rounded-2xl" />
            ))}
          </div>
          <div className="h-72 bg-painel border-2 border-tinta/10 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (estado.status === "erro") {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <p className="text-tinta-suave">Não conseguimos carregar seu painel agora. Tenta de novo em instantes.</p>
        <Link href="/pokemon" className="text-sm text-alerta hover:underline">
          Abrir a Pokédex
        </Link>
      </div>
    );
  }

  const { user, dados, agora } = estado;
  const { resumo } = dados;
  const maiorTipo = Math.max(1, ...dados.por_tipo.map((t) => t.quantidade));
  const conquistasOrdenadas = [...dados.conquistas].sort(
    (a, b) => Number(b.desbloqueada) - Number(a.desbloqueada)
  );

  return (
    <div>
      <div className="max-w-5xl mx-auto flex flex-col gap-8">
        {/* Cabeçalho */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {user.avatar_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatar_url}
                alt=""
                className="w-14 h-14 rounded-full border-2 border-tinta/15"
                referrerPolicy="no-referrer"
              />
            )}
            <div>
              <h1 className="font-display text-4xl font-bold tracking-tight">Olá, {user.nome.split(" ")[0]}!</h1>
              <p className="text-sm text-tinta-suave">{user.email}</p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-4 text-sm text-tinta-suave">
            <button
              onClick={sair}
              className="rounded-xl border-2 border-tinta/15 bg-painel px-4 py-2 font-display font-semibold text-tinta hover:border-casco hover:text-casco"
            >
              Sair da conta
            </button>
          </nav>
        </header>

        <CartaoNivel key={dados.nivel.xp} inicial={dados.nivel} />

        <CartaoPerfil />

        {/* Números principais */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Tile
            rotulo="Capturados"
            valor={resumo.capturados}
            detalhe={`de ${resumo.total_pokemon} · ${porcentagem(resumo.capturados, resumo.total_pokemon)}`}
            href="/colecao"
          />
          <Tile rotulo="Favoritos" valor={resumo.favoritos} detalhe="Pokémon marcados" href="/colecao" />
          <Tile rotulo="Times" valor={resumo.times} detalhe="no Team Builder" href="/times" />
          <Tile
            rotulo="Conquistas"
            valor={resumo.conquistas_desbloqueadas}
            detalhe={`de ${resumo.total_conquistas} desbloqueadas`}
            href="#conquistas"
          />
        </section>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Progresso por geração */}
          <section className="bg-painel border-2 border-tinta/10 rounded-2xl p-6">
            <h2 className="font-display text-xl font-semibold mb-1">Progresso por geração</h2>
            <p className="text-xs text-tinta-suave mb-5">Pokémon capturados em cada região</p>
            <ul className="flex flex-col gap-3">
              {dados.por_geracao.map((g) => (
                <li
                  key={g.geracao}
                  className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3 text-sm rounded-md -mx-2 px-2 py-0.5 hover:bg-tinta/5"
                  title={`${g.label} (${g.regiao}): ${g.capturados} de ${g.total} · ${porcentagem(g.capturados, g.total)}`}
                >
                  <span>
                    <span className="block leading-tight">{g.regiao}</span>
                    <span className="block text-[11px] text-tinta-suave leading-tight">{g.label}</span>
                  </span>
                  <div
                    className="h-2 bg-tela-funda rounded-full overflow-hidden"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={g.total}
                    aria-valuenow={g.capturados}
                    aria-label={`${g.regiao}: ${g.capturados} de ${g.total}`}
                  >
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${(g.capturados / g.total) * 100}%` }}
                    />
                  </div>
                  <span className="text-right font-display text-xs text-tinta-suave tabular-nums">
                    {g.capturados}/{g.total}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Capturados por tipo */}
          <section className="bg-painel border-2 border-tinta/10 rounded-2xl p-6">
            <h2 className="font-display text-xl font-semibold mb-1">Capturados por tipo</h2>
            <p className="text-xs text-tinta-suave mb-5">
              Pokémon com dois tipos contam nos dois
            </p>
            {dados.por_tipo.length === 0 ? (
              <EstadoVazio texto="Marque Pokémon como capturados pra ver a distribuição por tipo." />
            ) : (
              <ul className="flex flex-col gap-2">
                {dados.por_tipo.map((t) => (
                  <li
                    key={t.tipo}
                    className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3 text-sm rounded-md -mx-2 px-2 py-0.5 hover:bg-tinta/5"
                    title={`${nomeDoTipo(t.tipo)}: ${t.quantidade} capturado${t.quantidade > 1 ? "s" : ""}`}
                  >
                    <span className="justify-self-start"><TipoBadge tipo={t.tipo} tamanho="p" /></span>
                    <div className="h-2 bg-tela-funda rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-400 rounded-full"
                        style={{ width: `${(t.quantidade / maiorTipo) * 100}%` }}
                      />
                    </div>
                    <span className="text-right font-display text-xs text-tinta-suave tabular-nums">
                      {t.quantidade}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Atividade recente */}
        <section className="bg-painel border-2 border-tinta/10 rounded-2xl p-6">
          <h2 className="font-display text-xl font-semibold mb-4">Atividade recente</h2>
          {dados.recentes.length === 0 ? (
            <EstadoVazio texto="Favorite ou capture Pokémon e eles aparecem aqui." />
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {dados.recentes.map((r) => (
                <Link
                  key={r.pokemon_id}
                  href={`/pokemon/${r.pokemon_nome}`}
                  className="flex flex-col items-center gap-1 rounded-xl border-2 border-tinta/10 hover:border-tinta p-3 transition-colors"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.sprite_url} alt={r.pokemon_nome} className="w-14 h-14 object-contain" loading="lazy" />
                  <span className="text-xs font-medium capitalize text-center">{r.pokemon_nome}</span>
                  <span className="flex gap-1 font-display text-[11px] font-semibold">
                    {r.favorito && <span className="rounded-full bg-casco px-1.5 text-white" title="Favorito">♥</span>}
                    {r.capturado && <span className="rounded-full bg-contraste px-1.5 text-contraste-texto" title="Capturado">●</span>}
                  </span>
                  <span className="text-[10px] text-tinta-suave">{tempoRelativo(r.quando, agora)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Conquistas */}
        <section id="conquistas" className="scroll-mt-6">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-display text-xl font-semibold">Conquistas</h2>
            <span className="text-sm text-tinta-suave">
              {resumo.conquistas_desbloqueadas}/{resumo.total_conquistas}
            </span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {conquistasOrdenadas.map((c) => (
              <CartaoConquista key={c.codigo} conquista={c} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Tile({ rotulo, valor, detalhe, href }: { rotulo: string; valor: number; detalhe: string; href: string }) {
  return (
    <Link
      href={href}
      className="bg-painel border-2 border-tinta/10 hover:border-tinta rounded-2xl p-5 transition-colors"
    >
      <div className="text-xs text-tinta-suave mb-1">{rotulo}</div>
      <div className="font-display text-4xl font-bold tabular-nums">{valor}</div>
      <div className="text-xs text-tinta-suave mt-1">{detalhe}</div>
    </Link>
  );
}

function CartaoConquista({ conquista: c }: { conquista: Conquista }) {
  const data = c.desbloqueada_em
    ? new Date(c.desbloqueada_em).toLocaleDateString("pt-BR")
    : null;
  return (
    <div
      className={`flex gap-3 rounded-xl border p-4 ${
        c.desbloqueada
          ? "bg-amber-50 border-amber-400/70 dark:bg-amber-400/10 dark:border-amber-400/40"
          : "bg-painel border-tinta/10"
      }`}
    >
      <span className={`text-3xl ${c.desbloqueada ? "" : "grayscale opacity-40"}`} aria-hidden>
        {c.emoji}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`font-semibold text-sm ${c.desbloqueada ? "" : "text-tinta-suave"}`}>{c.titulo}</span>
          {c.desbloqueada ? (
            <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300">Desbloqueada</span>
          ) : (
            <span className="text-[11px] text-tinta-suave">Bloqueada</span>
          )}
        </div>
        <p className="text-xs text-tinta-suave mb-2">{c.descricao}</p>
        {c.desbloqueada ? (
          <p className="text-[11px] text-tinta-suave">em {data}</p>
        ) : (
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 bg-tela-funda rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400/70 rounded-full"
                style={{ width: `${(c.progresso / c.meta) * 100}%` }}
              />
            </div>
            <span className="text-[11px] font-display text-tinta-suave tabular-nums">
              {c.progresso}/{c.meta}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function EstadoVazio({ texto }: { texto: string }) {
  return (
    <div className="text-center py-6">
      <p className="text-sm text-tinta-suave mb-2">{texto}</p>
      <Link href="/pokemon" className="text-sm text-alerta hover:underline">
        Explorar a Pokédex
      </Link>
    </div>
  );
}
