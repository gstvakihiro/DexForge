"use client";

import { useSyncExternalStore } from "react";
import { isLoggedIn } from "@/lib/auth";

const semInscricao = () => () => {};

/**
 * Diz se há um usuário logado, lendo o localStorage de forma segura pra
 * hidratação: no servidor é sempre "deslogado", no navegador lê o valor real.
 */
export function useLogado(): boolean {
  return useSyncExternalStore(semInscricao, isLoggedIn, () => false);
}
