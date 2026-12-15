"use client";

import { useSyncExternalStore } from "react";
import { EVENTO_LENTIDAO, existeChamadaLenta } from "@/lib/api";

function inscrever(avisar: () => void) {
  window.addEventListener(EVENTO_LENTIDAO, avisar);
  return () => window.removeEventListener(EVENTO_LENTIDAO, avisar);
}

/**
 * Aviso que aparece quando o backend demora pra responder: no plano gratuito,
 * ele "dorme" quando fica parado e leva alguns segundos pra acordar.
 */
export default function AvisoServidor() {
  const lento = useSyncExternalStore(inscrever, existeChamadaLenta, () => false);
  if (!lento) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 md:bottom-4 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-2xl bg-moldura px-4 py-3 text-white shadow-[0_6px_0_0_#000] animate-[aparecer_0.3s_ease-out]"
    >
      <span className="flex gap-1" aria-hidden>
        <span className="led size-2.5 animate-pulse rounded-full bg-led-amarelo" />
        <span className="led size-2.5 animate-pulse rounded-full bg-led-amarelo [animation-delay:150ms]" />
        <span className="led size-2.5 animate-pulse rounded-full bg-led-amarelo [animation-delay:300ms]" />
      </span>
      <span className="text-sm">
        <span className="font-display font-semibold">Ligando o servidor…</span>{" "}
        <span className="text-white/70">ele estava em repouso e leva alguns segundos pra acordar.</span>
      </span>
    </div>
  );
}
