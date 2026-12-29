/** Maior ou Menor na conta: guarda o recorde de cada modo. */

import { authFetch } from "@/lib/auth";
import { NaoAutenticadoError } from "@/lib/colecao";
import type { Recordes } from "./historico";
import type { ModoMaiorMenor } from "./regras";

async function ler<T>(r: Response): Promise<T> {
  if (r.status === 401 || r.status === 403) throw new NaoAutenticadoError();
  if (!r.ok) throw new Error("Não deu pra falar com o servidor");
  return r.json();
}

export async function obterRecordes(): Promise<Recordes> {
  return (await ler<{ recordes: Recordes }>(await authFetch("/me/maior-ou-menor"))).recordes;
}

export async function registrarPartida(
  modo: ModoMaiorMenor,
  sequencia: number
): Promise<{ novo_recorde: boolean; recorde: number; xp_ganho: number; recordes: Recordes }> {
  return ler(
    await authFetch("/me/maior-ou-menor/partidas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modo, sequencia }),
    })
  );
}
