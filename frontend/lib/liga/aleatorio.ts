/**
 * Sorteio com "semente": a mesma semente gera sempre a mesma sequência.
 * Isso deixa o jogo testável (e permite balancear simulando milhares de partidas).
 */

export type Aleatorio = () => number;

/** Gerador mulberry32: pequeno, rápido e bom o bastante pra um jogo. */
export function criarAleatorio(semente: number): Aleatorio {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function novaSemente(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

export function inteiro(rng: Aleatorio, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function embaralhar<T>(rng: Aleatorio, lista: readonly T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** Sorteia `quantidade` itens distintos, cada um com o seu peso de chance. */
export function sortearPonderado<T>(
  rng: Aleatorio,
  lista: readonly T[],
  peso: (item: T) => number,
  quantidade: number
): T[] {
  const restantes = [...lista];
  const escolhidos: T[] = [];
  while (escolhidos.length < quantidade && restantes.length > 0) {
    const total = restantes.reduce((s, item) => s + peso(item), 0);
    let alvo = rng() * total;
    let indice = restantes.length - 1;
    for (let i = 0; i < restantes.length; i++) {
      alvo -= peso(restantes[i]);
      if (alvo <= 0) {
        indice = i;
        break;
      }
    }
    escolhidos.push(restantes.splice(indice, 1)[0]);
  }
  return escolhidos;
}

/** Transforma um texto num número (FNV-1a de 32 bits): a base das sementes. */
export function hashTexto(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Um gerador próprio pra cada sorteio do jogo (ex: "os tipos da rodada 3").
 * Assim, na Liga do Dia, quem chega à mesma etapa vê as mesmas opções,
 * mesmo que tenha feito escolhas diferentes antes.
 */
export function aleatorioDe(semente: number, ...partes: (string | number)[]): Aleatorio {
  return criarAleatorio(hashTexto(`${semente}|${partes.join("|")}`));
}
