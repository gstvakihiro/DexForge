import { corDoTextoSobreTipo, corDoTipo, nomeDoTipo } from "@/lib/pokemon";

interface Props {
  tipo: string;
  tamanho?: "p" | "m";
}

/** Etiqueta de tipo, com a cor oficial e o nome em português. */
export default function TipoBadge({ tipo, tamanho = "m" }: Props) {
  return (
    <span
      className={`inline-flex items-center rounded-full font-display font-semibold leading-none ${
        tamanho === "p" ? "px-2 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
      }`}
      style={{ backgroundColor: corDoTipo(tipo), color: corDoTextoSobreTipo(tipo) }}
    >
      {nomeDoTipo(tipo)}
    </span>
  );
}
