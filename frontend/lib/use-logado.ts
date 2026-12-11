"use client";

import { useSyncExternalStore } from "react";
import { EVENTO_SESSAO, isLoggedIn } from "@/lib/auth";

// Reavalia quando a pessoa entra/sai ou volta pra aba (a sessão pode ter mudado em outra aba)
function inscrever(avisar: () => void) {
  window.addEventListener(EVENTO_SESSAO, avisar);
  window.addEventListener("focus", avisar);
  return () => {
    window.removeEventListener(EVENTO_SESSAO, avisar);
    window.removeEventListener("focus", avisar);
  };
}

/**
 * Diz se há um usuário logado, de forma segura pra hidratação:
 * no servidor é sempre "deslogado", no navegador lê o cookie de sessão.
 */
export function useLogado(): boolean {
  return useSyncExternalStore(inscrever, isLoggedIn, () => false);
}
