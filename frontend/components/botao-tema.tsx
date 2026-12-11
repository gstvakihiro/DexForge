"use client";

import { useTema } from "@/lib/tema";

/**
 * Interruptor de "luz da tela", no estilo de um botão físico do aparelho:
 * LED amarelo aceso = tela clara; apagado = modo escuro.
 */
export default function InterruptorTema() {
  const [escuro, alternar] = useTema();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={escuro}
      aria-label="Modo escuro"
      title={escuro ? "Acender a tela (modo claro)" : "Apagar a luz da tela (modo escuro)"}
      onClick={alternar}
      className="group flex items-center gap-2"
    >
      <span
        aria-hidden
        className={`led size-3 rounded-full transition-colors ${escuro ? "bg-white/25" : "bg-led-amarelo shadow-[0_0_8px_2px_rgb(255_210_63/0.6)]"}`}
      />
      <span
        aria-hidden
        className="relative h-6 w-11 rounded-full bg-carcaca-sombra shadow-[inset_0_2px_3px_rgb(0_0_0/0.35)]"
      >
        <span
          className={`absolute top-1 size-4 rounded-full bg-white shadow transition-[left] duration-200 ${escuro ? "left-6" : "left-1"}`}
        />
      </span>
    </button>
  );
}
