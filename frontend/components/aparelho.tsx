"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getGoogleLoginUrl } from "@/lib/auth";
import { useLogado } from "@/lib/use-logado";
import { useEffect, useState } from "react";
import { EVENTO_NIVEL_MUDOU, getNivel } from "@/lib/nivel";
import InterruptorTema from "@/components/botao-tema";

const NAVEGACAO = [
  { href: "/pokemon", label: "Pokédex" },
  { href: "/comparar", label: "Comparar" },
  { href: "/times", label: "Times" },
  { href: "/colecao", label: "Coleção" },
  { href: "/liga", label: "Liga" },
];

interface Props {
  children: React.ReactNode;
}

/**
 * A "carcaça" do DexForge: topo vermelho com lente, LEDs e navegação,
 * uma dobradiça em degrau, e a tela (onde fica o conteúdo de cada página).
 */
export default function Aparelho({ children }: Props) {
  const pathname = usePathname();
  const logado = useLogado();
  const nivel = useNivelDoTopo(logado);

  function ativo(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen bg-carcaca px-2 pb-4 pt-3 sm:px-5 sm:pb-6 sm:pt-5">
      <div className="mx-auto max-w-6xl">
        {/* Topo do aparelho */}
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1 sm:flex-nowrap sm:gap-5 sm:px-2">
          <Link href="/" aria-label="DexForge, página inicial" className="flex shrink-0 items-center gap-3 sm:gap-4">
            <span className="lente block size-10 rounded-full sm:size-14" aria-hidden />
            <span className="hidden gap-1.5 self-start pt-1 sm:flex" aria-hidden>
              <span className="led block size-3 rounded-full bg-led-vermelho" />
              <span className="led block size-3 rounded-full bg-led-amarelo" />
              <span className="led block size-3 rounded-full bg-led-verde" />
            </span>
            <span className="font-display text-[22px] font-bold tracking-tight text-white sm:text-[28px]">
              DexForge
            </span>
          </Link>

          <nav aria-label="Principal" className="ml-auto hidden items-center gap-1 md:flex">
            {NAVEGACAO.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={ativo(item.href) ? "page" : undefined}
                className={`rounded-full px-4 py-2 font-display text-[15px] font-semibold transition-colors ${
                  ativo(item.href)
                    ? "bg-white text-casco"
                    : "text-white/85 hover:bg-carcaca-sombra hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2.5 sm:gap-3 md:ml-2">
            <InterruptorTema />
            {logado ? (
              <Link
                href="/dashboard"
                aria-current={ativo("/dashboard") ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3.5 py-2 font-display text-[15px] font-semibold ring-2 ring-inset transition-colors sm:px-4 ${
                  ativo("/dashboard")
                    ? "bg-white text-casco ring-white"
                    : "text-white ring-white/60 hover:bg-white hover:text-casco"
                }`}
              >
                {nivel !== null && (
                  <span
                    className={`mr-1.5 inline-flex min-w-6 items-center justify-center rounded-full px-1.5 text-xs leading-5 ${
                      ativo("/dashboard") ? "bg-casco text-white" : "bg-white/20"
                    }`}
                    title={`Nível ${nivel}`}
                  >
                    <span className="sr-only">Nível </span>
                    {nivel}
                  </span>
                )}
                {/* No celular só "Painel", pra caber com a fonte do sistema aumentada */}
                <span className="sm:hidden">Painel</span>
                <span className="hidden sm:inline">Meu painel</span>
              </Link>
            ) : (
              <a
                href={getGoogleLoginUrl()}
                className="whitespace-nowrap rounded-full bg-white px-3.5 py-2 font-display text-[15px] font-semibold text-casco hover:bg-tela sm:px-4"
              >
                Entrar
              </a>
            )}
          </div>
        </header>

        {/* Navegação no celular: uma linha de "botões" logo abaixo do topo */}
        <nav aria-label="Principal" className="mt-3 flex gap-1 overflow-x-auto px-1 md:hidden">
          {NAVEGACAO.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={ativo(item.href) ? "page" : undefined}
              className={`shrink-0 rounded-full px-3.5 py-1.5 font-display text-sm font-semibold ${
                ativo(item.href) ? "bg-white text-casco" : "bg-carcaca-sombra/60 text-white"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Dobradiça: a linha em degrau do topo do aparelho */}
        <svg
          className="mt-3 block h-5 w-full sm:mt-4 sm:h-6"
          viewBox="0 0 1000 24"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path
            d="M0 3 H330 L370 21 H1000"
            fill="none"
            stroke="var(--color-carcaca-sombra)"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Moldura + tela */}
        <div className="mt-2 rounded-[26px] bg-moldura p-2 shadow-[0_10px_0_0_var(--color-carcaca-sombra)] sm:rounded-[34px] sm:p-3">
          <main className="ligar-tela min-h-[70vh] rounded-[18px] bg-tela px-4 py-6 sm:rounded-[24px] sm:px-8 sm:py-9">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

/** Nível do treinador pro selo do topo. Atualiza quando alguma ação muda o XP. */
function useNivelDoTopo(logado: boolean): number | null {
  const [nivel, setNivel] = useState<number | null>(null);

  useEffect(() => {
    if (!logado) return;
    let cancelado = false;
    const buscar = () =>
      getNivel()
        .then((n) => {
          if (!cancelado) setNivel(n.nivel);
        })
        .catch(() => {});
    buscar();
    window.addEventListener(EVENTO_NIVEL_MUDOU, buscar);
    return () => {
      cancelado = true;
      window.removeEventListener(EVENTO_NIVEL_MUDOU, buscar);
    };
  }, [logado]);

  return logado ? nivel : null;
}
