"use client";

import type { CSSProperties } from "react";
import type { EventoGolpe, Lado, ResultadoBatalha } from "@/lib/liga/batalha";
import { corDoTipo } from "@/lib/pokemon";
import type { PokemonLiga } from "@/lib/liga/dados";

function sprite(id: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

function nome(p: PokemonLiga) {
  return p.nome.charAt(0).toUpperCase() + p.nome.slice(1);
}

function corDaVida(v: number) {
  return v > 0.5 ? "var(--color-led-verde)" : v > 0.2 ? "var(--color-led-amarelo)" : "var(--color-led-vermelho)";
}

/** Tudo o que a arena precisa mostrar depois de `passo` golpes. */
export function estadoNoPasso(batalha: ResultadoBatalha | null, passo: number) {
  const vida: Record<Lado, number[]> = { jogador: Array(6).fill(1), adversario: Array(6).fill(1) };
  // Quem está em campo: o nocauteado continua na arena durante o golpe que o derrubou (pra animar a queda)
  const emCampo: Record<Lado, number> = { jogador: 0, adversario: 0 };
  const golpes = batalha?.golpes ?? [];
  for (let i = 0; i < passo && i < golpes.length; i++) {
    const g = golpes[i];
    vida[g.defensor.lado][g.defensor.indice] = g.vidaDefensor;
    if (g.nocaute && i < passo - 1) emCampo[g.defensor.lado]++;
  }
  const atual: EventoGolpe | null = passo > 0 ? (golpes[passo - 1] ?? null) : null;
  return { vida, emCampo, atual };
}

/* ---- Salões de batalha em pixel art: tudo numa grade de 120×78 "pixels" ---- */
const LARGURA = 120;
const ALTURA = 78;
const CHAO = 44; // linha onde a parede encontra o piso

function misturar(a: string, b: string, t: number): string {
  const ca = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const cb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${ca.map((v, i) => Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

const DOURADO = "#e8c25a";

/** Cores do salão: neutro pro Rival, a cor do tipo pros temáticos, roxo e dourado pro Campeão. */
function temaDoSalao(estagio: number, tipo: string | null) {
  const base = tipo ? corDoTipo(tipo).toLowerCase() : estagio >= 4 ? "#7048b8" : "#7c8ca3";
  const luxo = estagio >= 2; // Elite, Mestre e Campeão
  return {
    parede: misturar(base, "#1b2030", 0.5),
    paredeFundo: misturar(base, "#10131c", 0.72),
    pilar: misturar(base, "#0c0f16", 0.6),
    friso: luxo ? DOURADO : misturar(base, "#ffffff", 0.35),
    faixa: misturar(base, "#ffffff", 0.08),
    piso: [misturar(base, "#f3efe4", estagio >= 4 ? 0.25 : 0.6), misturar(base, "#f3efe4", estagio >= 4 ? 0.15 : 0.48)],
    linha: estagio >= 4 ? DOURADO : "#ffffff",
    luxo,
    campeao: estagio >= 4,
  };
}

function Salao({ estagio, tipo }: { estagio: number; tipo: string | null }) {
  const t = temaDoSalao(estagio, tipo);
  // Piso em faixas que engrossam pra baixo: dá uma noção de perspectiva
  const faixasDoPiso: { y: number; h: number }[] = [];
  for (let y = CHAO, h = 2; y < ALTURA; y += h, h = Math.min(h + 1, 6)) faixasDoPiso.push({ y, h });
  const pilares = t.luxo ? [4, 30, 86, 112] : [10, 106];

  return (
    <svg
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      preserveAspectRatio="xMidYMax slice"
      shapeRendering="crispEdges"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      {/* Parede: mais escura no alto */}
      <rect width={LARGURA} height={CHAO} fill={t.paredeFundo} />
      <rect y="14" width={LARGURA} height={CHAO - 14} fill={t.parede} />
      {/* Painéis da parede */}
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={i * 15 + 2} y="18" width="11" height="20" fill={misturar(t.parede, "#000000", 0.12)} />
      ))}
      {/* Estandarte no centro, com a cor do tema */}
      <rect x="52" y="4" width="16" height="26" fill={t.faixa} />
      <rect x="52" y="4" width="16" height="2" fill={t.friso} />
      <rect x="52" y="30" width="4" height="3" fill={t.faixa} />
      <rect x="64" y="30" width="4" height="3" fill={t.faixa} />
      <rect x="57" y="13" width="6" height="6" fill={t.friso} opacity="0.9" />
      <rect x="58" y="14" width="4" height="4" fill={t.faixa} />
      {/* Pilares */}
      {pilares.map((x) => (
        <g key={x}>
          <rect x={x} y="0" width="5" height={CHAO} fill={t.pilar} />
          <rect x={x + 1} y="0" width="1" height={CHAO} fill="#ffffff" opacity="0.1" />
          <rect x={x - 1} y="12" width="7" height="2" fill={t.friso} opacity={t.luxo ? 1 : 0.5} />
          <rect x={x - 1} y={CHAO - 3} width="7" height="3" fill={t.friso} opacity={t.luxo ? 1 : 0.5} />
        </g>
      ))}
      {/* Rodapé */}
      <rect y={CHAO - 2} width={LARGURA} height="2" fill={t.friso} opacity={t.luxo ? 0.9 : 0.4} />

      {/* Piso */}
      {faixasDoPiso.map(({ y, h }, i) => (
        <rect key={y} y={y} width={LARGURA} height={h} fill={t.piso[i % 2]} />
      ))}
      {/* Marcações da quadra: bordas e linha do meio */}
      <g fill={t.linha} opacity="0.55">
        <rect x="8" y={CHAO + 4} width="104" height="1" />
        <rect x="4" y={ALTURA - 4} width="112" height="1" />
        <rect x="59" y={CHAO + 4} width="2" height={ALTURA - CHAO - 8} />
        {/* Laterais em "degrau" pra acompanhar a perspectiva */}
        {Array.from({ length: 6 }, (_, i) => (
          <g key={i}>
            <rect x={8 - Math.round(i * 0.8)} y={CHAO + 5 + i * 4.5} width="1" height="5" />
            <rect x={111 + Math.round(i * 0.8)} y={CHAO + 5 + i * 4.5} width="1" height="5" />
          </g>
        ))}
      </g>

      {/* Holofotes */}
      {(t.campeao ? [22, 60, 98] : [30, 90]).map((x) => (
        <g key={x} fill="#ffffff" opacity={t.campeao ? 0.09 : 0.06}>
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={x - 2 - i * 1.6} y={i * 7.8} width={4 + i * 3.2} height="8" />
          ))}
        </g>
      ))}
      {t.campeao &&
        [8, 26, 44, 76, 94, 112].map((x) => <rect key={x} x={x} y="2" width="2" height="2" fill={DOURADO} />)}
    </svg>
  );
}

