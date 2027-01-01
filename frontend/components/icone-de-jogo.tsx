/**
 * Os ícones dos jogos na aba Jogos: todos do mesmo tamanho e com o mesmo
 * acabamento (cantos, brilho e borda), cada um com uma cena que mostra o jogo.
 * Os Pokémon vêm do atlas de sprites da Masmorra (um arquivo só, do próprio
 * site), então os ícones aparecem na hora e nítidos, sem depender da PokéAPI.
 */

import type { CSSProperties, ReactNode } from "react";

export type Jogo = "dex" | "grade" | "maior-menor" | "masmorra" | "duelo" | "liga";

/** Sprite do atlas (64 px, 32 por linha). `tam` e `tamSm` em px. */
function Sprite({ id, tam, tamSm, className = "", style }: { id: number; tam: number; tamSm: number; className?: string; style?: CSSProperties }) {
  const k = id - 1;
  return (
    <span
      aria-hidden
      className={`block shrink-0 [image-rendering:pixelated] [--s:var(--t)] sm:[--s:var(--tsm)] ${className}`}
      style={
        {
          "--t": `${tam}px`,
          "--tsm": `${tamSm}px`,
          width: "var(--s)",
          height: "var(--s)",
          backgroundImage: "url(/masmorra/sprites.webp)",
          backgroundRepeat: "no-repeat",
          backgroundSize: "calc(var(--s) * 32) auto",
          backgroundPosition: `calc(var(--s) * ${-(k % 32)}) calc(var(--s) * ${-Math.floor(k / 32)})`,
          ...style,
        } as CSSProperties
      }
    />
  );
}

function Moldura({ fundo, children }: { fundo: string; children: ReactNode }) {
  return (
    <div
      aria-hidden
      className="relative size-20 shrink-0 overflow-hidden rounded-[22px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12),inset_0_-10px_18px_rgb(0_0_0/0.25),0_3px_0_rgb(0_0_0/0.18)] sm:size-24"
      style={{ background: fundo }}
    >
      {children}
    </div>
  );
}

export default function IconeDeJogo({ jogo }: { jogo: Jogo }) {
  switch (jogo) {
    case "dex":
      // Uma silhueta sob o holofote e a interrogação de "quem é esse Pokémon?"
      return (
        <Moldura fundo="radial-gradient(circle at 45% 58%, #4d6a7a 0 24%, #2b3a44 50%, #1a242a 100%)">
          <Sprite id={94} tam={64} tamSm={76} className="absolute bottom-1 left-1/2 -translate-x-1/2 brightness-0" />
          <span className="absolute right-2 top-1.5 flex size-7 items-center justify-center rounded-full bg-[#ffd24a] font-display text-lg font-bold text-[#2b3a44] shadow-[0_2px_0_rgb(0_0_0/0.3)] sm:size-8 sm:text-xl">
            ?
          </span>
        </Moldura>
      );
    case "grade":
      // Uma grade 3×3 com a diagonal preenchida
      return (
        <Moldura fundo="linear-gradient(160deg, #2a4d42, #183029)">
          {/* Linhas e colunas fixas: os sprites nunca empurram a grade pra fora do ícone */}
          <div className="absolute inset-2 grid grid-cols-3 grid-rows-3 gap-1">
            {[1, 0, 0, 0, 25, 0, 0, 0, 7].map((id, i) => (
              <span key={i} className={`flex min-h-0 items-center justify-center overflow-hidden rounded-md ${id ? "bg-emerald-300/30 ring-1 ring-inset ring-emerald-200/50" : "bg-white/10"}`}>
                {id ? <Sprite id={id} tam={19} tamSm={23} /> : null}
              </span>
            ))}
          </div>
        </Moldura>
      );
    case "maior-menor":
      return <IconeMaiorOuMenor />;
    case "masmorra":
      return <IconeMasmorra />;
    case "duelo":
      // Duas cartas: a sua, virada pra cima, e a do rival, de costas
      return (
        <Moldura fundo="linear-gradient(160deg, #2f2a5a, #1c1838)">
          <span className="absolute left-2.5 top-3 h-14 w-10 rotate-[10deg] rounded-lg ring-2 ring-white/90 [background:repeating-linear-gradient(135deg,#7c4dcc_0_5px,#6540ad_5px_10px)] sm:left-3 sm:h-16 sm:w-12" />
          <span className="absolute bottom-2.5 right-2.5 flex h-14 w-10 -rotate-[8deg] items-center justify-center rounded-lg bg-[#2f6fdb] ring-2 ring-white sm:bottom-3 sm:right-3 sm:h-16 sm:w-12">
            <Sprite id={6} tam={36} tamSm={44} />
          </span>
        </Moldura>
      );
    case "liga":
      // A arena com dois Pokémon se encarando e o troféu em cima
      return (
        <Moldura fundo="linear-gradient(180deg, #4b4d36 0 55%, #34352a 55% 100%)">
          <span className="absolute inset-x-2 bottom-3 h-3 rounded-[50%] bg-black/25 sm:h-4" />
          <Sprite id={149} tam={38} tamSm={46} className="absolute bottom-3 left-0 sm:bottom-4" style={{ transform: "scaleX(-1)" }} />
          <Sprite id={248} tam={38} tamSm={46} className="absolute bottom-3 right-0 sm:bottom-4" />
          <svg viewBox="0 0 24 24" className="absolute left-1/2 top-1.5 size-6 -translate-x-1/2 sm:size-7" aria-hidden>
            <path d="M7 3h10v4a5 5 0 0 1-10 0z" fill="#ffd24a" />
            <path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4" fill="none" stroke="#ffd24a" strokeWidth="1.8" />
            <path d="M10.5 12h3v4h-3z M8 17h8v3H8z" fill="#e0a92a" />
          </svg>
        </Moldura>
      );
  }
}

