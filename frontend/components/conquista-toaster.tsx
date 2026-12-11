"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EVENTO_CONQUISTA, type Conquista } from "@/lib/dashboard";

const DURACAO_MS = 6000;

interface Aviso {
  chave: string;
  conquista: Conquista;
}

/**
 * Mostra um aviso no canto da tela quando uma conquista é desbloqueada.
 * Fica montado no layout, então funciona em qualquer página.
 */
export default function ConquistaToaster() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    function aoReceber(e: Event) {
      const novas = (e as CustomEvent<Conquista[]>).detail;
      const itens = novas.map((c) => ({ chave: `${c.codigo}-${Date.now()}`, conquista: c }));
      setAvisos((atuais) => [...atuais, ...itens]);
      for (const item of itens) {
        timers.current.push(
          setTimeout(() => setAvisos((atuais) => atuais.filter((a) => a.chave !== item.chave)), DURACAO_MS)
        );
      }
    }
    window.addEventListener(EVENTO_CONQUISTA, aoReceber);
    const pendentes = timers.current;
    return () => {
      window.removeEventListener(EVENTO_CONQUISTA, aoReceber);
      pendentes.forEach(clearTimeout);
    };
  }, []);

  if (avisos.length === 0) return null;

  return (
    // Largura presa à tela (não só em rem): com a fonte do sistema aumentada, o aviso
    // não passa da borda. No celular ocupa a largura toda, acima da barra do navegador.
    <div
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-80 sm:max-w-[calc(100vw-2rem)]"
      role="status"
      aria-live="polite"
    >
      {avisos.map(({ chave, conquista }) => (
        <Link
          key={chave}
          href="/dashboard#conquistas"
          className="flex min-w-0 items-center gap-3 rounded-2xl bg-moldura px-4 py-3 text-white shadow-[0_6px_0_0_#000] ring-2 ring-led-amarelo animate-[aparecer_0.3s_ease-out]"
        >
          <span className="shrink-0 text-3xl" aria-hidden>{conquista.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-led-amarelo">Conquista desbloqueada</span>
            <span className="block font-display font-semibold">{conquista.titulo}</span>
            <span className="block text-xs text-white/60">{conquista.descricao}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
