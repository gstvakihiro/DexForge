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
      <a
        href={getGoogleLoginUrl()}
        className="inline-flex items-center gap-2 text-sm text-neutral-300 hover:text-white underline underline-offset-4"
      >
        Entre com Google pra favoritar e montar sua coleção
      </a>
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
    "flex items-center gap-2 rounded-lg px-4 py-2 text-sm border transition-colors disabled:opacity-50";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => alternar("favorito")}
          disabled={!atual}
          aria-pressed={atual?.favorito ?? false}
          className={`${base} ${
            atual?.favorito
              ? "bg-red-500/20 border-red-400/60 text-red-200"
              : "bg-black/30 border-white/10 hover:border-white/30"
          }`}
        >
          {atual?.favorito ? "❤️ Favorito" : "🤍 Favoritar"}
        </button>
        <button
          onClick={() => alternar("capturado")}
          disabled={!atual}
          aria-pressed={atual?.capturado ?? false}
          className={`${base} ${
            atual?.capturado
              ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
              : "bg-black/30 border-white/10 hover:border-white/30"
          }`}
        >
          {atual?.capturado ? "✅ Capturado" : "⚪ Marcar como capturado"}
        </button>
      </div>
      {erro && <span className="text-xs text-red-400">Não deu pra salvar agora. Tenta de novo.</span>}
    </div>
  );
}
