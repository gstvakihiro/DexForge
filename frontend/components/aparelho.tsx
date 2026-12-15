"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getGoogleLoginUrl } from "@/lib/auth";
import { useLogado } from "@/lib/use-logado";
import { useEffect, useState } from "react";
import { EVENTO_NIVEL_MUDOU, getNivel } from "@/lib/nivel";
import InterruptorTema from "@/components/botao-tema";

// Ícones da barra de navegação do celular (traço, na cor do texto)
const ICONES: Record<string, React.ReactNode> = {
  "/pokemon": (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 L21 21" />
    </>
  ),
  "/comparar": (
    <>
      <rect x="3" y="4" width="7" height="16" rx="2" />
      <rect x="14" y="4" width="7" height="16" rx="2" />
    </>
  ),
  "/times": (
    <>
      <circle cx="8" cy="8" r="3.5" />
      <circle cx="17" cy="9" r="2.8" />
      <path d="M2.5 20 C3 15.5 13 15.5 13.5 20 M14 15.2 C17.5 14.3 21.2 15.8 21.5 20" />
    </>
  ),
  "/colecao": <path d="M12 20 C6 16 3 12.5 3 9 A4.5 4.5 0 0 1 12 6.5 A4.5 4.5 0 0 1 21 9 C21 12.5 18 16 12 20 Z" />,
  "/jogos": (
    <>
      <rect x="2.5" y="7" width="19" height="11" rx="5" />
      <path d="M7.5 10.5 V14.5 M5.5 12.5 H9.5" />
      <circle cx="15.5" cy="11.5" r="0.8" fill="currentColor" />
      <circle cx="17.5" cy="13.5" r="0.8" fill="currentColor" />
    </>
  ),
};

const NAVEGACAO = [
  { href: "/pokemon", label: "Pokédex" },
  { href: "/comparar", label: "Comparar" },
  { href: "/times", label: "Times" },
  { href: "/colecao", label: "Coleção" },
  // A Liga e o Dex do Dia ficam dentro de Jogos
  { href: "/jogos", label: "Jogos", tambem: ["/liga"] },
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
    const extras = NAVEGACAO.find((n) => n.href === href)?.tambem ?? [];
    return [href, ...extras].some((h) => pathname === h || pathname.startsWith(`${h}/`));
  }

  return (
    // No celular, espaço embaixo pra barra de navegação fixa
    <div className="min-h-screen bg-carcaca px-2 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-5 md:pb-6">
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

      {/* Navegação no celular: barra fixa embaixo, ao alcance do polegar */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/15 bg-carcaca-sombra px-1 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
      >
        {NAVEGACAO.map((item) => {
          const atual = ativo(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={atual ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 ${atual ? "text-white" : "text-white/75"}`}
            >
              <span
                className={`flex rounded-full px-4 py-1 transition-colors ${atual ? "bg-white text-casco" : ""}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-[22px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  {ICONES[item.href]}
                </svg>
              </span>
              <span className={`max-w-full truncate text-[11px] ${atual ? "font-semibold" : "font-medium"}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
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