/** Dois pódios de alturas diferentes: quem tem mais? O Pikachu no alto e o Snorlax embaixo,
 *  porque no Maior ou Menor o maior nem sempre é o que parece. */
function IconeMaiorOuMenor() {
  return (
    <Moldura fundo="radial-gradient(circle at 70% 18%, #7a58b8 0 12%, #4a3270 46%, #2a1c42 100%)">
      <svg viewBox="0 0 80 80" className="absolute inset-0 size-full" shapeRendering="crispEdges" aria-hidden>
        {/* raios de luz do palco */}
        <path d="M52 0 L66 0 L78 36 L60 36 Z" fill="#ffffff" opacity="0.07" />
        <path d="M30 0 L38 0 L34 50 L22 50 Z" fill="#ffffff" opacity="0.05" />
        {/* pódio baixo (o que tem menos) */}
        <rect x="5" y="56" width="31" height="24" fill="#5c43a0" />
        <rect x="5" y="56" width="31" height="3" fill="#9d86e6" />
        <rect x="32" y="59" width="4" height="21" fill="#46327f" />
        <rect x="9" y="64" width="6" height="2" fill="#7e66cc" />
        {/* pódio alto (o que tem mais) */}
        <rect x="44" y="36" width="31" height="44" fill="#e3a82f" />
        <rect x="44" y="36" width="31" height="3" fill="#ffe08a" />
        <rect x="71" y="39" width="4" height="41" fill="#b9831c" />
        {/* sombras dos Pokémon */}
        <rect x="9" y="54" width="23" height="2" fill="#000" opacity="0.3" />
        <rect x="50" y="34" width="19" height="2" fill="#000" opacity="0.3" />
      </svg>
      <Sprite id={143} tam={33} tamSm={40} className="absolute" style={{ left: "7%", bottom: "29%" }} />
      <Sprite id={25} tam={32} tamSm={38} className="absolute" style={{ right: "7%", bottom: "54%" }} />
      {/* selo de maior ou menor, na frente do pódio */}
      <span className="absolute flex h-[28px] w-[19px] -translate-x-1/2 flex-col items-center justify-center gap-[3px] rounded-full bg-white shadow-[0_2px_0_rgb(0_0_0/0.25)] sm:h-[32px] sm:w-[21px]" style={{ left: "72%", top: "58%" }}>
        <svg viewBox="0 0 10 6" className="h-[6px] w-[10px]" aria-hidden>
          <path d="M5 0 L10 6 H0 Z" fill="#1f9a55" />
        </svg>
        <svg viewBox="0 0 10 6" className="h-[6px] w-[10px]" aria-hidden>
          <path d="M0 0 H10 L5 6 Z" fill="#e0354c" />
        </svg>
      </span>
    </Moldura>
  );
}

const T = 16; // cada casa do mapa, em unidades do desenho (o ícone tem 5×5 casas)

function Pedra({ x, y }: { x: number; y: number }) {
  const ox = x * T, oy = y * T;
  return (
    <g>
      <rect x={ox} y={oy} width={T} height={T} fill="#3a3443" />
      {[[0, 0], [8, 0], [0, 8], [8, 8]].map(([dx, dy], k) => (
        <g key={k}>
          <rect x={ox + dx + 1} y={oy + dy + 1} width={6} height={6} fill={k === 1 ? "#736b80" : "#5d5668"} />
          <rect x={ox + dx + 1} y={oy + dy + 1} width={6} height={1} fill="#8a8296" />
          <rect x={ox + dx + 1} y={oy + dy + 6} width={6} height={1} fill="#2c2734" />
        </g>
      ))}
    </g>
  );
}

