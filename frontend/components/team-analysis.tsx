"use client";

import { POKEMON_TYPES, TYPE_COLORS } from "@/lib/pokemon";
import type { TeamMember } from "@/lib/teams";
import { efetividade, formatarMultiplicador } from "@/lib/type-chart";

interface Props {
  membros: TeamMember[];
}

function corDaCelula(m: number): string {
  if (m === 0) return "bg-neutral-700 text-neutral-300";
  if (m >= 4) return "bg-red-600 text-white font-bold";
  if (m >= 2) return "bg-red-500/60 text-white";
  if (m <= 0.25) return "bg-emerald-600 text-white font-bold";
  if (m < 1) return "bg-emerald-500/50 text-white";
  return "text-neutral-600";
}

function TipoBadge({ tipo }: { tipo: string }) {
  return (
    <span
      className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide text-white"
      style={{ backgroundColor: TYPE_COLORS[tipo] ?? "#888888" }}
    >
      {tipo}
    </span>
  );
}

/**
 * Análise do time:
 * - Defesa: pra cada tipo de ataque, como cada membro recebe o golpe
 * - Ataque: quais tipos o time acerta com super efetivo usando STAB
 */
export default function TeamAnalysis({ membros }: Props) {
  if (membros.length === 0) {
    return (
      <p className="text-sm text-neutral-500 text-center py-6">
        Adicione Pokémon ao time pra ver a análise de fraquezas e cobertura.
      </p>
    );
  }

  const defesa = POKEMON_TYPES.map((atk) => {
    const mults = membros.map((m) => efetividade(atk, m.tipos));
    const fracos = mults.filter((x) => x > 1).length;
    const resistem = mults.filter((x) => x < 1).length;
    return { atk, mults, fracos, resistem };
  });

  // Fraqueza preocupante: metade do time (ou mais) apanha, ou 2+ apanham e ninguém segura
  const metade = Math.max(2, Math.ceil(membros.length / 2));
  const alertas = defesa.filter(
    (d) => d.fracos >= metade || (d.fracos >= 2 && d.resistem === 0)
  );

  const cobertura = POKEMON_TYPES.map((def) => ({
    def,
    quem: membros.filter((m) => m.tipos.some((t) => efetividade(t, [def]) >= 2)),
  }));
  const naoCobertos = cobertura.filter((c) => c.quem.length === 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Resumo */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
          <h3 className="text-sm font-semibold mb-2">⚠️ Fraquezas em comum</h3>
          {alertas.length === 0 ? (
            <p className="text-sm text-emerald-400">Nenhuma fraqueza compartilhada grave. 👏</p>
          ) : (
            <ul className="flex flex-col gap-1.5 text-sm">
              {alertas.map((a) => (
                <li key={a.atk} className="flex items-center gap-2">
                  <TipoBadge tipo={a.atk} />
                  <span className="text-neutral-300">
                    {a.fracos} fraco{a.fracos > 1 ? "s" : ""}
                    {a.resistem === 0 ? ", ninguém resiste" : `, ${a.resistem} resiste${a.resistem > 1 ? "m" : ""}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
          <h3 className="text-sm font-semibold mb-2">
            🎯 Cobertura ofensiva (STAB): {POKEMON_TYPES.length - naoCobertos.length}/{POKEMON_TYPES.length}
          </h3>
          {naoCobertos.length === 0 ? (
            <p className="text-sm text-emerald-400">O time acerta todos os tipos com super efetivo!</p>
          ) : (
            <>
              <p className="text-xs text-neutral-500 mb-2">Ninguém acerta super efetivo em:</p>
              <div className="flex flex-wrap gap-1.5">
                {naoCobertos.map((c) => (
                  <TipoBadge key={c.def} tipo={c.def} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Tabela defensiva */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 overflow-x-auto">
        <h3 className="text-sm font-semibold mb-3">🛡️ Dano recebido por tipo de ataque</h3>
        <table className="w-full text-xs border-separate border-spacing-y-0.5">
          <thead>
            <tr>
              <th className="text-left font-normal text-neutral-500 pb-2">Ataque</th>
              {membros.map((m) => (
                <th key={m.pokemon_id} className="pb-2 font-normal">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.sprite_url} alt={m.pokemon_nome} title={m.pokemon_nome} className="w-8 h-8 mx-auto object-contain" />
                </th>
              ))}
              <th className="pb-2 font-normal text-neutral-500">Fracos</th>
              <th className="pb-2 font-normal text-neutral-500">Resistem</th>
            </tr>
          </thead>
          <tbody>
            {defesa.map((d) => {
              const alerta = alertas.includes(d);
              return (
                <tr key={d.atk} className={alerta ? "bg-red-500/10" : ""}>
                  <td className="py-0.5 pr-2">
                    <TipoBadge tipo={d.atk} />
                  </td>
                  {d.mults.map((m, i) => (
                    <td key={i} className="px-0.5">
                      <div className={`rounded text-center py-1 min-w-9 ${corDaCelula(m)}`}>
                        {m === 1 ? "·" : formatarMultiplicador(m)}
                      </div>
                    </td>
                  ))}
                  <td className={`text-center font-mono ${d.fracos >= metade ? "text-red-400 font-bold" : "text-neutral-400"}`}>
                    {d.fracos}
                  </td>
                  <td className={`text-center font-mono ${d.resistem > 0 ? "text-emerald-400" : "text-neutral-600"}`}>
                    {d.resistem}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
