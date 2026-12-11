interface Props {
  valor: number;
  maximo: number;
  segmentos?: number;
  cor: string;
  rotulo: string;
  /** Cor dos segmentos apagados (pra usar a barra sobre fundo escuro) */
  trilho?: string;
}

/**
 * Medidor em segmentos, no estilo de um visor de aparelho.
 * Cada segmento vale (maximo / segmentos); o último pode ficar parcialmente aceso.
 */
export default function BarraSegmentada({
  valor,
  maximo,
  segmentos = 15,
  cor,
  rotulo,
  trilho = "bg-tinta/10",
}: Props) {
  const preenchido = Math.max(0, Math.min(1, valor / maximo)) * segmentos;
  return (
    <div
      className="flex gap-[3px]"
      role="meter"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={maximo}
      aria-valuenow={valor}
    >
      {Array.from({ length: segmentos }).map((_, i) => {
        const fracao = Math.max(0, Math.min(1, preenchido - i));
        return (
          <span key={i} className={`relative h-3 flex-1 overflow-hidden rounded-[3px] ${trilho}`}>
            {fracao > 0 && (
              <span
                className="absolute inset-y-0 left-0 rounded-[3px]"
                style={{ width: `${fracao * 100}%`, backgroundColor: cor }}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}
