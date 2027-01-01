"use client";

import { useState } from "react";
import { escolherTitulo, type Nivel, progressoNoNivel } from "@/lib/nivel";

const FONTES: { chave: keyof Nivel["fontes"]; rotulo: string; como: string }[] = [
  { chave: "pokedex", rotulo: "Pokédex", como: "10 por captura" },
  { chave: "geracoes", rotulo: "Gerações completas", como: "500 cada" },
  { chave: "conquistas", rotulo: "Conquistas", como: "100 cada" },
  { chave: "liga", rotulo: "Liga", como: "vitórias e títulos" },
  { chave: "dex", rotulo: "Dex do Dia", como: "até 60 por acerto" },
  { chave: "grade", rotulo: "Grade do Dia", como: "10 por casa" },
  { chave: "maior_menor", rotulo: "Maior ou Menor", como: "5 por ponto de recorde" },
  { chave: "duelo", rotulo: "Duelo de stats", como: "60 no do dia, 30 no livre" },
  { chave: "masmorra", rotulo: "Masmorra", como: "8 por andar no do dia, 3 no livre" },
];

const numero = new Intl.NumberFormat("pt-BR");

/** Nível, título, barra de XP e de onde veio o XP. Fica no topo do Painel. */
export default function CartaoNivel({ inicial }: { inicial: Nivel }) {
  const [n, setN] = useState(inicial);
  const [escolhendo, setEscolhendo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const progresso = progressoNoNivel(n);
  const exibido = n.titulo_escolhido ?? n.nivel;

  async function escolher(nivel: number | null) {
    setSalvando(true);
    setErro(null);
    try {
      setN(await escolherTitulo(nivel));
      setEscolhendo(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu pra trocar o título.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section aria-label="Nível do treinador" className="rounded-2xl border-2 border-tinta/10 bg-painel p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <div
          className="flex size-16 shrink-0 flex-col items-center justify-center rounded-full bg-lente text-white shadow-[0_4px_0_0_#155f9c]"
          aria-hidden
        >
          <span className="text-[10px] leading-none text-white/80">Nível</span>
          <span className="font-display text-2xl font-bold leading-none">{n.nivel}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-tinta-suave">
            <span className="sr-only">Nível {n.nivel}. </span>Título
          </p>
          <p className="font-display text-2xl font-bold tracking-tight text-tinta">{n.titulo}</p>
        </div>
        <button
          type="button"
          onClick={() => setEscolhendo((v) => !v)}
          aria-expanded={escolhendo}
          className="w-full rounded-xl border-2 border-tinta bg-painel px-4 py-2 font-display font-semibold text-tinta hover:bg-tela sm:w-auto"
        >
          {escolhendo ? "Fechar" : "Trocar título"}
        </button>
      </div>

      {/* Barra de XP */}
      <div className="mt-5">
        <div className="mb-1.5 flex flex-wrap justify-between gap-2 text-sm">
          <span className="font-display font-semibold text-tinta">{numero.format(n.xp)} XP</span>
          <span className="text-tinta-suave">
            {n.xp_do_proximo === null
              ? "Nível máximo"
              : `faltam ${numero.format(n.xp_do_proximo - n.xp)} para o nível ${n.nivel + 1}`}
          </span>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full bg-tela-funda"
          role="meter"
          aria-label="Progresso até o próximo nível"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progresso * 100)}
        >
          <div className="h-full rounded-full bg-lente transition-[width]" style={{ width: `${progresso * 100}%` }} />
        </div>
      </div>

      {/* De onde veio o XP */}
      <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FONTES.map((f) => (
          <div key={f.chave} className="rounded-xl bg-tela px-3 py-2.5">
            <dt className="text-xs text-tinta-suave">{f.rotulo}</dt>
            <dd className="font-display text-lg font-semibold text-tinta">{numero.format(n.fontes[f.chave])} XP</dd>
            <dd className="text-[11px] text-tinta-suave">{f.como}</dd>
          </div>
        ))}
      </dl>

      {/* Escolha de título */}
      {escolhendo && (
        <div className="mt-5 border-t-2 border-tinta/10 pt-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-tinta">Escolha o título que aparece no seu perfil</h3>
            <span className="text-sm text-tinta-suave">
              {n.nivel_maximo} de {n.titulos.length} desbloqueados
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {n.titulos.map((t) => {
              const atual = t.nivel === exibido;
              return (
                <li key={t.nivel}>
                  <button
                    type="button"
                    disabled={!t.desbloqueado || salvando}
                    onClick={() => escolher(t.nivel === n.nivel ? null : t.nivel)}
                    aria-pressed={atual}
                    className={`flex h-full w-full flex-col rounded-xl px-3 py-2 text-left transition-colors ${
                      atual
                        ? "bg-contraste text-contraste-texto"
                        : t.desbloqueado
                          ? "bg-tela text-tinta hover:bg-tela-funda"
                          : "bg-tela/60 text-tinta-suave/70"
                    }`}
                  >
                    <span className="text-[11px] opacity-75">
                      Nível {t.nivel}
                      {!t.desbloqueado && " · bloqueado"}
                    </span>
                    <span className="font-display text-sm font-semibold leading-tight">
                      {t.desbloqueado ? t.titulo : "???"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {erro && <p className="mt-3 text-sm text-alerta">{erro}</p>}
        </div>
      )}
    </section>
  );
}
