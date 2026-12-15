/**
 * Pedaços visuais do placar e do perfil: avatar com a inicial, selo de nível
 * e a trilha de quadradinhos da Liga.
 */

import { ESTAGIOS } from "@/lib/liga/liga";
import { corDoAvatar } from "@/lib/treinador";

export function Avatar({ nome, tamanho = "md" }: { nome: string | null; tamanho?: "md" | "lg" }) {
  const classes = tamanho === "lg" ? "size-16 text-3xl" : "size-9 text-base";
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full font-display font-bold text-white ${classes}`}
      style={{ background: corDoAvatar(nome) }}
    >
      {(nome ?? "você")[0].toUpperCase()}
    </span>
  );
}

export function SeloNivel({ nivel }: { nivel: number }) {
  return (
    <span className="shrink-0 rounded-md bg-tinta/10 px-1.5 py-px font-display text-[11px] font-semibold text-tinta">
      Nv {nivel}
    </span>
  );
}

/** Um quadrado por adversário: verde venceu, vermelho perdeu, cinza não chegou. */
export function TrilhaDaLiga({ vitorias }: { vitorias: number }) {
  return (
    <span className="flex gap-1" aria-label={`${vitorias} de ${ESTAGIOS.length} vitórias`}>
      {ESTAGIOS.map((e, i) => (
        <span
          key={e.titulo}
          title={e.titulo}
          className={`size-3 rounded-[3px] ${
            i < vitorias ? "bg-emerald-500" : i === vitorias ? "bg-[#E0354C]" : "bg-tinta/15"
          }`}
        />
      ))}
    </span>
  );
}