/** Sombra em pixels sob o Pokémon (uma elipse "em escada"). */
function Plataforma() {
  const linhas = [
    [5, 14], [1, 22], [0, 24], [2, 20],
  ];
  return (
    <svg
      viewBox="0 0 24 4"
      shapeRendering="crispEdges"
      className="absolute bottom-[-2%] left-1/2 w-[80%] max-w-36 -translate-x-1/2"
      aria-hidden
    >
      {linhas.map(([x, w], y) => (
        <rect key={y} x={x} y={y} width={w} height="1" fill="#000000" opacity={y === 0 || y === 3 ? 0.14 : 0.22} />
      ))}
    </svg>
  );
}

function Coluna({
  time,
  vida,
  emCampo,
  rotulo,
}: {
  time: PokemonLiga[];
  vida: number[];
  emCampo: number;
  rotulo: string;
}) {
  return (
    <ol aria-label={rotulo} className="flex flex-col justify-center gap-1 sm:gap-1.5">
      {time.map((p, i) => {
        const caido = vida[i] === 0;
        return (
          <li
            key={`${p.id}-${i}`}
            title={`${nome(p)}${caido ? " (nocauteado)" : ""}`}
            className={`flex w-8 flex-col items-center rounded-lg p-0.5 sm:w-12 ${
              i === emCampo && !caido ? "bg-white/25 ring-2 ring-white" : "bg-white/10"
            } ${caido ? "opacity-30 grayscale" : ""}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sprite(p.id)} alt={nome(p)} className="aspect-square w-full object-contain [image-rendering:pixelated]" />
            <span className="mb-0.5 h-1 w-[85%] overflow-hidden rounded-full bg-black/40" aria-hidden>
              <span
                className="block h-full rounded-full transition-[width] duration-500"
                style={{ width: `${vida[i] * 100}%`, backgroundColor: corDaVida(vida[i]) }}
              />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Lutador({
  pokemon,
  indice,
  lado,
  vida,
  atual,
  passo,
}: {
  pokemon: PokemonLiga | undefined;
  indice: number;
  lado: Lado;
  vida: number;
  atual: EventoGolpe | null;
  passo: number;
}) {
  if (!pokemon) return <div className="flex-1" />;
  const esquerda = lado === "jogador";
  const atacando = atual?.atacante.lado === lado && atual.atacante.indice === indice;
  const apanhando = atual?.defensor.lado === lado && atual.defensor.indice === indice;
  const caiu = apanhando && atual!.nocaute;

  const animacao = caiu ? "arena-desmaio" : atacando ? "arena-investida" : apanhando ? "arena-impacto" : "";
  const aviso = apanhando
    ? atual!.critico
      ? "Crítico!"
      : atual!.efeito === "super"
        ? "Super efetivo!"
        : atual!.efeito === "pouco"
          ? "Pouco efetivo"
          : null
    : null;

  return (
    <div className="relative flex min-w-0 flex-1 flex-col items-center">
      {/* Nome e vida */}
      <div className="z-10 w-full max-w-32 rounded-lg bg-white/90 px-2 py-1 text-[#17201c] shadow-[0_2px_0_0_rgb(0_0_0/0.15)]">
        <p className="truncate font-display text-[11px] font-semibold leading-tight sm:text-sm">{nome(pokemon)}</p>
        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-black/15" aria-hidden>
          <span
            className="block h-full rounded-full transition-[width] ease-out"
            style={{
              width: `${vida * 100}%`,
              backgroundColor: corDaVida(vida),
              transitionDuration: "calc(0.45s * var(--ritmo, 1))",
              transitionDelay: "calc(0.14s * var(--ritmo, 1))",
            }}
          />
        </span>
      </div>

      {/* Entrada: roda uma vez quando este Pokémon chega à arena */}
      <div
        key={`${lado}-${indice}`}
        className="arena-entrada relative mt-2 w-full"
        style={{ "--vinda": esquerda ? "-70%" : "70%" } as CSSProperties}
      >
        {/* Plataforma de terra sob o Pokémon */}
        <Plataforma />
        {/* Golpe atual: a chave muda a cada golpe pra animação recomeçar */}
        <div
          key={animacao ? passo : "parado"}
          className={animacao}
          style={
            {
              "--alcance": esquerda ? "42%" : "-42%",
              "--recuo": esquerda ? "-10px" : "10px",
            } as CSSProperties
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            // O seu Pokémon aparece de costas, como nos jogos clássicos
            src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${esquerda ? "back/" : ""}${pokemon.id}.png`}
            alt={nome(pokemon)}
            draggable={false}
            className="relative mx-auto -my-[10%] aspect-square w-[92%] max-w-32 object-contain drop-shadow-[0_6px_4px_rgb(0_0_0/0.3)] [image-rendering:pixelated] sm:max-w-40"
          />
        </div>
        {aviso && (
          <span
            key={`aviso-${passo}`}
            className="arena-texto pointer-events-none absolute left-1/2 top-1/4 whitespace-nowrap rounded-full bg-white px-2 py-0.5 font-display text-[11px] font-bold text-[#1b2a30] sm:text-sm"
          >
            {aviso}
          </span>
        )}
      </div>
    </div>
  );
}

export default function Arena({
  time,
  adversario,
  rotuloAdversario,
  batalha,
  passo,
  ritmo,
  estagio,
  tipo = null,
}: {
  /** Tipo do adversário temático: dá a cor do salão */
  tipo?: string | null;
  time: PokemonLiga[];
  adversario: PokemonLiga[];
  /** Partida atual (0 a 4): muda o céu */
  estagio: number;
  rotuloAdversario: string;
  batalha: ResultadoBatalha | null;
  passo: number;
  ritmo: number;
}) {
  const { vida, emCampo, atual } = estadoNoPasso(batalha, passo);
  const seu = time[emCampo.jogador];
  const deles = adversario[emCampo.adversario];

  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-2 sm:gap-4" style={{ "--ritmo": ritmo } as CSSProperties}>
      <div className="flex flex-col items-center gap-1.5">
        <span className="text-[11px] text-white/60 sm:text-xs">Você</span>
        <Coluna time={time} vida={vida.jogador} emCampo={emCampo.jogador} rotulo="Seu time" />
      </div>

      <div className="relative flex items-end overflow-hidden rounded-2xl px-1 pb-5 pt-2 sm:px-6 sm:pb-6">
        <Salao estagio={estagio} tipo={tipo} />
        <div className="relative flex w-full items-end gap-2 sm:gap-8">
          <Lutador pokemon={seu} indice={emCampo.jogador} lado="jogador" vida={vida.jogador[emCampo.jogador] ?? 0} atual={atual} passo={passo} />
          <Lutador
            pokemon={deles}
            indice={emCampo.adversario}
            lado="adversario"
            vida={vida.adversario[emCampo.adversario] ?? 0}
            atual={atual}
            passo={passo}
          />
        </div>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <span className="max-w-12 truncate text-[11px] text-white/60 sm:text-xs">{rotuloAdversario}</span>
        <Coluna time={adversario} vida={vida.adversario} emCampo={emCampo.adversario} rotulo={`Time do ${rotuloAdversario}`} />
      </div>
    </div>
  );
}
