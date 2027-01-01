"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { getGoogleLoginUrl } from "@/lib/auth";
import { useLogado } from "@/lib/use-logado";
import { hojeNaLiga } from "@/lib/liga/modo";
import { contaDaMasmorra } from "@/lib/masmorra/api";
import { montarMasmorra } from "@/lib/masmorra/motor";
import "./masmorra.css";

export default function Masmorra() {
  const logado = useLogado();
  const raiz = useRef<HTMLDivElement>(null);

  // O jogo é imperativo (canvas e animações): o React só monta e desmonta
  useEffect(() => {
    if (!raiz.current) return;
    return montarMasmorra(raiz.current, {
      hoje: hojeNaLiga(),
      url: `${window.location.origin}/jogos/masmorra`,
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
      <div ref={raiz} className="masmorra" />
    </div>
  );
}
