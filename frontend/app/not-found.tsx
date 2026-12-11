import type { Metadata } from "next";
import Link from "next/link";
import RandomPokemonButton from "@/components/random-pokemon-button";

export const metadata: Metadata = {
  title: "Página não encontrada | DexForge",
};

/** 404 no estilo do aparelho: aparece pra qualquer endereço que não existe no site. */
export default function NaoEncontrado() {
  return (
    <div className="flex flex-col items-center py-12 text-center sm:py-16">
      {/* Visor "sem sinal" */}
      <div className="w-full max-w-sm rounded-3xl bg-moldura p-3" aria-hidden>
        <div className="varredura flex aspect-[5/3] flex-col items-center justify-center gap-2 rounded-2xl bg-[#1b2a30]">
          <span className="font-display text-6xl font-bold tracking-tight text-white/90 sm:text-7xl">404</span>
          <span className="flex gap-1.5">
            <span className="led size-2.5 rounded-full bg-led-vermelho" />
            <span className="led size-2.5 rounded-full bg-white/15" />
            <span className="led size-2.5 rounded-full bg-white/15" />
          </span>
        </div>
      </div>

      <h1 className="mt-8 font-display text-3xl font-bold tracking-tight text-tinta sm:text-4xl">
        Esta página não existe
      </h1>
      <p className="mt-2 max-w-md text-tinta-suave">
        O endereço pode ter sido digitado errado ou a página mudou de lugar.
      </p>

      <div className="mt-7 flex flex-wrap items-start justify-center gap-2">
        <Link
          href="/pokemon"
          className="rounded-xl bg-casco px-5 py-2.5 font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] transition-transform active:translate-y-1 active:shadow-none"
        >
          Abrir a Pokédex
        </Link>
        <RandomPokemonButton />
      </div>
      <Link href="/" className="mt-5 font-display text-sm font-semibold text-tinta-suave hover:text-tinta">
        Voltar ao início
      </Link>
    </div>
  );
}
