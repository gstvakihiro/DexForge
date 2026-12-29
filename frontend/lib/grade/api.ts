/** Grade do Dia na conta: guarda o resultado e traz a raridade de cada escolha. */

import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";

export interface ResultadoGrade {
  dia: string;
  respostas: number[];
  acertos: number;
  palpites: number;
  /** % dos jogadores do dia que escolheram o mesmo Pokémon, casa a casa */
  raridade: (number | null)[];
  /** Soma das raridades (casa vazia = 100): quanto menor, mais original */
  pontos_raridade: number;
  jogadores: number;
}

export async function obterResultadoGrade(dia: string): Promise<ResultadoGrade | null> {
  const r = await authFetch(`/me/grade?dia=${dia}`);
  if (r.status === 404) return null;
  if (r.status === 401 || r.status === 403) throw new NaoAutenticadoError();
  if (!r.ok) throw new Error("Não deu pra falar com o servidor");
  return r.json();
}

export async function registrarGrade(dados: {
  dia: string;
  respostas: number[];
  palpites: number;
}): Promise<{ registrado: boolean; xp_ganho: number; resultado: ResultadoGrade }> {
  const r = await authFetch("/me/grade", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados),
  });
  if (r.status === 401 || r.status === 403) throw new NaoAutenticadoError();
  if (!r.ok) throw new Error("Não deu pra salvar o resultado");
  return r.json();
}