function Grama({ x, y }: { x: number; y: number }) {
  const ox = x * T, oy = y * T;
  const laminas = [[2, 7], [4, 10], [6, 8], [8, 11], [10, 7], [12, 9], [13, 6]];
  return (
    <g>
      <Pedra x={x} y={y} />
      <rect x={ox + 1} y={oy + 13} width={14} height={2} fill="#1d3f22" />
      {laminas.map(([lx, h], k) => (
        <g key={k}>
          <rect x={ox + lx} y={oy + 14 - h} width={1} height={h} fill="#46a04c" />
          <rect x={ox + lx} y={oy + 14 - h} width={1} height={2} fill="#9be88a" />
          <rect x={ox + lx} y={oy + 11} width={1} height={3} fill="#2e6b34" />
        </g>
      ))}
    </g>
  );
}

function Escada({ x, y }: { x: number; y: number }) {
  const ox = x * T, oy = y * T;
  return (
    <g>
      <rect x={ox} y={oy} width={T} height={T} fill="#1d1922" />
      <rect x={ox + 2} y={oy + 2} width={12} height={12} fill="#050407" />
      <rect x={ox + 2} y={oy + 2} width={12} height={2} fill="#a79eb3" />
      <rect x={ox + 3} y={oy + 5} width={10} height={2} fill="#756d80" />
      <rect x={ox + 4} y={oy + 8} width={8} height={2} fill="#4b4456" />
      <rect x={ox + 5} y={oy + 11} width={6} height={1} fill="#2d2834" />
      <rect x={ox + 1} y={oy + 1} width={14} height={1} fill="#ffc46a" opacity="0.8" />
    </g>
  );
}

/** Cantos dourados: as casas aonde dá pra andar, como no jogo */
function Cantos({ x, y }: { x: number; y: number }) {
  const ox = x * T, oy = y * T, a = 2, l = 4, c = "#ffd68c";
  const L = (px: number, py: number, w: number, h: number) => <rect x={px} y={py} width={w} height={h} fill={c} />;
  return (
    <g>
      {L(ox + a, oy + a, l, 1)}{L(ox + a, oy + a, 1, l)}
      {L(ox + T - a - l, oy + a, l, 1)}{L(ox + T - a - 1, oy + a, 1, l)}
      {L(ox + a, oy + T - a - 1, l, 1)}{L(ox + a, oy + T - a - l, 1, l)}
      {L(ox + T - a - l, oy + T - a - 1, l, 1)}{L(ox + T - a - 1, oy + T - a - l, 1, l)}
    </g>
  );
}

/** O jogo visto de cima: a chama do Charmander é a tocha que ilumina as casas em volta. */
function IconeMasmorra() {
  const escuras = [
    [1, 1], [3, 1], [1, 3], [3, 3], [2, 0], [0, 2], [4, 2], [2, 4],
  ];
  return (
    <Moldura fundo="#07060b">
      <svg viewBox="0 0 80 80" className="absolute inset-0 size-full" shapeRendering="crispEdges" aria-hidden>
        <defs>
          <pattern id="icone-masmorra-pontos" width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="1" height="1" fill="#ffffff" opacity="0.06" />
          </pattern>
          <radialGradient id="icone-masmorra-luz" cx="40" cy="42" r="40" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#07060b" stopOpacity="0" />
            <stop offset="0.4" stopColor="#07060b" stopOpacity="0" />
            <stop offset="0.62" stopColor="#07060b" stopOpacity="0.5" />
            <stop offset="0.85" stopColor="#07060b" stopOpacity="0.93" />
            <stop offset="1" stopColor="#07060b" stopOpacity="1" />
          </radialGradient>
          <radialGradient id="icone-masmorra-calor" cx="37" cy="40" r="30" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffa24a" stopOpacity="0.45" />
            <stop offset="1" stopColor="#ffa24a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="80" height="80" fill="url(#icone-masmorra-pontos)" />
        {/* casas já vistas, que a luz quase não alcança */}
        {escuras.map(([x, y]) => (
          <Pedra key={`${x}-${y}`} x={x} y={y} />
        ))}
        {/* a cruz iluminada: você no meio, grama em cima, escada à direita */}
        <Pedra x={2} y={2} />
        <Grama x={2} y={1} />
        <Pedra x={1} y={2} />
        <Escada x={3} y={2} />
        <Pedra x={2} y={3} />
        <rect width="80" height="80" fill="url(#icone-masmorra-luz)" />
        <rect width="80" height="80" fill="url(#icone-masmorra-calor)" />
        <Cantos x={3} y={2} />
        <Cantos x={2} y={1} />
        {/* sombra de quem está no meio */}
        <rect x="33" y="46" width="14" height="2" fill="#000" opacity="0.45" />
      </svg>
      <Sprite id={4} tam={30} tamSm={36} className="absolute left-1/2" style={{ top: "31%", transform: "translateX(-50%) scaleX(-1)" }} />
    </Moldura>
  );
}
