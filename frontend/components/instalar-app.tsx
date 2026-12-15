"use client";

import { useEffect, useState } from "react";

/** Evento que o Chrome/Edge disparam quando o site pode ser instalado. */
interface EventoInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Botão "Instalar o app". Só aparece onde o navegador oferece instalação
 * (Android e computador com Chrome ou Edge) e some depois de instalado.
 * No iPhone a instalação é pelo menu Compartilhar › Adicionar à Tela de Início.
 */
export default function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);

  useEffect(() => {
    function aoPoderInstalar(e: Event) {
      e.preventDefault(); // guarda pra mostrar o nosso botão em vez do aviso do navegador
      setEvento(e as EventoInstalar);
    }
    function aoInstalar() {
      setEvento(null);
    }
    window.addEventListener("beforeinstallprompt", aoPoderInstalar);
    window.addEventListener("appinstalled", aoInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", aoPoderInstalar);
      window.removeEventListener("appinstalled", aoInstalar);
    };
  }, []);

  if (!evento) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        await evento.prompt();
        const { outcome } = await evento.userChoice;
        if (outcome === "accepted") setEvento(null);
      }}
      className="flex items-center gap-2 self-start rounded-xl border-2 border-tinta bg-painel px-4 py-2.5 font-display font-semibold text-tinta hover:bg-tela"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3 V15 M7 10 L12 15 L17 10 M5 20 H19" />
      </svg>
      Instalar o app
    </button>
  );
}
