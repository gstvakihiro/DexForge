/**
 * Espécies do Dex do Dia (tabela gerada por scripts/gerar_dados_dex_do_dia.py).
 */

import tabela from "./pokemon.json";

export interface EspecieDex {
  id: number;
  /** Identificador da PokéAPI, ex: "mr-mime" */
  nome: string;
  tipos: string[];
  geracao: number;
  /** Cor oficial da espécie (black, blue, brown...) */
  cor: string;
  /** 1 = começo da linha evolutiva */
  estagio: number;
  /** Decímetros */
  altura: number;
  /** Hectogramas */
  peso: number;
}

export const ESPECIES: readonly EspecieDex[] = tabela as EspecieDex[];
export const POR_ID = new Map(ESPECIES.map((p) => [p.id, p]));

export const CORES: Record<string, { nome: string; hex: string }> = {
  black: { nome: "Preto", hex: "#2B2B2B" },
  blue: { nome: "Azul", hex: "#3B82F6" },
  brown: { nome: "Marrom", hex: "#9A6B3F" },
  gray: { nome: "Cinza", hex: "#9CA3AF" },
  green: { nome: "Verde", hex: "#4DAD5B" },
  pink: { nome: "Rosa", hex: "#F08FC0" },
  purple: { nome: "Roxo", hex: "#9B6BD6" },
  red: { nome: "Vermelho", hex: "#E3350D" },
  white: { nome: "Branco", hex: "#F3F4F6" },
  yellow: { nome: "Amarelo", hex: "#F5C518" },
};

/** "mr-mime" → "Mr Mime" */
export function nomeLegivel(p: { nome: string }): string {
  return p.nome
    .split("-")
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join(" ");
}

/** Para buscar sem se preocupar com acento, hífen ou maiúscula: "Mr. Mime" → "mrmime" */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function sugestoes(busca: string, excluir: Set<number>, limite = 6): EspecieDex[] {
  const termo = normalizar(busca);
  if (!termo) return [];
  const comeca: EspecieDex[] = [];
  const contem: EspecieDex[] = [];
  for (const p of ESPECIES) {
    if (excluir.has(p.id)) continue;
    const n = normalizar(p.nome);
    if (n.startsWith(termo)) comeca.push(p);
    else if (n.includes(termo)) contem.push(p);
    if (comeca.length >= limite) break;
  }
  return [...comeca, ...contem].slice(0, limite);
}

export function artwork(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

export function sprite(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}
