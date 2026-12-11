/**
 * Dashboard pessoal e conquistas. Exigem login.
 */

import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";

export interface Conquista {
  codigo: string;
  emoji: string;
  titulo: string;
  descricao: string;
  meta: number;
  progresso: number;
  desbloqueada: boolean;
  desbloqueada_em: string | null;
}

export interface Dashboard {
  resumo: {
    capturados: number;
    favoritos: number;
    times: number;
    total_pokemon: number;
    conquistas_desbloqueadas: number;
    total_conquistas: number;
  };
  por_geracao: { geracao: string; label: string; regiao: string; capturados: number; total: number }[];
  por_tipo: { tipo: string; quantidade: number }[];
  recentes: {
    pokemon_id: number;
    pokemon_nome: string;
    sprite_url: string;
    favorito: boolean;
    capturado: boolean;
    quando: string;
  }[];
  conquistas: Conquista[];
  novas_conquistas: string[];
}

export async function getDashboard(): Promise<Dashboard> {
  const response = await authFetch("/me/dashboard");
  if (response.status === 401 || response.status === 403) throw new NaoAutenticadoError();
  if (!response.ok) throw new Error("Falha ao carregar o dashboard");
  return response.json();
}

// ---- Aviso de conquista nova ----
// Qualquer tela pode chamar checarConquistas() depois de uma ação; se algo
// for desbloqueado, disparamos um evento que o <ConquistaToaster/> (no layout) mostra.

export const EVENTO_CONQUISTA = "dexforge:conquistas";

export function anunciarConquistas(novas: Conquista[]) {
  if (novas.length === 0 || typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Conquista[]>(EVENTO_CONQUISTA, { detail: novas }));
}

/** Verifica conquistas no backend e anuncia as novas. Nunca lança erro (é só um extra). */
export async function checarConquistas(): Promise<void> {
  try {
    const response = await authFetch("/me/conquistas/verificar", { method: "POST" });
    if (!response.ok) return;
    const data: { novas: Conquista[] } = await response.json();
    anunciarConquistas(data.novas);
  } catch {
    // silencioso: falhar aqui não pode atrapalhar a ação principal
  }
}
