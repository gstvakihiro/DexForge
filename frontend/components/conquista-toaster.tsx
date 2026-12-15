"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EVENTO_CONQUISTA, type Conquista } from "@/lib/dashboard";
import { EVENTO_SUBIU_NIVEL, type SubidaDeNivel } from "@/lib/nivel";

const DURACAO_MS = 6000;

type Aviso =
  | { chave: string; tipo: "conquista"; conquista: Conquista }
  | { chave: string; tipo: "nivel"; subida: SubidaDeNivel };

/**
 * Mostra um aviso no canto da tela quando uma conquista é desbloqueada
 * ou quando o treinador sobe de nível.
 * Fica montado no layout, então funciona em qualquer página.
 */
export default function ConquistaToaster() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    function mostrar(itens: Aviso[]) {
      setAvisos((atuais) => [...atuais, ...itens]);
      for (const item of itens) {
        timers.current.push(
          setTimeout(() => setAvisos((atuais) => atuais.filter((a) => a.chave !== item.chave)), DURACAO_MS)
        );
      }
    }
    function aoReceberConquistas(e: Event) {
      const novas = (e as CustomEvent<Conquista[]>).detail;
      mostrar(novas.map((c) => ({ chave: `${c.codigo}-${Date.now()}`, tipo: "conquista", conquista: c })));
    }
    function aoSubirNivel(e: Event) {
      const subida = (e as CustomEvent<SubidaDeNivel>).detail;
      mostrar([{ chave: `nivel-${subida.nivel}-${Date.now()}`, tipo: "nivel", subida }]);
    }
    window.addEventListener(EVENTO_CONQUISTA, aoReceberConquistas);
    window.addEventListener(EVENTO_SUBIU_NIVEL, aoSubirNivel);
    const pendentes = timers.current;
    return () => {
      window.removeEventListener(EVENTO_CONQUISTA, aoReceberConquistas);
      window.removeEventListener(EVENTO_SUBIU_NIVEL, aoSubirNivel);
      pendentes.forEach(clearTimeout);
    };
  }, []);

  if (avisos.length === 0) return null;

  return (
    // Largura presa à tela (não só em rem): com a fonte do sistema aumentada, o aviso
    // não passa da borda. No celular ocupa a largura toda, acima da barra do navegador.
    <div
      className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-80 md:bottom-4 sm:max-w-[calc(100vw-2rem)]"
      role="status"
      aria-live="polite"
    >
      {avisos.map((aviso) =>
        aviso.tipo === "conquista" ? (
          <Link
            key={aviso.chave}
            href="/dashboard#conquistas"
            className="flex min-w-0 items-center gap-3 rounded-2xl bg-moldura px-4 py-3 text-white shadow-[0_6px_0_0_#000] ring-2 ring-led-amarelo animate-[aparecer_0.3s_ease-out]"
          >
            <span className="shrink-0 text-3xl" aria-hidden>{aviso.conquista.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-led-amarelo">Conquista desbloqueada</span>
              <span className="block font-display font-semibold">{aviso.conquista.titulo}</span>
              <span className="block text-xs text-white/60">{aviso.conquista.descricao}</span>
            </span>
          </Link>
        ) : (
          <Link
            key={aviso.chave}
            href="/dashboard"
            className="flex min-w-0 items-center gap-3 rounded-2xl bg-moldura px-4 py-3 text-white shadow-[0_6px_0_0_#000] ring-2 ring-lente animate-[aparecer_0.3s_ease-out]"
          >
            <span
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-lente font-display text-lg font-bold"
              aria-hidden
            >
              {aviso.subida.nivel}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-[#8fd0ff]">Subiu para o nível {aviso.subida.nivel}</span>
              <span className="block font-display font-semibold">{aviso.subida.titulo}</span>
              <span className="block text-xs text-white/60">Novo título desbloqueado</span>
            </span>
          </Link>
        )
      )}
    </div>
  );
}
