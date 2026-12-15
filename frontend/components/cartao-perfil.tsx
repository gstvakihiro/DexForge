"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { obterTreinador, type Treinador } from "@/lib/treinador";
import { Avatar } from "@/components/treinador-ui";

/** No Painel: o atalho pro seu perfil público, ou o convite pra escolher um nome. */
export default function CartaoPerfil() {
  const [treinador, setTreinador] = useState<Treinador | null>(null);

  useEffect(() => {
    let cancelado = false;
    obterTreinador()
      .then((t) => {
        if (!cancelado) setTreinador(t);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, []);

  if (!treinador) return null;

  if (!treinador.nome) {
    return (
      <section className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-tinta/20 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold">Apareça no placar</h2>
          <p className="text-sm text-tinta-suave">
            Escolha um nome de treinador para os amigos te seguirem e compararem os jogos do dia.
          </p>
        </div>
        <Link
          href="/dashboard/treinador"
          className="shrink-0 rounded-xl bg-casco px-5 py-2.5 text-center font-display font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)]"
        >
          Escolher nome
        </Link>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border-2 border-tinta/10 bg-painel p-5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar nome={treinador.nome} />
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-semibold">@{treinador.nome}</p>
          <p className="text-sm text-tinta-suave">
            {treinador.perfil_publico ? "Perfil público: aparece no placar" : "Perfil privado: só você se vê"}
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <Link
          href="/dashboard/treinador"
          className="flex-1 rounded-xl border-2 border-tinta/15 px-4 py-2 text-center font-display font-semibold text-tinta hover:border-tinta sm:flex-none"
        >
          Editar
        </Link>
        <Link
          href={treinador.perfil_publico ? `/treinador/${treinador.nome}` : "/jogos/placar"}
          className="flex-1 rounded-xl border-2 border-tinta px-4 py-2 text-center font-display font-semibold text-tinta hover:bg-tinta/5 sm:flex-none"
        >
          {treinador.perfil_publico ? "Ver perfil" : "Placar"}
        </Link>
      </div>
    </section>
  );
}
