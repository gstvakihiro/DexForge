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
          <div className="absolute inset-2 grid grid-cols-3 gap-1">
            {[1, 0, 0, 0, 25, 0, 0, 0, 7].map((id, i) => (
              <span key={i} className={`flex items-center justify-center rounded-md ${id ? "bg-emerald-300/30 ring-1 ring-emerald-200/50" : "bg-white/10"}`}>
                {id ? <Sprite id={id} tam={22} tamSm={27} /> : null}
              </span>
            ))}
          </div>
        </Moldura>
      );
    case "maior-menor":
      // Dois Pokémon frente a frente e as setas de maior e menor
      return (
        <Moldura fundo="linear-gradient(135deg, #4a3266 0 50%, #2d2142 50% 100%)">
          <Sprite id={25} tam={40} tamSm={48} className="absolute right-0.5 top-0.5" />
          <Sprite id={143} tam={46} tamSm={56} className="absolute bottom-0 left-0" />
          <span className="absolute left-1/2 top-1/2 flex size-7 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full bg-white shadow-[0_2px_0_rgb(0_0_0/0.3)] sm:size-8">
            <svg viewBox="0 0 12 14" className="h-3.5 w-3 sm:h-4" fill="#4a3266">
              <path d="M6 0 L11 5 H1 Z M6 14 L1 9 H11 Z" />
            </svg>
          </span>
        </Moldura>
      );
    case "masmorra":
      // Chão de pedra iluminado por uma tocha, no escuro
      return (
        <Moldura fundo="radial-gradient(circle at 50% 62%, #ffb54770 0 14%, #3a2f45 38%, #0d0b12 72%)">
          <div className="absolute inset-x-0 bottom-0 grid h-5 grid-cols-4 gap-px bg-[#1c1822] sm:h-6">
            {["#5d5668", "#736b80", "#4a4454", "#5d5668"].map((c, i) => (
              <span key={i} style={{ background: c }} className="shadow-[inset_0_2px_0_rgb(255_255_255/0.15)]" />
            ))}
          </div>
          <Sprite id={41} tam={48} tamSm={58} className="absolute left-1/2 top-3 -translate-x-1/2 sm:top-3.5" />
          <span className="absolute bottom-4 right-2.5 h-3 w-2 rounded-full bg-[#ff9a3d] shadow-[0_0_10px_4px_#ffb54799] sm:bottom-5" />
        </Moldura>
      );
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
