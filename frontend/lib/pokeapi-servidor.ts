/**
 * Consulta direta à PokéAPI, feita no servidor do frontend (Vercel).
 *
 * Usada só nas prévias de link: quando alguém compartilha um Pokémon, o
 * WhatsApp/Discord buscam a imagem na hora, e o backend no Railway pode estar
 * "dormindo". Indo direto na PokéAPI, a prévia sai rápido do mesmo jeito.
 */

const POKEAPI = process.env.POKEAPI_BASE_URL ?? "https://pokeapi.co/api/v2";

export interface PokemonResumoServidor {
  id: number;
  nome: string;
  tipos: string[];
  artworkUrl: string | null;
}

interface RespostaPokeApi {
  id: number;
  name: string;
  types: { slot: number; type: { name: string } }[];
  sprites: { other?: { "official-artwork"?: { front_default?: string | null } } };
}

export async function buscarPokemonNoServidor(identificador: string): Promise<PokemonResumoServidor | null> {
  try {
    const resposta = await fetch(`${POKEAPI}/pokemon/${encodeURIComponent(identificador.toLowerCase())}`, {
      // Dados de Pokémon quase nunca mudam: guarda por 7 dias
      next: { revalidate: 60 * 60 * 24 * 7 },
    });
    if (!resposta.ok) return null;
    const data: RespostaPokeApi = await resposta.json();
    return {
      id: data.id,
      nome: data.name,
      tipos: [...data.types].sort((a, b) => a.slot - b.slot).map((t) => t.type.name),
      artworkUrl: data.sprites.other?.["official-artwork"]?.front_default ?? null,
    };
  } catch {
    return null;
  }
}

export function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "charizard-mega-x" -> "Charizard Mega X" (nomes de formas vêm com hífens) */
export function nomeLegivel(nome: string): string {
  return nome
    .split("-")
    .map((p) => (p.length <= 1 ? p.toUpperCase() : capitalizar(p)))
    .join(" ");
}

/** IDs acima disso são formas alternativas, não números da Pokédex */
export const ULTIMO_NUMERO_POKEDEX = 10000;
