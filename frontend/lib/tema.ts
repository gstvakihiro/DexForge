"use client";

import { useSyncExternalStore } from "react";

/**
 * Tema claro/escuro.
 *
 * A classe "dark" no <html> liga o modo escuro (ver globals.css). Ela é aplicada
 * por um script no <head> antes da página aparecer (sem "piscar" branco), e
 * este módulo cuida da troca pelo botão.
 *
 * Sem escolha salva, o site segue o tema do sistema operacional.
 */

export const CHAVE_TEMA = "dexforge:tema";
const EVENTO_TEMA = "dexforge:tema";

function aplicar(escuro: boolean) {
  document.documentElement.classList.toggle("dark", escuro);
}

function inscrever(avisar: () => void) {
  window.addEventListener(EVENTO_TEMA, avisar);
  // Seguindo o sistema: acompanha se a pessoa trocar o tema do sistema com o site aberto
  const midia = window.matchMedia("(prefers-color-scheme: dark)");
  const aoMudarSistema = () => {
    let salvo: string | null = null;
    try {
      salvo = localStorage.getItem(CHAVE_TEMA);
    } catch {}
    if (!salvo) {
      aplicar(midia.matches);
      avisar();
    }
  };
  midia.addEventListener("change", aoMudarSistema);
  return () => {
    window.removeEventListener(EVENTO_TEMA, avisar);
    midia.removeEventListener("change", aoMudarSistema);
  };
}

function estaEscuro() {
  return document.documentElement.classList.contains("dark");
}

/** [modo escuro ligado?, função pra trocar] */
export function useTema(): [boolean, () => void] {
  const escuro = useSyncExternalStore(inscrever, estaEscuro, () => false);
  function alternar() {
    const novo = !estaEscuro();
    aplicar(novo);
    try {
      localStorage.setItem(CHAVE_TEMA, novo ? "escuro" : "claro");
    } catch {}
    window.dispatchEvent(new Event(EVENTO_TEMA));
  }
  return [escuro, alternar];
}

/**
 * Script que roda no <head>, antes da página aparecer: aplica o tema salvo
 * (ou o do sistema). Precisa ser texto puro, sem imports.
 */
export const SCRIPT_TEMA = `(function(){try{var s=localStorage.getItem("${CHAVE_TEMA}");var e=s?s==="escuro":window.matchMedia("(prefers-color-scheme: dark)").matches;if(e)document.documentElement.classList.add("dark");}catch(_){}})();`;
