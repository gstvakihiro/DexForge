/**
 * Sons da Masmorra, sintetizados na hora com a Web Audio API (sem arquivos):
 * bipes de onda quadrada e ruído filtrado, no estilo dos jogos antigos.
 * O navegador só libera o áudio depois de um toque ou tecla, então o contexto
 * é criado no primeiro som.
 */

const CHAVE = "dexforge:masmorra:som";

type Onda = OscillatorType;

export interface Som {
  tocar(nome: NomeDoSom): void;
  ligado(): boolean;
  alternar(): boolean;
  fechar(): void;
}

export type NomeDoSom =
  | "passo" | "item" | "bau" | "armadilha" | "fonte" | "encontro" | "golpe" | "forte"
  | "cai" | "vitoria" | "recrutar" | "evolucao" | "descer" | "cansa" | "fim" | "brilhante" | "avistou" | "treinador";

export function criarSom(): Som {
  let ligado = true;
  try {
    ligado = localStorage.getItem(CHAVE) !== "0";
  } catch {}
  let ctx: AudioContext | null = null;

  function audio(): AudioContext | null {
    if (!ctx) {
      try {
        ctx = new AudioContext();
      } catch {
        return null;
      }
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  }
  function tom(f: number, dur: number, tipo: Onda = "square", vol = 0.06, quando = 0, fim: number | null = null) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + quando, o = a.createOscillator(), g = a.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f, t);
    if (fim) o.frequency.exponentialRampToValueAtTime(fim, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function ruido(dur: number, vol = 0.12, quando = 0, corte = 1800) {
    const a = audio();
    if (!a) return;
    const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf;
    f.type = "lowpass";
    f.frequency.value = corte;
    g.gain.value = vol;
    src.connect(f).connect(g).connect(a.destination);
    src.start(a.currentTime + quando);
  }
  const SONS: Record<NomeDoSom, () => void> = {
    passo: () => tom(150, 0.05, "triangle", 0.07),
    item: () => { tom(660, 0.07, "square", 0.045); tom(990, 0.12, "square", 0.045, 0.07); },
    bau: () => [523, 659, 784].forEach((f, k) => tom(f, k === 2 ? 0.18 : 0.08, "square", 0.045, k * 0.08)),
    armadilha: () => { ruido(0.18, 0.14, 0, 900); tom(120, 0.22, "sawtooth", 0.045, 0, 60); },
    fonte: () => [784, 988, 1175, 1568].forEach((f, k) => tom(f, 0.14, "sine", 0.06, k * 0.06)),
    encontro: () => [330, 392, 330, 494].forEach((f, k) => tom(f, 0.07, "square", 0.045, k * 0.07)),
    golpe: () => ruido(0.09, 0.16, 0, 2400),
    forte: () => { ruido(0.16, 0.22, 0, 3200); tom(220, 0.14, "square", 0.045, 0, 90); },
    cai: () => tom(440, 0.45, "square", 0.045, 0, 80),
    vitoria: () => [523, 659, 784, 1047].forEach((f, k) => tom(f, 0.12, "square", 0.045, k * 0.1)),
    recrutar: () => { tom(784, 0.08, "square", 0.045); tom(1175, 0.2, "square", 0.045, 0.08); },
    evolucao: () => [392, 523, 659, 784, 1047, 1319].forEach((f, k) => tom(f, 0.14, "square", 0.04, k * 0.3)),
    descer: () => tom(620, 0.55, "triangle", 0.08, 0, 110),
    cansa: () => tom(95, 0.2, "sawtooth", 0.045),
    brilhante: () => [1319, 1568, 1760, 2093, 2637].forEach((f, k) => tom(f, 0.12, "sine", 0.05, k * 0.07)),
    avistou: () => { tom(988, 0.06, "square", 0.05); tom(1480, 0.16, "square", 0.05, 0.06); },
    treinador: () => [392, 392, 523, 659, 784, 659, 784].forEach((f, k) => tom(f, k === 6 ? 0.2 : 0.08, "square", 0.045, k * 0.085)),
    fim: () => [392, 330, 262, 196].forEach((f, k) => tom(f, 0.24, "triangle", 0.07, k * 0.22)),
  };

  return {
    tocar(nome) {
      if (!ligado) return;
      try {
        SONS[nome]();
      } catch {}
    },
    ligado: () => ligado,
    alternar() {
      ligado = !ligado;
      try {
        localStorage.setItem(CHAVE, ligado ? "1" : "0");
      } catch {}
      return ligado;
    },
    fechar() {
      void ctx?.close();
      ctx = null;
    },
  };
}
