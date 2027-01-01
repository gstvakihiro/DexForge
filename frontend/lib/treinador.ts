/**
 * Nome de treinador, perfil público, seguir e placar do dia.
 * O perfil e o placar geral abrem sem login; seguir e o placar dos amigos exigem.
 */

import { apiFetch } from "@/lib/api";
import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";
import { ESTAGIOS } from "@/lib/liga/liga";

export class TreinadorNaoEncontradoError extends Error {}

export interface Treinador {
  nome: string | null;
  perfil_publico: boolean;
  time_favorito_id: string | null;
}

export interface Disponibilidade {
  nome: string;
  disponivel: boolean;
  motivo: string | null;
}

export interface HojeDoTreinador {
  classico: number | null;
  sombra: number | null;
  liga_vitorias: number | null;
  liga_rerolls: number | null;
  grade_acertos: number | null;
  /** Pontos de raridade da Grade: quanto menor, mais original */
  grade_raridade: number | null;
  duelo_venceu: boolean | null;
  duelo_cartas: number | null;
  duelo_rodadas: number | null;
  masmorra_andar: number | null;
  masmorra_venceu: boolean | null;
  masmorra_passos: number | null;
  /** Recorde de todos os tempos no Abismo sem fundo */
  abismo_recorde: number | null;
}

export interface Perfil {
  nome: string;
  nivel: number;
  titulo: string;
  capturados: number;
  total_pokemon: number;
  conquistas: number;
  total_conquistas: number;
  sequencia_dex: number;
  melhor_liga: number | null;
  grades_completas: number;
  recorde_maior_menor: number | null;
  vitorias_duelo: number;
  recorde_masmorra: number | null;
  recorde_abismo: number | null;
  time_favorito: string | null;
  time: { pokemon_id: number; pokemon_nome: string }[];
  conquistas_recentes: { codigo: string; emoji: string; titulo: string }[];
  mais_conquistas: number;
  seguidores: number;
  seguindo: number;
  hoje: HojeDoTreinador;
  sou_eu: boolean;
  eu_sigo: boolean;
  meu_hoje: HojeDoTreinador | null;
}

export type JogoDoPlacar = "dex" | "liga" | "grade" | "duelo" | "masmorra" | "abismo";
export type EscopoDoPlacar = "amigos" | "todos";

export interface LinhaDoPlacar {
  posicao: number | null;
  nome: string | null;
  nivel: number;
  titulo: string;
  eu: boolean;
  hoje: HojeDoTreinador;
}

export interface Placar {
  jogo: JogoDoPlacar;
  escopo: EscopoDoPlacar;
  dia: string;
  linhas: LinhaDoPlacar[];
  minha_linha: LinhaDoPlacar | null;
  tem_nome: boolean;
  perfil_publico: boolean;
  segue_alguem: boolean;
}

async function ler<T>(r: Response): Promise<T> {
  if (r.status === 401 || r.status === 403) throw new NaoAutenticadoError();
  if (r.status === 404) throw new TreinadorNaoEncontradoError();
  if (!r.ok) {
    const corpo = await r.json().catch(() => null);
    throw new Error(typeof corpo?.detail === "string" ? corpo.detail : "Não deu pra falar com o servidor");
  }
  if (r.status === 204) return undefined as T;
  return r.json();
}

const nomeNaUrl = (nome: string) => encodeURIComponent(nome.replace(/^@/, "").toLowerCase());

export async function obterTreinador(): Promise<Treinador> {
  return ler(await authFetch("/me/treinador"));
}

export async function salvarTreinador(dados: {
  nome: string;
  perfil_publico: boolean;
  time_favorito_id: string | null;
}): Promise<Treinador> {
  return ler(
    await authFetch("/me/treinador", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}

export async function verificarNome(nome: string): Promise<Disponibilidade> {
  return ler(await authFetch(`/treinadores/disponivel?nome=${encodeURIComponent(nome)}`));
}

/** Perfil público. Usa authFetch pra saber se você já segue (funciona deslogado também). */
export async function obterPerfil(nome: string): Promise<Perfil> {
  return ler(await authFetch(`/treinadores/${nomeNaUrl(nome)}`));
}

export async function existeTreinador(nome: string): Promise<boolean> {
  const r = await apiFetch(`/treinadores/${nomeNaUrl(nome)}`);
  return r.ok;
}

export async function seguir(nome: string, sim: boolean): Promise<void> {
  return ler(await authFetch(`/treinadores/${nomeNaUrl(nome)}/seguir`, { method: sim ? "POST" : "DELETE" }));
}

export async function obterPlacar(jogo: JogoDoPlacar, escopo: EscopoDoPlacar): Promise<Placar> {
  return ler(await authFetch(`/placar?jogo=${jogo}&escopo=${escopo}`));
}

/** Endereço do perfil, pra compartilhar. */
export function enderecoDoPerfil(nome: string): string {
  const origem = typeof window !== "undefined" ? window.location.origin : "https://dexforge-zeta.vercel.app";
  return `${origem}/treinador/${nome}`;
}

/** "Campeão", "Parou no Mestre da Elite", "Parou na Elite dos Quatro"… */
export function resultadoDaLiga(vitorias: number): string {
  if (vitorias >= ESTAGIOS.length) return "Campeão";
  const titulo = ESTAGIOS[vitorias].titulo;
  return `Parou ${titulo.startsWith("Elite") ? "na" : "no"} ${titulo}`;
}

/** Até onde chegou, curto (pro perfil): "Campeão", "Mestre da Elite"… */
export function melhorNaLiga(vitorias: number): string {
  return vitorias >= ESTAGIOS.length ? "Campeão" : ESTAGIOS[vitorias].titulo;
}

const CORES_DE_AVATAR = ["#C4122F", "#2F6FDB", "#2E7D3E", "#7C4DCC", "#B7791F", "#0E7C86", "#C2410C", "#A21CAF"];

/** Cor fixa por nome (a mesma pessoa tem sempre a mesma cor). */
export function corDoAvatar(nome: string | null): string {
  if (!nome) return "#2F6FDB";
  let h = 0;
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES_DE_AVATAR[h % CORES_DE_AVATAR.length];
}

/** Regras do nome iguais às do servidor, pra avisar antes de perguntar. */
export function problemaNoNome(nome: string): string | null {
  if (nome.length < 3 || nome.length > 20) return "Use de 3 a 20 caracteres";
  if (!/^[a-z0-9_](?:[a-z0-9_]|\.(?!\.))*[a-z0-9_]$/.test(nome))
    return "Use só letras sem acento, números, ponto e _ (sem ponto no começo, no fim ou repetido)";
  return null;
}

export function normalizarNome(nome: string): string {
  return nome
    .trim()
    .replace(/^@/, "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\x00-\x7f]/g, "");
}
