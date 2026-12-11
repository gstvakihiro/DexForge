"use client";

import { useEffect, useState } from "react";
import { getLocais, type LocaisDoJogo, type LocalEncontro } from "@/lib/pokemon";

interface Props {
  /** Nome ou número do Pokémon (o mesmo da URL da ficha) */
  pokemon: string;
}

type Estado =
  | { pokemon: string; status: "ok"; jogos: LocaisDoJogo[] }
  | { pokemon: string; status: "erro" };

/** Jogo que abre selecionado: o mais novo em que dá pra encontrar o Pokémon na natureza. */
function jogoInicial(jogos: LocaisDoJogo[]): string | null {
  return (jogos.find((j) => j.locais.length > 0) ?? jogos[0])?.jogo ?? null;
}

/**
 * Onde encontrar o Pokémon em cada jogo: região → local → como encontrar,
 * com nível e chance. Os dados vêm da PokéAPI, que ainda não tem os locais
 * dos jogos mais novos; nesses casos a seção avisa.
 */
export default function OndeEncontrar({ pokemon }: Props) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [escolhido, setEscolhido] = useState<{ pokemon: string; jogo: string } | null>(null);

  useEffect(() => {
    let cancelado = false;
    getLocais(pokemon)
      .then((jogos) => {
        if (!cancelado) setEstado({ pokemon, status: "ok", jogos });
      })
      .catch(() => {
        if (!cancelado) setEstado({ pokemon, status: "erro" });
      });
    return () => {
      cancelado = true;
    };
  }, [pokemon]);

  const atual = estado?.pokemon === pokemon ? estado : null;

  return (
    <section className="rounded-3xl bg-painel p-4 ring-1 ring-tinta/10 sm:p-6">
      <h2 className="mb-1 font-display text-xl font-semibold">Onde encontrar</h2>
      <p className="mb-5 text-sm text-tinta-suave">Locais na natureza em cada jogo da série principal</p>

      {!atual && <div className="h-32 animate-pulse rounded-2xl bg-tela-funda" aria-label="Carregando" />}

      {atual?.status === "erro" && (
        <p className="text-sm text-alerta">Não foi possível carregar os locais. Tente de novo em instantes.</p>
      )}

      {atual?.status === "ok" && atual.jogos.length === 0 && (
        <p className="text-sm text-tinta-suave">
          Este Pokémon não aparece na Pokédex de nenhum jogo da série principal.
        </p>
      )}

      {atual?.status === "ok" && atual.jogos.length > 0 && (
        <Conteudo
          jogos={atual.jogos}
          selecionado={
            escolhido?.pokemon === pokemon ? escolhido.jogo : (jogoInicial(atual.jogos) ?? "")
          }
          onSelecionar={(jogo) => setEscolhido({ pokemon, jogo })}
        />
      )}
    </section>
  );
}

function Conteudo({
  jogos,
  selecionado,
  onSelecionar,
}: {
  jogos: LocaisDoJogo[];
  selecionado: string;
  onSelecionar: (jogo: string) => void;
}) {
  const jogo = jogos.find((j) => j.jogo === selecionado) ?? jogos[0];

  // Agrupa os locais por região (HeartGold/SoulSilver, por exemplo, têm Johto e Kanto)
  const porRegiao = new Map<string, LocalEncontro[]>();
  for (const local of jogo.locais) {
    const regiao = local.regiao ?? "Outros lugares";
    porRegiao.set(regiao, [...(porRegiao.get(regiao) ?? []), local]);
  }

  return (
    <>
      <div role="tablist" aria-label="Jogo" className="-mx-1 mb-5 flex flex-wrap gap-1.5">
        {jogos.map((j) => {
          const ativo = j.jogo === jogo.jogo;
          return (
            <button
              key={j.jogo}
              type="button"
              role="tab"
              aria-selected={ativo}
              onClick={() => onSelecionar(j.jogo)}
              className={`rounded-full px-3 py-1.5 font-display text-xs font-semibold transition-colors sm:text-sm ${
                ativo
                  ? "bg-contraste text-contraste-texto"
                  : "bg-tela-funda text-tinta hover:bg-tinta/15"
              } ${!ativo && j.locais.length === 0 ? "opacity-60" : ""}`}
            >
              {j.nome}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {!jogo.tem_dados && (
          <p className="rounded-2xl bg-tela-funda px-4 py-3 text-sm text-tinta-suave">
            Este Pokémon está na Pokédex de <strong className="text-tinta">{jogo.nome}</strong>, mas a
            PokéAPI ainda não tem os locais de encontro deste jogo.
          </p>
        )}

        {jogo.tem_dados && jogo.locais.length === 0 && (
          <p className="rounded-2xl bg-tela-funda px-4 py-3 text-sm text-tinta-suave">
            Em <strong className="text-tinta">{jogo.nome}</strong>, este Pokémon não aparece na natureza: em
            geral, só se consegue por evolução, troca ou evento.
          </p>
        )}

        <div className="flex flex-col gap-5">
          {[...porRegiao.entries()].map(([regiao, locais]) => (
            <div key={regiao}>
              {porRegiao.size > 1 && (
                <h3 className="mb-2 font-display text-base font-semibold">{regiao}</h3>
              )}
              <ul className="grid gap-2 sm:grid-cols-2">
                {locais.map((l) => (
                  <li
                    key={`${l.local}-${l.area}`}
                    className="rounded-2xl border-2 border-tinta/10 px-4 py-3"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="font-display font-semibold">{l.local}</span>
                      {l.area && <span className="text-sm text-tinta-suave">{l.area}</span>}
                      {l.so_em.length > 0 && (
                        <span className="rounded-full bg-led-amarelo/25 px-2 py-0.5 text-xs font-medium text-tinta">
                          só em {l.so_em.join(" e ")}
                        </span>
                      )}
                    </div>
                    <ul className="mt-1.5 flex flex-col gap-0.5 text-sm text-tinta-suave">
                      {l.metodos.map((m) => (
                        <li key={m.metodo}>
                          {m.metodo}
                          {" · "}
                          Nv. {m.nivel_min === m.nivel_max ? m.nivel_min : `${m.nivel_min}–${m.nivel_max}`}
                          {m.chance > 0 && m.chance < 100 && ` · ${m.chance}%`}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
