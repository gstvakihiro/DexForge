import Link from "next/link";
import TipoBadge from "@/components/ui/tipo-badge";
import { corDoTipo, numeroDex } from "@/lib/pokemon";

interface Props {
  id: number;
  nome: string;
  spriteUrl: string;
  tipos?: string[];
  /** Marcadores extras no canto (ex: ❤️ ✅ na coleção) */
  marcadores?: React.ReactNode;
  /** Troca o "Nº 025" (ex: "Galar Nº 194" quando a busca é por jogo) */
  rotuloNumero?: string;
}

/** Card de Pokémon usado na busca e na coleção. */
export default function PokemonCard({ id, nome, spriteUrl, tipos = [], marcadores, rotuloNumero }: Props) {
  const cor = corDoTipo(tipos[0]);
  return (
    <Link
      href={`/pokemon/${nome}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-painel ring-1 ring-tinta/10 transition-shadow hover:shadow-[0_6px_0_0_var(--color-tinta)] hover:ring-tinta focus-visible:ring-tinta"
    >
      <div
        className="relative flex aspect-[4/3] items-center justify-center"
        style={{ background: `linear-gradient(160deg, ${cor}33, ${cor}14 70%)` }}
      >
        <span className="absolute left-3 top-2.5 font-display text-xs font-semibold text-tinta/60">
          {rotuloNumero ?? numeroDex(id)}
        </span>
        {marcadores && <span className="absolute right-3 top-2 text-sm">{marcadores}</span>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={spriteUrl}
          alt=""
          loading="lazy"
          className="h-[78%] w-[78%] object-contain drop-shadow-[0_6px_6px_rgb(0_0_0/0.18)] transition-transform duration-200 group-hover:-translate-y-1"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 px-3 pb-3 pt-2.5">
        <span className="font-display text-base font-semibold capitalize leading-tight text-tinta">
          {nome}
        </span>
        {tipos.length > 0 && (
          <span className="flex flex-wrap gap-1">
            {tipos.map((t) => (
              <TipoBadge key={t} tipo={t} tamanho="p" />
            ))}
          </span>
        )}
      </div>
    </Link>
  );
}
