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
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs" role="status" aria-live="polite">
      {avisos.map(({ chave, conquista }) => (
        <Link
          key={chave}
          href="/dashboard#conquistas"
          className="flex items-center gap-3 bg-neutral-900 border border-amber-400/50 shadow-2xl shadow-amber-500/10 rounded-xl px-4 py-3 text-white animate-[aparecer_0.3s_ease-out]"
        >
          <span className="text-3xl">{conquista.emoji}</span>
          <span>
            <span className="block text-[11px] uppercase tracking-wider text-amber-300">Conquista desbloqueada!</span>
            <span className="block font-semibold text-sm">{conquista.titulo}</span>
            <span className="block text-xs text-neutral-400">{conquista.descricao}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
