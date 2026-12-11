/**
 * Acesso à API do DexForge.
 *
 * Todas as chamadas vão para /api no próprio domínio do site; o Next.js
 * repassa para o backend (ver "rewrites" no next.config.ts).
 *
 * No plano gratuito do Railway, o backend "dorme" quando fica parado e leva
 * alguns segundos para acordar. Quando uma resposta demora, avisamos a
 * interface (evento "dexforge:lento") pra ela explicar a espera.
 */

export const API = "/api";

export const EVENTO_LENTIDAO = "dexforge:lento";
const LIMITE_MS = 2500;

let lentas = 0;

function avisar() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_LENTIDAO));
}

/** Há alguma chamada demorando agora? */
export function existeChamadaLenta(): boolean {
  return lentas > 0;
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  let marcada = false;
  const timer = setTimeout(() => {
    marcada = true;
    lentas++;
    avisar();
  }, LIMITE_MS);
  try {
    return await fetch(`${API}${path}`, init);
  } finally {
    clearTimeout(timer);
    if (marcada) {
      lentas--;
      avisar();
    }
  }
}
