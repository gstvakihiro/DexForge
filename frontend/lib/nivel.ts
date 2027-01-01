/**
 * Nível, XP e títulos do treinador. Exigem login.
 */

import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";

export interface Nivel {
  nivel: number;
  titulo: string;
  xp: number;
  xp_do_nivel: number;
  xp_do_proximo: number | null;
  fontes: { pokedex: number; geracoes: number; conquistas: number; liga: number; dex: number; grade: number; maior_menor: number; duelo: number; masmorra: number };
  nivel_maximo: number;
  titulo_escolhido: number | null;
  titulos: { nivel: number; titulo: string; desbloqueado: boolean }[];
}

export interface SubidaDeNivel {
  nivel: number;
  titulo: string;
}

async function ler(r: Response): Promise<Nivel> {
  if (r.status === 401 || r.status === 403) throw new NaoAutenticadoError();
  if (!r.ok) {
    const corpo = await r.json().catch(() => null);
    throw new Error(typeof corpo?.detail === "string" ? corpo.detail : "Não deu pra falar com o servidor");
  }
  return r.json();
}

export async function getNivel(): Promise<Nivel> {
  return ler(await authFetch("/me/nivel"));
}

/** Escolhe qual título desbloqueado exibir (null = o do nível atual). */
export async function escolherTitulo(nivel: number | null): Promise<Nivel> {
  return ler(
    await authFetch("/me/nivel/titulo", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nivel }),
    })
  );
}

/** Progresso dentro do nível atual, de 0 a 1 (1 no nível máximo). */
export function progressoNoNivel(n: Nivel): number {
  if (n.xp_do_proximo === null) return 1;
  return (n.xp - n.xp_do_nivel) / (n.xp_do_proximo - n.xp_do_nivel);
}

// ---- Avisos ----
// "subiu de nível" vai pro mesmo canto dos avisos de conquista; "mudou" pede
// pra quem mostra o nível (o selo no topo) buscar de novo.

export const EVENTO_SUBIU_NIVEL = "dexforge:subiu-nivel";
export const EVENTO_NIVEL_MUDOU = "dexforge:nivel-mudou";

export function anunciarSubida(s: SubidaDeNivel) {
  window.dispatchEvent(new CustomEvent<SubidaDeNivel>(EVENTO_SUBIU_NIVEL, { detail: s }));
}

export function avisarQueNivelMudou() {
  window.dispatchEvent(new Event(EVENTO_NIVEL_MUDOU));
}
