"use client";

import { useEffect, useState } from "react";
import { getGoogleLoginUrl } from "@/lib/auth";
import { useLogado } from "@/lib/use-logado";
import { atualizarMarcacao, getMarcacao, NaoAutenticadoError } from "@/lib/colecao";
import { checarConquistas } from "@/lib/dashboard";

interface Props {
  pokemonId: number;
}

interface Estado {
  pokemonId: number;
  favorito: boolean;
  capturado: boolean;
}

/**
 * Botões de ❤️ Favoritar e ✅ Capturei da página de detalhe.
 * A troca é "otimista": a tela muda na hora e desfaz se o servidor recusar.
 */
export default function ColecaoButtons({ pokemonId }: Props) {
  const logado = useLogado();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [sessaoExpirada, setSessaoExpirada] = useState(false);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!logado) return;
    let cancelado = false;
    getMarcacao(pokemonId)
      .then((m) => {
        if (!cancelado) setEstado({ pokemonId, favorito: m.favorito, capturado: m.capturado });
      })
      .catch((e) => {
        if (!cancelado && e instanceof NaoAutenticadoError) setSessaoExpirada(true);
      });
    return () => {
      cancelado = true;
    };
  }, [logado, pokemonId]);

  if (!logado || sessaoExpirada) {
    return (
      <p className="rounded-2xl bg-tela-funda px-4 py-3 text-sm text-tinta-suave">
        <a href={getGoogleLoginUrl()} className="font-semibold text-alerta underline-offset-2 hover:underline">
          Entre com Google
        </a>{" "}
        pra favoritar e marcar como capturado.
      </p>
    );
  }

  const atual = estado?.pokemonId === pokemonId ? estado : null;

  async function alternar(campo: "favorito" | "capturado") {
    if (!atual) return;
    const anterior = atual;
    const novoValor = !atual[campo];
    setErro(false);
    setEstado({ ...atual, [campo]: novoValor });
    try {
      const m = await atualizarMarcacao(pokemonId, { [campo]: novoValor });
      setEstado({ pokemonId, favorito: m.favorito, capturado: m.capturado });
      if (novoValor) checarConquistas();
    } catch (e) {
      setEstado(anterior);
      if (e instanceof NaoAutenticadoError) setSessaoExpirada(true);
      else setErro(true);
    }
  }

  const base =
    "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-display text-sm font-semibold transition-colors disabled:opacity-50";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => alternar("favorito")}
          disabled={!atual}
          aria-pressed={atual?.favorito ?? false}
          className={`${base} ${
            atual?.favorito
              ? "bg-casco text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]"
              : "border-2 border-tinta/15 bg-painel text-tinta hover:border-tinta"
          }`}
        >
          <span aria-hidden>{atual?.favorito ? "♥" : "♡"}</span>
          {atual?.favorito ? "Favorito" : "Favoritar"}
        </button>
        <button
          onClick={() => alternar("capturado")}
          disabled={!atual}
          aria-pressed={atual?.capturado ?? false}
          className={`${base} ${
            atual?.capturado
              ? "bg-contraste text-contraste-texto shadow-[0_4px_0_0_#000]"
              : "border-2 border-tinta/15 bg-painel text-tinta hover:border-tinta"
          }`}
        >
          <span aria-hidden>{atual?.capturado ? "●" : "○"}</span>
          {atual?.capturado ? "Capturado" : "Marcar como capturado"}
        </button>
      </div>
      {erro && <span className="text-sm text-alerta">Não foi possível salvar. Tente de novo.</span>}
    </div>
  );
}
