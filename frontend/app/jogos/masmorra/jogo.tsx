"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { getGoogleLoginUrl } from "@/lib/auth";
import { useLogado } from "@/lib/use-logado";
import { hojeNaLiga } from "@/lib/liga/modo";
import { contaDaMasmorra } from "@/lib/masmorra/api";
import { codificarResultado, frase, nomesDoTime, type ResultadoCompartilhado } from "@/lib/masmorra/compartilhar";
import { diaCurto } from "@/lib/liga/modo";
import { montarMasmorra } from "@/lib/masmorra/motor";
import "./masmorra.css";

export default function Masmorra({ compartilhado }: { compartilhado: ResultadoCompartilhado | null }) {
  const logado = useLogado();
  const raiz = useRef<HTMLDivElement>(null);

  // O jogo é imperativo (canvas e animações): o React só monta e desmonta
  useEffect(() => {
    if (!raiz.current) return;
    return montarMasmorra(raiz.current, {
      hoje: hojeNaLiga(),
      url: (e) => `${window.location.origin}/jogos/masmorra?r=${codificarResultado(e)}`,
      urlEntrar: getGoogleLoginUrl(),
      conta: logado ? contaDaMasmorra : null,
    });
  }, [logado]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-3">
      <Link href="/jogos" className="flex items-center gap-1 self-start text-sm font-semibold text-tinta-suave hover:text-tinta">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M10 3 L5 8 L10 13" />
        </svg>
        Jogos
      </Link>
      {compartilhado && (
        <p className="rounded-2xl bg-painel px-4 py-3 text-sm text-tinta">
          <b>
            Resultado compartilhado
            {compartilhado.modo === "dia" && compartilhado.dia ? ` da Masmorra do Dia ${diaCurto(compartilhado.dia)}` : compartilhado.modo === "infinito" ? " do Abismo sem fundo" : ""}:
          </b>{" "}
          {frase(compartilhado)}, com {nomesDoTime(compartilhado.time)}. Será que você vai mais fundo?
        </p>
      )}
      <div ref={raiz} className="masmorra" />
    </div>
  );
}
