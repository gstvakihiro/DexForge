/**
 * Funções de comunicação com o backend pra tudo relacionado a Pokémon.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export interface PokemonSummary {
  id: number;
  nome: string;
  sprite_url: string;
  tipos: string[];
}

export interface SearchResponse {
  resultados: PokemonSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface PokemonDetail {
  id: number;
  nome: string;
  altura: number;
  peso: number;
  tipos: string[];
  stats: Record<string, number>;
  sprite_url: string;
  artwork_url: string | null;
  cry_url: string | null;
  cadeia_evolucao: string[];
  /** Número da Pokédex da espécie (formas alternativas têm id 10001+) */
  especie_id?: number;
  nome_especie?: string;
  /** "Normal", "Mega X", "Alola"... */
  rotulo_forma?: string;
  arvore_evolucao?: NoEvolucao | null;
  formas?: Forma[];
}

export interface NoEvolucao {
  nome: string;
  id: number;
  /** Como chega nesse estágio: "Nível 16", "Pedra do Fogo", "Troca"... */
  condicao: string | null;
  evolui_para: NoEvolucao[];
}

export interface Forma {
  nome: string;
  id: number;
  rotulo: string;
  padrao: boolean;
}

export interface SearchFilters {
  nome?: string;
  numero?: number;
  tipo?: string;
  geracao?: string;
  limit?: number;
  offset?: number;
}

export async function searchPokemon(filters: SearchFilters): Promise<SearchResponse> {
  const params = new URLSearchParams();
  if (filters.nome) params.set("nome", filters.nome);
  if (filters.numero !== undefined) params.set("numero", String(filters.numero));
  if (filters.tipo) params.set("tipo", filters.tipo);
  if (filters.geracao) params.set("geracao", filters.geracao);
  params.set("limit", String(filters.limit ?? 20));
  params.set("offset", String(filters.offset ?? 0));

  const response = await fetch(`${API_URL}/pokemon?${params.toString()}`);
  if (!response.ok) throw new Error("Falha ao buscar Pokémon");
  return response.json();
}

export async function getPokemonDetail(identifier: string): Promise<PokemonDetail | null> {
  const response = await fetch(`${API_URL}/pokemon/${identifier}`);
  if (!response.ok) return null;
  return response.json();
}

export async function getRandomPokemon(): Promise<PokemonDetail> {
  const response = await fetch(`${API_URL}/pokemon/random`);
  if (!response.ok) throw new Error("Falha ao buscar Pokémon aleatório");
  return response.json();
}

/**
 * Cores oficiais associadas a cada tipo de Pokémon — usadas nos badges
 * de tipo e, mais pra frente, no tema dinâmico da página de detalhe.
 */
export const TYPE_COLORS: Record<string, string> = {
  normal: "#A8A878",
  fire: "#F08030",
  water: "#6890F0",
  electric: "#F8D030",
  grass: "#78C850",
  ice: "#98D8D8",
  fighting: "#C03028",
  poison: "#A040A0",
  ground: "#E0C068",
  flying: "#A890F0",
  psychic: "#F85888",
  bug: "#A8B820",
  rock: "#B8A038",
  ghost: "#705898",
  dragon: "#7038F8",
  dark: "#705848",
  steel: "#B8B8D0",
  fairy: "#EE99AC",
};

export const POKEMON_TYPES = Object.keys(TYPE_COLORS);

/** Nome de cada tipo em português (a PokéAPI devolve em inglês). */
export const TYPE_LABELS: Record<string, string> = {
  normal: "Normal",
  fire: "Fogo",
  water: "Água",
  electric: "Elétrico",
  grass: "Planta",
  ice: "Gelo",
  fighting: "Lutador",
  poison: "Venenoso",
  ground: "Terrestre",
  flying: "Voador",
  psychic: "Psíquico",
  bug: "Inseto",
  rock: "Pedra",
  ghost: "Fantasma",
  dragon: "Dragão",
  dark: "Sombrio",
  steel: "Aço",
  fairy: "Fada",
};

export function nomeDoTipo(tipo: string): string {
  return TYPE_LABELS[tipo] ?? tipo;
}

export function corDoTipo(tipo: string | undefined): string {
  return (tipo && TYPE_COLORS[tipo]) || "#8a8f8c";
}

/**
 * Cor de texto legível sobre a cor do tipo: branco ou escuro, o que tiver
 * mais contraste com o fundo.
 */
export function corDoTextoSobreTipo(tipo: string | undefined): string {
  const hex = corDoTipo(tipo).slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminancia = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  // Escolhe a cor de texto com maior contraste (critério do WCAG)
  const contrasteBranco = 1.05 / (luminancia + 0.05);
  const contrasteEscuro = (luminancia + 0.05) / (0.0134 + 0.05);
  return contrasteEscuro >= contrasteBranco ? "#17201c" : "#ffffff";
}

/** "Nº 025" — formato de número usado em todo o site. */
export function numeroDex(id: number): string {
  return `Nº ${String(id).padStart(3, "0")}`;
}

export const GENERATIONS = [
  { value: "generation-i", label: "Geração I" },
  { value: "generation-ii", label: "Geração II" },
  { value: "generation-iii", label: "Geração III" },
  { value: "generation-iv", label: "Geração IV" },
  { value: "generation-v", label: "Geração V" },
  { value: "generation-vi", label: "Geração VI" },
  { value: "generation-vii", label: "Geração VII" },
  { value: "generation-viii", label: "Geração VIII" },
  { value: "generation-ix", label: "Geração IX" },
];
