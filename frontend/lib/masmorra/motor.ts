/**
 * O motor da Masmorra: monta a tela do jogo dentro de um elemento e cuida de
 * tudo o que é visual (o mapa no canvas, a luz da tocha, as janelas, as
 * batalhas animadas, as dicas e os sons).
 *
 * É imperativo de propósito: o mapa é redesenhado até 24 vezes por segundo e as
 * batalhas são sequências de animações, coisas que ficam mais simples (e mais
 * leves) fora do ciclo de renderização do React. O componente da página só
 * chama montarMasmorra() e desmonta no fim.
 *
 * As regras ficam em regras.ts; aqui só se aplica o que elas dizem.
 */

import { corDoTextoSobreTipo, corDoTipo, nomeDoTipo } from "@/lib/pokemon";
import { BAYER, gerarTerreno, icone, LW, OBJ, T } from "./pixel";
import {
  alvoChefe,
  ANDARES,
  ANDAR_DA_FURIA,
  caminhoAte,
  furiaDoAbismo,
  quemVe,
  rodadaDupla,
  tipoDeTreinador,
  treinadorEm,
  vencerTreinador,
  visaoDe,
  type Acao,
  type Campo,
  type Rival,
  type Treinador,
  bonus,
  brasasDaPartida,
  CHEFES,
  comecar,
  descerPara,
  ehChefe,
  EVENTOS,
  EVO,
  ENERGIA_INICIAL,
  evoluir,
  ganharXp,
  gerarAndar,
  log as registrar,
  maxTime,
  melhorEfeito,
  MELHORIAS,
  N,
  novaPartida,
  P,
  pesos,
  revelar,
  sementeDoDia,
  simularLuta,
  sorte,
  subirTime,
  tema,
  textoDeCompartilhar,
  ultimoAndar,
  TROCAS,
  vidaMax,
  vivos,
  vizinhos,
  xpPara,
  type Casa,
  type Estado,
  type Inimigo,
  type Item,
  type Modo,
  type Mon,
  type Poke,
} from "./regras";
import { criarSom, type NomeDoSom } from "./som";

export interface Progresso {
  brasas: number;
  melhorias: string[];
}
export interface ProgressoDaConta extends Progresso {
  doDia: { andar: number; venceu: boolean } | null;
  recordes: Recordes;
  /** Já conquistou os 10 andares alguma vez (libera o Abismo sem fundo) */
  conquistou: boolean;
}
type Recordes = { dia: number | null; livre: number | null; infinito: number | null };
export interface RegistroNaConta {
  registrado: boolean;
  xp: number;
  brasas: number;
  progresso: Progresso;
}
/** Como o jogo fala com a conta (null = jogando sem entrar: fica tudo no navegador) */
export interface Conta {
  carregar(): Promise<ProgressoDaConta>;
  comprar(melhoria: string): Promise<Progresso>;
  registrar(e: Estado): Promise<RegistroNaConta>;
}
export interface OpcoesMasmorra {
  /** Hoje, no horário de Brasília (AAAA-MM-DD) */
  hoje: string;
  /** Link do resultado, pro compartilhar (a prévia do link mostra a imagem do resultado) */
  url: (e: Estado) => string;
  urlEntrar: string;
  conta: Conta | null;
}

const CHAVE = "dexforge:masmorra";
/** Os 1025 sprites da PokéAPI num só arquivo: 64 px cada, 32 por linha (recortados por posição) */
const ATLAS = "/masmorra/sprites.webp";
const NOMES: Record<Casa["t"], string> = {
  vazio: "Caminho livre", grama: "Grama alta", bau: "Baú", pocao: "Poção", fruta: "Fruta", armadilha: "Armadilha",
  escada: "Escada", fonte: "Fonte", mercador: "Mercador", funda: "Passagem funda",
};
const ITENS: [Item, string, string][] = [
  ["pocao", "Poção", "+40% de vida"],
  ["fruta", "Fruta", "+12 de energia"],
  ["reviver", "Reviver", "volta com 50%"],
];
const TEXTOS_DICA: Record<string, [string, string]> = {
  andar: ["chama", "Toque numa casa com cantos dourados para andar (no computador, WASD ou as setas). Cada passo gasta 1 de energia da tocha."],
  grama: ["grama", "A grama alta esconde Pokémon selvagens. Vencendo, seu time ganha experiência, e às vezes o selvagem quer entrar no time."],
  escada: ["escada", "Achou a escada! Pise nela para descer. Antes, vale explorar o andar atrás de itens, mas de olho na energia."],
  energia: ["fruta", "A energia está acabando. Coma uma fruta ou desça a escada (+5). Sem energia, cada passo machuca o time, e ele pode desmaiar."],
  itens: ["pocao", "Seu time está machucado. Toque na poção, abaixo do mapa, para curar 40% da vida de todos."],
  treinador: ["/masmorra/treinadores/mapa-novato.png", "Um treinador! As casas listradas de vermelho são a linha de visão dele: entre nelas e ele vem lutar. De treinador não se foge, mas vencer dá experiência e um prêmio."],
};
/** Sprites dos treinadores (personagens originais, arte/ do protótipo): batalha 56×96 e mapa 16×22 */
const DIR_TREINADORES = "/masmorra/treinadores";
const LARGURA_DO_SPRITE: Record<string, number> = { gemeas: 96, campistas: 96 };
const LARGURA_NO_MAPA: Record<string, number> = { gemeas: 26, campistas: 26 };
const DE_COSTAS = new Set(["gelo"]);
/** Altura da faixa de teto em cima do mapa, em casas (igual ao CSS de .palco e .mapa) */
const TETO = 0.4;
function boneco(id: string, escala = 1, retrato = false) {
  const larg = LARGURA_DO_SPRITE[id] ?? 56;
  const img = `<img class="boneco" src="${DIR_TREINADORES}/${id}.png" alt="" width="${larg * escala}" height="${96 * escala}">`;
  return retrato ? `<span class="retrato" style="width:${larg * escala}px;height:${44 * escala}px">${img}</span>` : img;
}

function ler<T>(chave: string, padrao: T): T {
  try {
    const v = localStorage.getItem(chave);
    return v ? { ...padrao, ...JSON.parse(v) } : padrao;
  } catch {
    return padrao;
  }
}
function gravar(chave: string, valor: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // Sem armazenamento: o jogo segue, só não lembra
  }
}
const esc = (t: string | number) =>
  String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
const posicao = (id: number) => {
  const k = id - 1;
  return `calc(${-(k % 32)} * var(--s)) calc(${-Math.floor(k / 32)} * var(--s))`;
};
const sprite = (id: number, brilhante = false) =>
  `<span class="sprite${brilhante ? " brilho" : ""}" style="background-position:${posicao(id)}" aria-hidden="true"></span>`;
const tipos = (p: Poke) =>
  p.tipos.map((t) => `<span class="tipo" style="background:${corDoTipo(t)};color:${corDoTextoSobreTipo(t)}">${nomeDoTipo(t)}</span>`).join(" ");
const nomesDosTipos = (p: Poke) => p.tipos.map(nomeDoTipo).join("/");
/** Os 10 andares (no Abismo, os 10 do bloco atual: 11 a 20, 21 a 30...) */
const pips = (andar: number, cls = "", infinito = false) => {
  const base = infinito ? Math.floor((andar - 1) / ANDARES) * ANDARES : 0;
  return `<div class="pips ${cls}" aria-hidden="true">${Array.from({ length: ANDARES }, (_, k) => {
    const n = base + k + 1;
    return `<i class="${n < andar ? "feito" : n === andar ? "agora" : ""} ${(infinito ? n % 5 === 0 : CHEFES.includes(n)) ? "chefe" : ""}"></i>`;
  }).join("")}</div>`;
};

const ESQUELETO = `
<div class="barra">
  <div><h1 id="mm-titulo">Masmorra</h1><p id="mm-sub">Desça 10 andares no escuro</p></div>
  <div class="acoes-topo"><button class="btn-menu" id="mm-som"></button><button class="btn-menu" id="mm-pausa" hidden>Pausar</button></div>
</div>
<div class="jogo sem-partida" id="mm-jogo">
  <section class="esq">
    <div class="status" id="mm-status"></div>
    <div class="aviso" id="mm-aviso" hidden></div>
    <div class="palco" id="mm-palco">
      <canvas id="mm-tela" aria-hidden="true"></canvas>
      <div class="mapa" id="mm-mapa" aria-label="Mapa do andar"></div>
      <div class="faixa" id="mm-faixa" aria-hidden="true"></div>
    </div>
    <div class="dica" id="mm-dica" hidden role="status"></div>
    <div class="caixa-texto" id="mm-registro" aria-live="polite"></div>
  </section>
  <aside class="dir">
    <div class="itens" id="mm-hud"></div>
    <h2 class="rot">Seu time</h2>
    <div class="time" id="mm-time"></div>
    <details class="como">
      <summary>Como jogar</summary>
      <div class="legenda" id="mm-legenda"></div>
      <p><b>Andar:</b> toque numa casa marcada ao lado, ou use WASD ou as setas. A tocha só ilumina as casas em volta.</p>
      <p><b>Lutar:</b> escolha quem luta; a vantagem de tipo conta muito. Depois de vencer, às vezes o selvagem quer entrar no time. Seus Pokémon evoluem ao subir de nível.</p>
      <p><b>Energia:</b> cada passo gasta 1. Sem energia, cada passo machuca o time, e ele pode desmaiar de cansaço. Descer a escada dá +5.</p>
      <p><b>Chefes:</b> guardam a escada nos andares 5 e 10. Se o time todo cair, a partida acaba.</p>
      <p><b>Treinadores:</b> ficam parados olhando para um lado. Entre nas casas listradas de vermelho e ele vem lutar: três Pokémon, um por um, ou quatro em dupla. Não dá para fugir, mas vencer dá experiência e um prêmio.</p>
    </details>
  </aside>
</div>
<div class="fundo-modal" id="mm-fundo"><div class="modal" id="mm-janela" role="dialog" aria-modal="true" aria-labelledby="mm-mtitulo"><h2 id="mm-mtitulo"></h2><div class="corpo" id="mm-corpo"></div></div></div>`;

export function montarMasmorra(raiz: HTMLElement, op: OpcoesMasmorra): () => void {
  raiz.innerHTML = ESQUELETO;
  const $ = (id: string) => {
    const el = raiz.querySelector<HTMLElement>(`#mm-${id}`);
    if (!el) throw new Error(`Masmorra: faltou #mm-${id}`);
    return el;
  };
  const talvez = (id: string) => raiz.querySelector<HTMLElement>(`#mm-${id}`);
  const movimento = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const som = criarSom();
  const tocar = (n: NomeDoSom) => som.tocar(n);
  let vivo = true;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const depois = (fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.delete(t);
      if (vivo) fn();
    }, ms);
    timers.add(t);
  };

  // ---------- Estado ----------
  let e: Estado | null = null;
  const E = (): Estado => {
    if (!e) throw new Error("Masmorra: sem partida");
    return e;
  };
  let meta: Progresso = ler(CHAVE + ":meta", { brasas: 0, melhorias: [] as string[] });
  let recordes = ler<Recordes>(CHAVE + ":recordes", { dia: null, livre: null, infinito: null });
  let conquistou = ler<{ sim: boolean }>(CHAVE + ":conquistou", { sim: false }).sim;
  let doDia = ler<{ dia: string | null; andar: number; venceu: boolean }>(CHAVE + ":dia", { dia: null, andar: 0, venceu: false });
  let dicas = ler<Record<string, number>>(CHAVE + ":dicas", {});
  let dicaAtual: string | null = null;
  const log = (t: string) => registrar(E(), t);
  const salvar = () => e && gravar(CHAVE, e);
  const jogouHoje = () => doDia.dia === op.hoje;

  if (op.conta) {
    op.conta
      .carregar()
      .then((p) => {
        if (!vivo) return;
        meta = { brasas: p.brasas, melhorias: p.melhorias };
        const maior = (a: number | null, b: number | null) => Math.max(a ?? 0, b ?? 0) || null;
        recordes = { dia: maior(recordes.dia, p.recordes.dia), livre: maior(recordes.livre, p.recordes.livre), infinito: maior(recordes.infinito, p.recordes.infinito) };
        conquistou = conquistou || p.conquistou;
        if (p.doDia) doDia = { dia: op.hoje, andar: p.doDia.andar, venceu: p.doDia.venceu };
        if (!e && aberto() && $("corpo").querySelector(".modos")) menu();
        // Uma partida que terminou sem conseguir ir pra conta (queda de conexão...): tenta de novo.
        // Partida terminada não volta pro jogo, então ela é lida do que ficou no navegador.
        const pendente = ler<Partial<Estado>>(CHAVE, {});
        if (pendente.fim && pendente.guardado === false && pendente.time?.length) {
          op.conta!
            .registrar(pendente as Estado)
            .then((r) => {
              meta = r.progresso;
              const agora = ler<Partial<Estado>>(CHAVE, {});
              // Só marca como guardada se ninguém começou outra partida nesse meio-tempo
              if (agora.fim && agora.guardado === false && agora.passos === pendente.passos && agora.andar === pendente.andar)
                gravar(CHAVE, { ...agora, guardado: true });
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }

  // ---------- Mapa ----------
  const tela = $("tela") as HTMLCanvasElement;
  const ctx = tela.getContext("2d")!;
  const baixa = document.createElement("canvas");
  baixa.width = baixa.height = LW;
  const cB = baixa.getContext("2d")!;
  const luz = document.createElement("canvas");
  luz.width = luz.height = LW;
  const cL = luz.getContext("2d")!;
  const luzImg = cL.createImageData(LW, LW);
  const atlas = new Image();
  atlas.src = ATLAS;
  let terreno: HTMLCanvasElement | null = null, chaveTerreno = "", ultimaLuz = "";
  let anim: { de: number; para: number; t0: number } | null = null;
  let olhar = -1, foco = -1, sujo = true, ultimo = 0, ocupado = false, quadroPedido = 0;
  atlas.onload = () => (sujo = true);
  const imagensDoMapa = new Map<string, HTMLImageElement>();
  function imagemNoMapa(t: Treinador) {
    const nome = `mapa-${t.tipo}${t.olha === "cima" && DE_COSTAS.has(t.tipo) ? "-costas" : ""}`;
    let img = imagensDoMapa.get(nome);
    if (!img) {
      img = new Image();
      img.onload = () => (sujo = true);
      img.src = `${DIR_TREINADORES}/${nome}.png`;
      imagensDoMapa.set(nome, img);
    }
    return img.complete && img.naturalWidth ? img : null;
  }
  /** Treinador andando até você, e quem acabou de te ver (o "!") */
  let andando: { t: Treinador; de: number; t0: number; dur: number } | null = null;
  let alerta: Treinador | null = null;
  const silhuetas = new Map<number, HTMLCanvasElement>();
  function silhueta(id: number) {
    if (silhuetas.has(id)) return silhuetas.get(id)!;
    if (!atlas.complete || !atlas.naturalWidth) return null;
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const c = cv.getContext("2d")!, k = id - 1;
    c.drawImage(atlas, (k % 32) * 64, Math.floor(k / 32) * 64, 64, 64, 0, 0, 64, 64);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#0b0610";
    c.fillRect(0, 0, 64, 64);
    silhuetas.set(id, cv);
    return cv;
  }
  // Um andar de enfeite atrás do menu, antes da primeira partida
  let demo: Estado | null = null;
  function andarDeEnfeite() {
    if (!demo) {
      demo = novaPartida("livre", op.hoje, 424242, []).e;
      demo.andar = 2;
      demo.semente = 7;
      gerarAndar(demo);
      demo.mapa.forEach((c) => (c.visto = true));
      demo.pos = 24;
    }
    return demo;
  }
  const centro = (i: number): [number, number] => [(i % N) + 0.5, Math.floor(i / N) + 0.5];
  function posAnimada(st: Estado, agora: number): [number, number] {
    const [x1, y1] = centro(st.pos);
    if (!anim || anim.para !== st.pos || !movimento) return [x1, y1];
    const k = Math.min(1, (agora - anim.t0) / 160), s = 1 - (1 - k) ** 3, [x0, y0] = centro(anim.de);
    if (k < 1) sujo = true;
    return [x0 + (x1 - x0) * s, y0 + (y1 - y0) * s];
  }
  function quadro(agora: number) {
    const st = e && e.mapa.length ? e : andarDeEnfeite(), t = agora / 1000;
    const chave = `${st.andar}:${st.semente}:${st === e}`;
    if (chave !== chaveTerreno || !terreno) {
      terreno = gerarTerreno(st);
      chaveTerreno = chave;
    }
    cB.globalCompositeOperation = "source-over";
    cB.drawImage(terreno, 0, 0);
    st.mapa.forEach((c, i) => {
      if (c.visto && c.t !== "vazio") OBJ[c.t]?.(cB, (i % N) * T, Math.floor(i / N) * T, t, i * 31 + st.andar, movimento);
    });
    // Luz da tocha, em faixas com pontilhado; só é recalculada quando você anda
    const [lx, ly] = posAnimada(st, agora);
    const fl = movimento ? Math.sin(t * 7.3) * 0.05 + Math.sin(t * 12.1) * 0.03 : 0;
    let vistos = 0;
    for (const c of st.mapa) if (c.visto) vistos++;
    const escuro = st.evento === "escuro";
    const chaveLuz = `${lx.toFixed(3)}|${ly.toFixed(3)}|${vistos}|${chave}|${escuro}`;
    if (chaveLuz !== ultimaLuz) {
      ultimaLuz = chaveLuz;
      const d = luzImg.data;
      for (let y = 0; y < LW; y++)
        for (let x = 0; x < LW; x++) {
          const i = Math.floor(x / T) + Math.floor(y / T) * N, o = (y * LW + x) * 4, b = BAYER[(x & 3) + (y & 3) * 4];
          d[o] = 6;
          d[o + 1] = 5;
          d[o + 2] = 12;
          if (!st.mapa[i].visto) {
            d[o + 3] = b < 2 ? 238 : 252;
            continue;
          }
          const dx = (x + 0.5) / T - lx, dy = (y + 0.5) / T - ly, dist = Math.sqrt(dx * dx + dy * dy);
          const L = escuro ? 1 - Math.min(1, Math.max(0, (dist - 0.35) / 0.9)) * 0.9 : 1 - Math.min(1, Math.max(0, (dist - 0.75) / 2.4)) * 0.74;
          const q = Math.min(1, Math.floor(L * 5 + b / 16) / 5);
          d[o + 3] = (1 - q) * 240;
        }
      cL.putImageData(luzImg, 0, 0);
    }
    cB.drawImage(luz, 0, 0);
    cB.globalCompositeOperation = "lighter";
    const g = cB.createRadialGradient(lx * T, ly * T, 0, lx * T, ly * T, T * 2.4 * (1 + fl));
    g.addColorStop(0, "rgba(255,160,70,.22)");
    g.addColorStop(1, "rgba(255,160,70,0)");
    cB.fillStyle = g;
    cB.fillRect(0, 0, LW, LW);
    cB.globalCompositeOperation = "source-over";
    // Ampliação, sem suavizar. Em cima do mapa fica uma faixa de teto, para a cabeça de
    // quem está na primeira linha (treinadores, seu Pokémon) não ser cortada pela borda.
    const D = tela.width, S = D / N, topo = tela.height - D;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const teto = ctx.createLinearGradient(0, 0, 0, topo);
    teto.addColorStop(0, "#06050a");
    teto.addColorStop(1, "#110e18");
    ctx.fillStyle = teto;
    ctx.fillRect(0, 0, D, topo);
    ctx.setTransform(1, 0, 0, 1, 0, topo);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(baixa, 0, 0, D, D);
    // Casas ao alcance: cantos dourados que piscam
    if (st === e && !e.fim) {
      const a = movimento ? 0.55 + 0.35 * Math.sin(t * 4) : 0.8;
      ctx.lineWidth = Math.max(2, S * 0.05);
      ctx.lineCap = "square";
      for (const j of vizinhos(e.pos)) {
        const x = (j % N) * S, y = Math.floor(j / N) * S, m = S * 0.12, l = S * 0.2;
        if (j === foco) {
          ctx.fillStyle = "rgba(255,214,140,.16)";
          ctx.fillRect(x + 2, y + 2, S - 4, S - 4);
        }
        ctx.strokeStyle = j === foco ? "rgba(255,236,190,1)" : `rgba(255,214,140,${a})`;
        ctx.beginPath();
        ctx.moveTo(x + m, y + m + l); ctx.lineTo(x + m, y + m); ctx.lineTo(x + m + l, y + m);
        ctx.moveTo(x + S - m - l, y + m); ctx.lineTo(x + S - m, y + m); ctx.lineTo(x + S - m, y + m + l);
        ctx.moveTo(x + m, y + S - m - l); ctx.lineTo(x + m, y + S - m); ctx.lineTo(x + m + l, y + S - m);
        ctx.moveTo(x + S - m - l, y + S - m); ctx.lineTo(x + S - m, y + S - m); ctx.lineTo(x + S - m, y + S - m - l);
        ctx.stroke();
      }
    }
    // Chefe na escada, em silhueta
    st.mapa.forEach((c, i) => {
      if (!c.visto || !c.chefe) return;
      const sil = silhueta(c.chefe.id);
      if (!sil) return;
      const x = (i % N) * S, y = Math.floor(i / N) * S, tam = S * 1.15;
      ctx.save();
      ctx.shadowColor = "#ff2d55";
      ctx.shadowBlur = S * 0.35 * (movimento ? 0.7 + 0.3 * Math.sin(t * 3) : 1);
      ctx.drawImage(sil, x + S / 2 - tam / 2, y + S / 2 - tam / 2 - S * 0.1, tam, tam);
      ctx.restore();
    });
    // Treinadores: linha de visão listrada, o bonequinho e o "!" quando te vê
    if (st === e) {
      for (const tr of e.treinadores ?? []) {
        if (!e.mapa[tr.pos].visto && tr !== alerta && andando?.t !== tr) continue;
        if (!tr.vencido && andando?.t !== tr) {
          ctx.save();
          for (const j of visaoDe(e, tr)) {
            if (!e.mapa[j].visto || j === e.pos) continue;
            const x = (j % N) * S, y = Math.floor(j / N) * S;
            ctx.beginPath();
            ctx.rect(x, y, S, S);
            ctx.clip();
            ctx.fillStyle = "rgba(255,90,110,.16)";
            ctx.fillRect(x, y, S, S);
            ctx.strokeStyle = "rgba(255,90,110,.34)";
            ctx.lineWidth = S * 0.07;
            for (let k = -S; k < S * 2; k += S * 0.26) {
              ctx.moveTo(x + k, y + S);
              ctx.lineTo(x + k + S, y);
            }
            ctx.stroke();
            ctx.restore();
            ctx.save();
            ctx.strokeStyle = "rgba(255,90,110,.5)";
            ctx.lineWidth = Math.max(1, S * 0.03);
            ctx.strokeRect(x + 1, y + 1, S - 2, S - 2);
          }
          ctx.restore();
        }
        const img = imagemNoMapa(tr);
        if (!img) continue;
        let [cx, cy] = centro(tr.pos);
        if (andando?.t === tr) {
          const k = Math.min(1, (agora - andando.t0) / andando.dur), [x0, y0] = centro(andando.de);
          cx = x0 + (cx - x0) * k;
          cy = y0 + (cy - y0) * k;
          sujo = true;
        }
        const w = (S * (LARGURA_NO_MAPA[tr.tipo] ?? 16)) / 16, h = (S * 22) / 16, bx = cx * S - w / 2, by = cy * S + S / 2 - h - S * 0.04;
        ctx.fillStyle = "rgba(0,0,0,.45)";
        ctx.beginPath();
        ctx.ellipse(cx * S, cy * S + S * 0.38, S * 0.3, S * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        if (tr.vencido) {
          ctx.globalAlpha = 0.55;
          ctx.filter = "grayscale(0.8) brightness(0.8)";
        }
        ctx.drawImage(img, bx, by, w, h);
        ctx.restore();
        if (tr === alerta) {
          const bw = S * 0.42, bh = S * 0.5, ex = cx * S - bw / 2, ey = by - bh - S * 0.08;
          ctx.fillStyle = "#1a1420";
          ctx.fillRect(ex - 2, ey - 2, bw + 4, bh + 4);
          ctx.fillStyle = "#fff";
          ctx.fillRect(ex, ey, bw, bh);
          ctx.fillStyle = "#c4122f";
          ctx.fillRect(cx * S - S * 0.05, ey + bh * 0.14, S * 0.1, bh * 0.48);
          ctx.fillRect(cx * S - S * 0.05, ey + bh * 0.72, S * 0.1, bh * 0.14);
        }
      }
    }
    // Você
    if (st === e && e.time.length && atlas.complete && atlas.naturalWidth) {
      const id = (vivos(e)[0] || e.time[0]).id, k = id - 1, cx = lx * S, cy = ly * S;
      const pulo = movimento ? Math.abs(Math.sin(t * 3.2)) * S * 0.05 : 0, tam = S * 1.22;
      ctx.fillStyle = "rgba(0,0,0,.5)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + S * 0.34, S * 0.28, S * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(cx, cy - pulo - S * 0.12);
      ctx.scale(olhar, 1);
      ctx.drawImage(atlas, (k % 32) * 64, Math.floor(k / 32) * 64, 64, 64, -tam / 2, -tam / 2, tam, tam);
      ctx.restore();
    }
  }
  function loop(agora: number) {
    quadroPedido = requestAnimationFrame(loop);
    if (document.hidden) return;
    if (aberto() && !sujo) return;
    if (movimento ? agora - ultimo < 42 : !sujo) return;
    ultimo = agora;
    sujo = false;
    quadro(agora);
  }
  function medir() {
    const dpr = window.devicePixelRatio || 1;
    const D = Math.max(LW, Math.round(($("palco").clientWidth * dpr) / LW) * LW);
    const topo = Math.round((D / N) * TETO);
    if (tela.width !== D || tela.height !== D + topo) {
      tela.width = D;
      tela.height = D + topo;
    }
    sujo = true;
    quadro(performance.now());
  }
  const observador = new ResizeObserver(medir);
  observador.observe($("palco"));

  function faixa(t1: string, t2: string, t3 = "") {
    if (!movimento) return;
    const f = $("faixa");
    f.innerHTML = `<b>${t1}</b><span>${t2}</span>${t3 ? `<small>${t3}</small>` : ""}`;
    f.classList.remove("ativa");
    void f.offsetWidth;
    f.classList.add("ativa");
  }

  // ---------- Dicas da primeira partida ----------
  function dica(id: string) {
    if (dicas.off || dicas[id] || dicaAtual) return;
    dicaAtual = id;
    dicas = { ...dicas, [id]: 1 };
    gravar(CHAVE + ":dicas", dicas);
    const [ic, txt] = TEXTOS_DICA[id];
    $("dica").innerHTML = `<img class="pix ${ic.startsWith("/") ? "retrato-dica" : ""}" src="${ic.startsWith("/") ? ic : icone(ic)}" alt=""><div><p>${txt}</p><div class="linha"><button data-dica="ok">Entendi</button><button class="fraco" data-dica="off">Pular as dicas</button></div></div>`;
    $("dica").hidden = false;
  }
  function fecharDica(off = false) {
    dicaAtual = null;
    $("dica").hidden = true;
    if (off) {
      dicas = { ...dicas, off: 1 };
      gravar(CHAVE + ":dicas", dicas);
    } else depois(() => e && !e.fim && verDicas(), 400);
  }
  function verDicas() {
    if (!e || e.fim || !e.mapa.length) return;
    if (!dicas.andar) return dica("andar");
    if (e.mapa.some((c) => c.visto && c.t === "grama")) dica("grama");
    if (e.mapa.some((c) => c.visto && c.t === "escada" && !c.chefe)) dica("escada");
    if (e.energia <= 6) dica("energia");
    const st = e;
    if ((st.treinadores ?? []).some((t) => !t.vencido && st.mapa[t.pos].visto)) dica("treinador");
    if (e.itens.pocao && vivos(e).some((m) => m.vida / vidaMax(m) < 0.5)) dica("itens");
  }

  // ---------- Janelas ----------
  function modal(titulo: string, corpo: string, esconderTitulo = false) {
    $("mtitulo").textContent = titulo;
    $("mtitulo").className = esconderTitulo ? "oculto" : "";
    $("corpo").innerHTML = corpo;
    $("fundo").classList.add("aberto");
    $("janela").scrollTop = 0;
    sujo = true;
    depois(() => $("corpo").querySelector<HTMLElement>("button:not(:disabled)")?.focus(), 30);
  }
  function fecharModal() {
    $("fundo").classList.remove("aberto");
    sujo = true;
    if (e && e.mapa.length && !e.fim) depois(verDicas, 300);
  }
  const aberto = () => $("fundo").classList.contains("aberto");

  // ---------- Tela ----------
  function botaoSom() {
    const b = $("som"), ligado = som.ligado();
    b.setAttribute("aria-pressed", String(ligado));
    b.setAttribute("aria-label", ligado ? "Desligar o som" : "Ligar o som");
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${
      ligado ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'
    }</svg><span class="btn-som-txt">Som</span>`;
  }
  function desenhar() {
    const e = E();
    sujo = true;
    const t = tema(e.andar);
    raiz.style.setProperty("--acento", t.acento);
    $("jogo").classList.remove("sem-partida");
    $("pausa").hidden = e.fim;
    const inf = e.modo === "infinito";
    $("titulo").textContent = e.modo === "dia" ? "Masmorra do Dia" : inf ? "Abismo sem fundo" : "Partida livre";
    $("sub").textContent = `${inf ? `Andar ${e.andar}` : `Andar ${e.andar} de ${ANDARES}`} · ${e.evento ? EVENTOS[e.evento].nome : t.nome}`;
    $("status").innerHTML = `<div class="prof"><div class="prof-num"><b>${e.andar}</b><span>${inf ? "andar" : `/${ANDARES}`}</span></div>${pips(e.andar, "", inf)}</div>
      <div class="energia ${e.energia <= 5 ? "baixa" : ""}"><img class="pix" src="${icone("chama")}" alt=""><div><div class="en-num"><b>${e.energia}</b><span>${
        e.energia > 0 ? "energia" : "acabou: o time se cansa"
      }</span></div><span class="trilho"><i style="width:${Math.min(100, (100 * e.energia) / ENERGIA_INICIAL)}%"></i></span></div></div>`;
    const ac = alvoChefe(e);
    $("aviso").hidden = !ac && !e.evento;
    $("aviso").classList.toggle("evento", !ac && !!e.evento);
    if (ac) $("aviso").innerHTML = `<span>Chefe do andar ${ac.alvo}:</span>${tipos(ac.p)}<span class="dica-aviso">leve quem tenha vantagem</span>`;
    else if (e.evento) $("aviso").innerHTML = `<span><b>${EVENTOS[e.evento].nome}:</b> ${EVENTOS[e.evento].aviso}</span>`;
    $("hud").innerHTML = ITENS.map(
      ([k, nome, ef]) =>
        `<button class="item" data-item="${k}" ${e.itens[k] ? "" : "disabled"} aria-label="Usar ${nome}: ${ef}. Você tem ${e.itens[k]}."><img class="pix" src="${icone(k)}" alt=""><span class="nome">${nome}</span><small>${ef}</small><span class="qtd">${e.itens[k]}</span></button>`
    ).join("");
    const alcance = new Set(e.fim ? [] : vizinhos(e.pos));
    $("mapa").innerHTML = e.mapa
      .map((c, i) => {
        const pode = alcance.has(i);
        const nome = i === e.pos ? "Você" : !c.visto ? "Escuro" : c.chefe ? "Chefe" : NOMES[c.t];
        return `<button class="casa ${pode ? "alcance" : ""}" data-casa="${i}" ${pode ? "" : "disabled"} aria-label="${nome}${pode ? ": andar até aqui" : ""}"></button>`;
      })
      .join("");
    $("registro").innerHTML = e.registro.slice(0, 2).map((r, k) => `<p class="${k ? "velho" : ""}">${esc(r)}</p>`).join("");
    const frente = vivos(e)[0];
    $("time").innerHTML =
      e.time
        .map((m) => {
          const max = vidaMax(m), v = m.vida / max, ev = EVO[m.id] ? Math.min(...EVO[m.id].map((o) => o[1])) : 0;
          const tag = m === frente && e.time.length > 1 ? '<span class="tag">à frente</span>' : m.vida <= 0 ? '<span class="tag ruim">caído</span>' : "";
          return `<div class="membro ${m.vida <= 0 ? "caido" : ""}"><div class="m-foto">${sprite(m.id, m.brilhante)}${tag}</div>
          <div class="m-info"><b>${m.brilhante ? '<span class="estrela" title="Brilhante">✦</span> ' : ""}${esc(P(m.id).nome)}</b>
          <span class="barra-v ${v < 0.3 ? "baixa" : ""}"><i style="width:${100 * v}%"></i></span><span class="m-nv">Nv ${m.nivel}</span><small class="m-hp" aria-label="Vida ${m.vida} de ${max}">${m.vida}/${max}</small>
          <span class="barra-v xp" title="Experiência"><i style="width:${Math.min(100, (100 * m.xp) / xpPara(m.nivel))}%"></i></span>
          ${ev ? `<small class="m-evo">Evolui no Nv ${ev}</small>` : ""}</div></div>`;
        })
        .join("") +
      Array.from({ length: maxTime(e) - e.time.length }, () => '<div class="membro vago"><b>Vaga livre</b><small>Vença selvagens para recrutar</small></div>').join("");
    $("time").classList.toggle("quatro", maxTime(e) === 4);
    if (!aberto()) verDicas();
  }

  // ---------- Menu e Acampamento ----------
  function menu() {
    if (!e || e.fim) {
      $("titulo").textContent = "Masmorra";
      $("sub").textContent = "Desça 10 andares no escuro";
    }
    const botaoDia = jogouHoje()
      ? `<button class="modo forte" disabled><b>Masmorra do Dia</b><span>${doDia.venceu ? "Hoje você conquistou os 10 andares!" : `Hoje você chegou no andar ${doDia.andar}.`}</span><small>Uma masmorra nova amanhã, à meia-noite</small></button>`
      : `<button class="modo forte" data-acao="dia"><b>Masmorra do Dia</b><span>O mesmo mapa para todo mundo hoje; vale uma partida</span><small>${recordes.dia ? `Seu recorde: andar ${recordes.dia}` : "Ainda sem recorde"}</small></button>`;
    modal(
      "Masmorra",
      `<div class="logo"><img class="pix" src="${icone("escada")}" alt="">Masmorra</div>
      <p class="lema">Desça 10 andares no escuro. Você entra com um Pokémon e monta o time lá dentro.</p>
      <div class="modos">${botaoDia}
        <button class="modo" data-acao="livre"><b>Partida livre</b><span>Um mapa novo a cada vez, com as melhorias do Acampamento</span><small>${recordes.livre ? `Seu recorde: andar ${recordes.livre}` : "Ainda sem recorde"}</small></button>
        ${
          conquistou
            ? `<button class="modo abismo" data-acao="infinito"><b>Abismo sem fundo</b><span>Os andares não acabam: um chefe a cada 5, e do 20 pra baixo o Abismo fica cada vez mais bravo. Até onde você desce?</span><small>${recordes.infinito ? `Seu recorde: andar ${recordes.infinito}` : "Ainda sem recorde"}</small></button>`
            : `<button class="modo abismo" disabled><b>Abismo sem fundo</b><span>Conquiste os 10 andares da masmorra para liberar</span><small>Bloqueado</small></button>`
        }
      </div>
      <div class="linha-btn"><button class="btn" data-acao="acampamento">Acampamento · <span class="cor-ambar">${meta.brasas} brasas</span></button></div>
      <ul class="dicas">
        <li><img class="pix" src="${icone("grama")}" alt="">Pokémon selvagens na grama: vença e recrute</li>
        <li><img class="pix" src="${icone("chama")}" alt="">Cada passo gasta energia da tocha</li>
        <li><img class="pix" src="${icone("escada")}" alt="">Chefes guardam a escada nos andares 5 e 10</li>
      </ul>`,
      true
    );
  }
  function acampamento(erro = "") {
    modal(
      "Acampamento",
      `<div class="saldo"><span class="brasas"><img class="pix" src="${icone("chama")}" alt="">${meta.brasas} brasas</span></div>
      <p class="nota">Você ganha brasas em toda partida: 2 por andar, 1 por Pokémon vencido, 8 por chefe e 20 se conquistar a masmorra. As melhorias valem na Partida livre e no Abismo; a Masmorra do Dia continua igual para todo mundo.</p>
      ${op.conta ? "" : `<p class="nota">Sem entrar, as brasas ficam só neste navegador. <a href="${op.urlEntrar}">Entre com o Google</a> para guardar na sua conta.</p>`}
      ${erro ? `<p class="nota erro">${erro}</p>` : ""}
      <div class="melhorias">${MELHORIAS.map((m) => {
        const tem = meta.melhorias.includes(m.id);
        return `<div class="melhoria ${tem ? "feita" : ""}"><img class="pix" src="${icone(m.icone)}" alt=""><div><b>${m.nome}</b><small>${m.desc}</small></div>${
          tem ? '<span class="feito-txt">Comprada</span>' : `<button class="btn ${meta.brasas >= m.custo ? "forte" : ""}" data-melhoria="${m.id}" ${meta.brasas >= m.custo ? "" : "disabled"}>${m.custo} brasas</button>`
        }</div>`;
      }).join("")}</div>
      <div class="linha-btn"><button class="btn" data-acao="menu">Voltar</button></div>`
    );
  }
  async function comprar(id: string) {
    const m = MELHORIAS.find((x) => x.id === id);
    if (!m || meta.melhorias.includes(id) || meta.brasas < m.custo) return;
    if (op.conta) {
      try {
        meta = await op.conta.comprar(id);
      } catch {
        return acampamento("Não deu pra comprar agora. Tente de novo em instantes.");
      }
    } else {
      meta = { brasas: meta.brasas - m.custo, melhorias: [...meta.melhorias, id] };
      gravar(CHAVE + ":meta", meta);
    }
    if (vivo) acampamento();
  }

  // ---------- Partida ----------
  let iniciais: Poke[] = [];
  function iniciarPartida(modo: Modo) {
    if (modo === "dia" && jogouHoje()) return menu();
    if (modo === "infinito" && !conquistou) return menu();
    const semente = modo === "dia" ? sementeDoDia(op.hoje) : (Math.random() * 2 ** 31) | 0;
    const nova = novaPartida(modo, op.hoje, semente, meta.melhorias);
    e = nova.e;
    iniciais = nova.iniciais;
    modal(
      "Escolha seu parceiro",
      `<p>Ele entra com você no nível ${bonus(e, "treino") ? 10 : 8}. O resto do time você recruta lá dentro.</p>
      <div class="opcoes ${iniciais.length === 4 ? "quatro" : ""}">${iniciais
        .map(
          (p) =>
            `<button class="opcao" data-inicial="${p.id}" style="--cor:${corDoTipo(p.tipos[0])}"><span class="o-foto">${sprite(p.id)}</span><b>${esc(p.nome)}</b><span class="chips">${tipos(p)}</span></button>`
        )
        .join("")}</div>`
    );
  }
  function escolherInicial(id: number) {
    if (!iniciais.some((p) => p.id === id)) return;
    comecar(E(), id);
    fecharModal();
    desenhar();
    salvar();
    tocar("descer");
    faixa("Andar 1", tema(1).nome);
  }

  let depoisEvo: (() => void) | null = null;
  function seguirCom(fn: () => void) {
    const prox = E().filaEvo.shift();
    if (!prox) {
      depoisEvo = null;
      return fn();
    }
    depoisEvo = () => seguirCom(fn);
    const [a, b] = prox;
    tocar("evolucao");
    modal(
      "Evolução!",
      `<div class="evo-cena"><span class="evo-a">${sprite(a)}</span><span class="evo-b">${sprite(b)}</span></div>
      <p class="evo-txt">${esc(P(a).nome)} evoluiu para <b>${esc(P(b).nome)}</b>!</p>
      <div class="linha-btn"><button class="btn forte" data-acao="evoOk">Continuar</button></div>`
    );
    desenhar();
    salvar();
  }
  const fechar = () => {
    fecharModal();
    desenhar();
  };

  function andar(i: number) {
    const e = E();
    if (ocupado || e.fim || !vizinhos(e.pos).includes(i) || aberto() || !vivos(e).length) return;
    const de = e.pos;
    // Na casa de um treinador não se entra: fala com ele (e a luta começa)
    const naCasa = treinadorEm(e, i);
    if (naCasa && !naCasa.vencido) {
      naCasa.olha = i - de === N ? "cima" : i - de === -N ? "baixo" : i - de === 1 ? "esquerda" : "direita";
      return avistado(naCasa);
    }
    if (i % N < de % N) olhar = 1;
    else if (i % N > de % N) olhar = -1;
    e.pos = i;
    e.passos++;
    anim = { de, para: i, t0: performance.now() };
    foco = -1;
    tocar("passo");
    if (e.energia > 0) {
      e.energia--;
      if (e.energia === 0) log("A energia acabou! Agora cada passo machuca o time.");
    } else {
      vivos(e).forEach((m) => (m.vida = Math.max(0, m.vida - Math.ceil(vidaMax(m) * 0.08))));
      log("Sem energia: o time está exausto e perde vida a cada passo.");
      tocar("cansa");
    }
    revelar(e);
    const depoisDoPasso = (fn: () => void) => {
      desenhar();
      if (!movimento) return fn();
      ocupado = true;
      depois(() => {
        ocupado = false;
        fn();
      }, 190);
    };
    if (!vivos(e).length) {
      salvar();
      return depoisDoPasso(desmaioDeCansaco);
    }
    const c = e.mapa[i];
    // Entrou na linha de visão de um treinador: ele vem até você (antes da grama, da escada...)
    const viu = quemVe(e, i);
    const interativa = (c.t === "grama" && c.selvagem) || c.t === "escada" || c.t === "mercador" || c.t === "funda";
    if (viu && interativa) return depoisDoPasso(() => avistado(viu));
    if (c.t === "grama" && c.selvagem) return depoisDoPasso(() => batalhar(c.selvagem!, false));
    if (c.t === "escada") return depoisDoPasso(() => (c.chefe ? batalhar(c.chefe, true) : perguntarDescer()));
    if (c.t === "mercador") return depoisDoPasso(() => abrirMercador(c));
    if (c.t === "funda") return depoisDoPasso(perguntarFunda);
    if (c.t === "bau") abrirBau(c);
    else if (c.t === "pocao") { e.itens.pocao++; c.t = "vazio"; log("Achou uma poção."); tocar("item"); }
    else if (c.t === "fruta") { e.itens.fruta++; c.t = "vazio"; log("Achou uma fruta."); tocar("item"); }
    else if (c.t === "armadilha") {
      vivos(e).forEach((m) => (m.vida = Math.max(1, m.vida - Math.ceil(vidaMax(m) * 0.2))));
      c.t = "vazio";
      log("Armadilha! O time todo se machucou.");
      tocar("armadilha");
    } else if (c.t === "fonte") {
      vivos(e).forEach((m) => (m.vida = vidaMax(m)));
      c.t = "vazio";
      log("Uma fonte! O time está curado.");
      tocar("fonte");
    }
    desenhar();
    salvar();
    if (viu) return depoisDoPasso(() => avistado(viu));
    if (e.filaEvo.length) depoisDoPasso(() => seguirCom(fechar));
  }
  /** O treinador te viu: "!", ele anda até parar do seu lado, e começa a luta */
  function avistado(t: Treinador) {
    const e = E();
    e.mapa[t.pos].visto = true;
    alerta = t;
    ocupado = true;
    sujo = true;
    tocar("avistou");
    const caminho = caminhoAte(t, e.pos);
    depois(() => {
      if (caminho.length) {
        const dur = movimento ? 170 * caminho.length : 0;
        andando = { t, de: t.pos, t0: performance.now(), dur };
        t.pos = caminho[caminho.length - 1];
        e.mapa[t.pos].visto = true;
        sujo = true;
        salvar();
        depois(() => {
          andando = null;
          comecarTreinador(t);
        }, dur + 120);
      } else comecarTreinador(t);
    }, movimento ? 650 : 0);
  }
  function desmaioDeCansaco() {
    const tem = E().itens.reviver > 0;
    modal(
      "O time desmaiou de cansaço",
      `<p>Sem energia, seu time não aguentou mais andar.${tem ? " Você ainda tem um cristal de reviver, mas a energia continua zerada: corra para a escada ou ache uma fruta." : ""}</p>
      <div class="linha-btn">${tem ? '<button class="btn" data-acao="fim">Desistir</button><button class="btn forte" data-acao="reviverCansaco">Usar o cristal</button>' : '<button class="btn forte" data-acao="fim">Ver resultado</button>'}</div>`
    );
  }
  function abrirBau(c: Casa) {
    const e = E();
    c.t = "vazio";
    tocar("bau");
    const premio = pesos<Item | "treino">(e, [["pocao", 38], ["fruta", 30], ["reviver", 12], ["treino", 20]]);
    if (premio === "treino") {
      subirTime(e);
      log("Baú: um cristal de treino! Todo o time subiu um nível.");
    } else {
      e.itens[premio]++;
      log(`Baú: ${{ pocao: "uma poção", fruta: "uma fruta", reviver: "um cristal de reviver" }[premio]}.`);
    }
  }
  function abrirMercador(c: Casa) {
    const e = E();
    modal(
      "Mercador",
      `<p>Uma troca por visita. Se não quiser nada agora, dá pra voltar depois.</p>
      <div class="trocas">${(c.trocas ?? [])
        .map((id) => {
          const t = TROCAS[id];
          return `<button class="troca" data-troca="${id}" ${t.pode(e) ? "" : "disabled"}><span>Dar ${t.da}</span><span class="seta">por</span><span class="recebe">${t.recebe}</span></button>`;
        })
        .join("")}</div>
      <div class="linha-btn"><button class="btn" data-acao="ficar">Seguir em frente</button></div>`
    );
  }
  function trocar(id: string) {
    const e = E(), c = e.mapa[e.pos], t = TROCAS[id];
    if (!t || c.t !== "mercador" || !t.pode(e)) return;
    t.fazer(e);
    c.t = "vazio";
    delete c.trocas;
    tocar("item");
    log(`Mercador: deu ${t.da} e recebeu ${t.recebe}.`);
    desenhar();
    salvar();
    seguirCom(fechar);
  }
  function perguntarFunda() {
    const e = E(), alvo = e.andar + 2;
    modal(
      "Passagem funda",
      `<p>Uma fenda desce direto para o andar ${alvo}. Você pula o andar ${e.andar + 1} inteiro, com os itens e a experiência que teria lá.</p>
      <div class="linha-btn"><button class="btn" data-acao="ficar">Ficar aqui</button><button class="btn forte" data-acao="pular">Pular para o andar ${alvo}</button></div>`
    );
  }
  function perguntarDescer() {
    const e = E();
    if (e.andar >= ultimoAndar(e)) return fimDeJogo(true);
    const prox = e.andar + 1, chefe = ehChefe(e, prox), ac = alvoChefe(e);
    modal(
      `Escada para o andar ${prox}`,
      `<p>Descer agora ou explorar mais este andar? Ao descer, você ganha 5 de energia.${chefe ? ` Um chefe${ac ? " do tipo " + nomesDosTipos(ac.p) : ""} espera lá embaixo.` : ""}</p>
      <div class="linha-btn"><button class="btn" data-acao="ficar">Explorar mais</button><button class="btn forte" data-acao="descer">Descer</button></div>`
    );
  }
  function descer() {
    const e = E();
    descerPara(e, e.andar + 1);
    anim = null;
    const chefe = ehChefe(e, e.andar), ac = alvoChefe(e), tiposTxt = ac ? nomesDosTipos(ac.p) : "";
    const ev = e.evento ? EVENTOS[e.evento] : null;
    const frase = chefe ? "Um chefe guarda a escada deste andar." : ac ? `Dizem que um chefe do tipo ${tiposTxt} espera no andar ${ac.alvo}.` : "";
    log(`Andar ${e.andar}: ${ev ? ev.nome : tema(e.andar).nome}.${frase ? " " + frase : ""}${ev ? " " + ev.aviso : ""}`);
    if (e.andar === ANDAR_DA_FURIA + 1)
      log("O Abismo ficou bravo: daqui pra baixo, os Pokémon sobem de nível mais rápido e batem mais forte a cada andar.");
    const furia = Math.round((furiaDoAbismo(e.andar) - 1) * 100);
    fechar();
    salvar();
    tocar("descer");
    faixa(
      `Andar ${e.andar}`,
      ev ? ev.nome : tema(e.andar).nome,
      chefe ? "Um chefe guarda a escada" : ac ? `Chefe do tipo ${tiposTxt} no andar ${ac.alvo}` : ev ? ev.aviso : furia ? `Fúria do Abismo: os Pokémon batem ${furia}% mais forte` : ""
    );
  }

  // ---------- Batalha ----------
  let luta: {
    x: Rival;
    chefe: boolean;
    rapido: boolean;
    novo?: Mon;
    /** Luta com treinador */
    tr?: Treinador;
    xp?: number;
    /** Em dupla: quem está em campo, e quem você marcou pra entrar */
    campo?: Campo | null;
    marcados?: number[];
    precisa?: number;
  } | null = null;
  const nomeDoSelvagem = (x: Inimigo) => `${P(x.id).nome}${x.brilhante ? " brilhante" : ""}`;
  const L = () => {
    if (!luta) throw new Error("Masmorra: sem luta");
    return luta;
  };
  function batalhar(inimigo: Inimigo, chefe: boolean) {
    const vidaCheia = Math.floor(vidaMax(inimigo) * (chefe ? 1.8 : 1));
    luta = { x: { ...inimigo, vida: vidaCheia, vidaMax: vidaCheia }, chefe, rapido: false };
    tocar(inimigo.brilhante ? "brilhante" : "encontro");
    if (inimigo.brilhante) log(`Um ${P(inimigo.id).nome} brilhante apareceu!`);
    escolherLutador();
  }
  function cena(x: Inimigo & { vida: number; vidaMax: number }, m: Mon | null, chefe: boolean) {
    const t = tema(E().andar), px = P(x.id), pv = x.vida / x.vidaMax;
    let caixaMeu = `<div class="hp meu vazio-hp">Quem vai lutar?</div>`;
    if (m) {
      const max = vidaMax(m), v = m.vida / max;
      caixaMeu = `<div class="hp meu"><div class="hp-top"><b>${esc(P(m.id).nome)}</b><span>Nv ${m.nivel}</span></div><span class="barra-v ${v < 0.3 ? "baixa" : ""}" id="mm-bMeu"><i id="mm-vMeu" style="width:${100 * v}%"></i></span><small id="mm-nMeu">${m.vida}/${max}</small></div>`;
    }
    return `<div class="cena ${chefe ? "de-chefe" : ""}" id="mm-cena" style="--ceu1:${t.ceu[0]};--ceu2:${t.ceu[1]};--plat:${t.plat}">
      <div class="hp dele"><div class="hp-top"><b>${x.brilhante ? '<span class="estrela">✦</span> ' : ""}${esc(px.nome)}</b><span>Nv ${x.nivel}</span></div><div class="hp-tipos">${tipos(px)}</div><span class="barra-v ${pv < 0.3 ? "baixa" : ""}" id="mm-bDele"><i id="mm-vDele" style="width:${100 * pv}%"></i></span><small id="mm-nDele">${x.vida}/${x.vidaMax}</small></div>
      <div class="poke dele"><span class="plat"></span>${sprite(x.id, x.brilhante)}<span class="dano" id="mm-dDele"></span></div>
      <div class="poke meu"><span class="plat"></span>${m ? sprite(m.id, m.brilhante) + '<span class="dano" id="mm-dMeu"></span>' : '<span class="vazio-poke">?</span>'}</div>
      ${caixaMeu}
      ${m && movimento ? '<span class="pular" id="mm-pular">toque para acelerar</span>' : ""}
    </div>`;
  }
  function escolherLutador() {
    const e = E(), { x, chefe, tr } = L(), px = P(x.id);
    const opcoes = e.time
      .map((m, i) => {
        const mult = melhorEfeito(m.id, x.id), contra = melhorEfeito(x.id, m.id), max = vidaMax(m), v = m.vida / max;
        const chip =
          mult >= 2 ? `<span class="mult bom">ataca ${mult}×</span>`
          : mult < 1 ? `<span class="mult ruim">ataca ${mult === 0 ? "0" : mult === 0.25 ? "¼" : "½"}×</span>`
          : `<span class="mult">ataca 1×</span>`;
        const sofre = contra >= 2 ? `<span class="mult ruim">sofre ${contra}×</span>` : contra < 1 ? `<span class="mult bom">resiste</span>` : "";
        return `<button class="opcao" data-lutador="${i}" ${m.vida <= 0 ? "disabled" : ""} style="--cor:${corDoTipo(P(m.id).tipos[0])}"><span class="o-foto">${sprite(m.id)}</span><b>${esc(P(m.id).nome)}</b><small>Nv ${m.nivel} · ${m.vida}/${max}</small><span class="barra-v mini ${v < 0.3 ? "baixa" : ""}"><i style="width:${100 * v}%"></i></span><span class="chips">${m.vida <= 0 ? '<span class="mult">caído</span>' : chip + sofre}</span></button>`;
      })
      .join("");
    let dicaLuta = "";
    if (!dicas.off && !dicas.luta) {
      dicas = { ...dicas, luta: 1 };
      gravar(CHAVE + ":dicas", dicas);
      dicaLuta = '<p class="dica-luta">Dica: escolha quem tem “ataca 2×”. A vantagem de tipo dobra o dano; “sofre 2×” quer dizer que ele apanha em dobro.</p>';
    }
    modal(
      tr ? `${tipoDeTreinador(tr.tipo).nome}: ${px.nome}` : chefe ? `Chefe do andar ${e.andar}!` : x.brilhante ? `Um ${px.nome} brilhante!` : `Um ${px.nome} selvagem!`,
      `${tr ? bandeira() : ""}${cena(x, null, chefe)}${dicaLuta}<div class="opcoes ${e.time.length === 4 ? "quatro" : ""}">${opcoes}</div>
      ${chefe || tr ? "" : `<div class="linha-btn"><button class="btn" data-acao="fugir" ${e.energia < 3 ? "disabled" : ""}>Fugir (gasta 3 de energia)</button></div>`}`
    );
  }
  function lutar(i: number) {
    const e = E(), m = e.time[i], lt = L(), { x, chefe, tr } = lt;
    if (!m || m.vida <= 0) return;
    const rodadas = simularLuta(e, m, x, chefe, !!tr);
    const fimMeu = rodadas.length ? rodadas[rodadas.length - 1][0] : m.vida;
    const fimDele = rodadas.length ? rodadas[rodadas.length - 1][1] : x.vida;
    const px = P(x.id), pm = P(m.id), mmax = vidaMax(m);
    modal(tr ? `${tipoDeTreinador(tr.tipo).nome}: ${px.nome}` : chefe ? `Chefe do andar ${e.andar}!` : x.brilhante ? `${px.nome} brilhante` : `${px.nome} selvagem`, `${tr ? bandeira() : ""}${cena(x, m, chefe)}<p class="narra" id="mm-resultado">Vai, ${esc(pm.nome)}!</p><div class="linha-btn" id="mm-depois"></div>`);
    lt.rapido = false;
    $("cena").addEventListener("click", () => {
      lt.rapido = true;
      talvez("pular")?.remove();
    });
    const multEu = melhorEfeito(m.id, x.id), multEle = melhorEfeito(x.id, m.id);
    let antesMeu = m.vida, antesDele = x.vida;
    const reinicia = (el: Element | undefined, cls: string) => {
      if (!el) return;
      el.classList.remove(cls);
      void (el as HTMLElement).offsetWidth;
      el.classList.add(cls);
    };
    const passo = (k: number) => {
      if (k >= rodadas.length) return terminarLuta(i, fimMeu, fimDele);
      const [a, b, quem] = rodadas[k], eu = quem === "eu";
      const dano = eu ? antesDele - b : antesMeu - a, mult = eu ? multEu : multEle;
      antesMeu = a;
      antesDele = b;
      $("vMeu").style.width = `${(100 * a) / mmax}%`;
      $("vDele").style.width = `${(100 * b) / x.vidaMax}%`;
      $("bMeu").classList.toggle("baixa", a / mmax < 0.3);
      $("bDele").classList.toggle("baixa", b / x.vidaMax < 0.3);
      $("nMeu").textContent = `${a}/${mmax}`;
      $("nDele").textContent = `${b}/${x.vidaMax}`;
      const [sDele, sMeu] = Array.from(raiz.querySelectorAll("#mm-cena .poke .sprite"));
      reinicia(eu ? sMeu : sDele, "investe");
      reinicia(eu ? sDele : sMeu, "atingido");
      const f = $(eu ? "dDele" : "dMeu");
      f.textContent = `-${dano}`;
      f.className = "dano " + (mult >= 2 ? "forte" : mult < 1 ? "fraco" : "");
      void f.offsetWidth;
      f.classList.add("mostra");
      if (mult >= 2) reinicia($("cena"), "treme");
      if (!lt.rapido || k % 3 === 0) tocar(mult >= 2 ? "forte" : "golpe");
      const nome = eu ? pm.nome : px.nome;
      $("resultado").textContent =
        mult >= 2 ? `${nome} acertou em cheio: super efetivo!` : mult < 1 ? `${nome} atacou, mas não foi muito efetivo.` : `${nome} atacou.`;
      depois(() => passo(k + 1), !movimento || lt.rapido ? 0 : 560);
    };
    depois(() => passo(0), movimento ? 450 : 0);
  }
  function terminarLuta(i: number, meu: number, dele: number) {
    const e = E(), m = e.time[i], lt = L(), { x, chefe, tr } = lt, c = e.mapa[e.pos];
    m.vida = meu;
    x.vida = dele;
    const [sDele, sMeu] = Array.from(raiz.querySelectorAll("#mm-cena .poke .sprite"));
    talvez("pular")?.remove();
    const resultado = $("resultado"), botoes = $("depois");
    if (tr) raiz.querySelector(".bandeira")?.replaceWith(Object.assign(document.createElement("div"), { innerHTML: bandeira() }).firstElementChild!);
    if (dele <= 0 && tr) {
      sDele?.classList.add("caiu");
      e.derrotados++;
      lt.xp = (lt.xp ?? 0) + ganharXp(e, m, x, false);
      const prox = tr.time.find((r) => r.vida > 0);
      if (!prox) {
        desenhar();
        salvar();
        return depois(vitoriaTreinador, movimento ? 700 : 0);
      }
      tocar("golpe");
      lt.x = prox;
      resultado.textContent = `${P(x.id).nome} caiu! ${tipoDeTreinador(tr.tipo).nome} manda ${P(prox.id).nome}.`;
      botoes.innerHTML = `<button class="btn forte" data-acao="trocar">Continuar</button>`;
    } else if (dele <= 0) {
      sDele?.classList.add("caiu");
      tocar("vitoria");
      e.derrotados++;
      const ganho = ganharXp(e, m, x, chefe);
      if (chefe) {
        delete c.chefe;
        e.chefes++;
        e.time.forEach((t) => {
          t.nivel++;
          t.vida = Math.max(t.vida, Math.ceil(vidaMax(t) * 0.5));
        });
        e.itens.reviver++;
        evoluir(e);
        log("Chefe derrotado! O time subiu um nível, se recuperou e ganhou um cristal de reviver.");
        resultado.textContent = "Você venceu o chefe! O time subiu um nível e ganhou um cristal de reviver.";
        botoes.innerHTML = `<button class="btn forte" data-acao="aposchefe">Continuar</button>`;
      } else {
        c.t = "vazio";
        delete c.selvagem;
        const quer = sorte(e) < 0.45;
        resultado.textContent = quer ? `Você venceu! ${nomeDoSelvagem(x)} quer entrar no seu time.` : `Você venceu! +${ganho} de XP.`;
        botoes.innerHTML = quer
          ? `<button class="btn" data-acao="seguir">Deixar ir</button><button class="btn forte" data-acao="recrutar">Recrutar</button>`
          : `<button class="btn forte" data-acao="seguir">Seguir</button>`;
        log(`Venceu ${P(x.id).nome} (Nv ${x.nivel}).`);
      }
    } else {
      sMeu?.classList.add("caiu");
      tocar("cai");
      log(`${P(m.id).nome} caiu.`);
      if (!vivos(e).length && e.itens.reviver) {
        resultado.textContent = "Seu time todo caiu… mas você tem um cristal de reviver.";
        botoes.innerHTML = `<button class="btn" data-acao="fim">Desistir</button><button class="btn forte" data-acao="reviverAgora">Usar o cristal</button>`;
      } else if (!vivos(e).length) {
        resultado.textContent = "Seu time todo caiu…";
        botoes.innerHTML = `<button class="btn forte" data-acao="fim">Ver resultado</button>`;
      } else {
        resultado.textContent = `${P(m.id).nome} caiu. ${P(x.id).nome} ainda tem ${dele} de vida.`;
        botoes.innerHTML = `<button class="btn forte" data-acao="trocar">Mandar outro</button>`;
      }
    }
    desenhar();
    salvar();
    depois(() => botoes.querySelector("button")?.focus(), 30);
  }
  // ---------- Treinadores ----------
  function bandeira() {
    const { tr, campo, x } = L(), tipo = tipoDeTreinador(tr!.tipo);
    const emCampo = campo ? campo.dele : [tr!.time.indexOf(x)];
    return `<div class="bandeira">${boneco(tr!.tipo, 1, true)}<div><b>${esc(tipo.nome)}</b><small>${tipo.dupla ? "Batalha em dupla" : `${tr!.time.length} Pokémon, um por um`}</small></div>
      <span class="restam" aria-label="Pokémon do treinador: ${tr!.time.filter((r) => r.vida > 0).length} de ${tr!.time.length}">${tr!.time
        .map((r, k) => `<i class="${r.vida <= 0 ? "fora" : emCampo.includes(k) ? "luta" : ""}"></i>`)
        .join("")}</span></div>`;
  }
  const artigoENome = (t: Treinador) => {
    const tipo = tipoDeTreinador(t.tipo);
    return `${tipo.artigo} ${tipo.nome}`;
  };
  function comecarTreinador(t: Treinador) {
    const tipo = tipoDeTreinador(t.tipo);
    alerta = null;
    ocupado = false;
    sujo = true;
    const x = t.time.find((r) => r.vida > 0) ?? t.time[0];
    luta = { x, chefe: false, rapido: false, tr: t, xp: 0, campo: null };
    tocar("treinador");
    modal(
      `${tipo.nome} quer batalhar!`,
      `<div class="intro-treinador">${boneco(t.tipo, 2)}<span class="chips">${tipo.tipos ? tipo.tipos.map((k) => `<span class="tipo" style="background:${corDoTipo(k)};color:${corDoTextoSobreTipo(k)}">${nomeDoTipo(k)}</span>`).join(" ") : '<span class="mult">tipos variados</span>'}</span></div>
      <p>${tipo.dupla ? `Batalha em dupla: ${t.time.length} Pokémon, dois de cada vez. Você escolhe dois do seu time.` : `${t.time.length} Pokémon, um por um.`} De treinador não se foge. Vencendo, você ganha ${tipo.forte ? "um cristal de reviver" : "uma poção"}.</p>
      <div class="linha-btn"><button class="btn forte" data-acao="batalharTreinador">Batalhar</button></div>`
    );
  }
  function vitoriaTreinador() {
    const e = E(), lt = L(), t = lt.tr!, tipo = tipoDeTreinador(t.tipo);
    const item = vencerTreinador(e, t);
    tocar("vitoria");
    log(`Você venceu ${artigoENome(t)}! Prêmio: ${item === "reviver" ? "um cristal de reviver" : "uma poção"}.`);
    desenhar();
    salvar();
    modal(
      `Você venceu ${artigoENome(t)}!`,
      `<div class="intro-treinador">${boneco(t.tipo, 2)}</div>
      <p>${tipo.dupla ? "Boa dupla!" : `Os ${t.time.length} Pokémon caíram.`} Seu time segue com a vida que sobrou.</p>
      <div class="premio"><span><img class="pix" src="${icone(item)}" alt="">${item === "reviver" ? "+1 cristal de reviver" : "+1 poção"}</span><span>+${lt.xp ?? 0} de XP</span><span>+${t.time.length} Pokémon vencidos</span></div>
      <div class="linha-btn"><button class="btn forte" data-acao="seguir">Seguir</button></div>`
    );
  }
  // ---- Em dupla ----
  function cartaoDoTime(m: Mon, extra: string, attrs: string) {
    const max = vidaMax(m), v = m.vida / max;
    return `<button class="opcao" ${attrs} ${m.vida <= 0 ? "disabled" : ""} style="--cor:${corDoTipo(P(m.id).tipos[0])}"><span class="o-foto">${sprite(m.id, m.brilhante)}</span><b>${esc(P(m.id).nome)}</b><small>Nv ${m.nivel} · ${m.vida}/${max}</small><span class="barra-v mini ${v < 0.3 ? "baixa" : ""}"><i style="width:${100 * v}%"></i></span><span class="chips">${m.vida <= 0 ? '<span class="mult">caído</span>' : extra}</span></button>`;
  }
  function chips(m: Mon, x: Inimigo) {
    const mult = melhorEfeito(m.id, x.id), contra = melhorEfeito(x.id, m.id), nome = esc(P(x.id).nome.split(" ")[0]);
    const a = mult >= 2 ? `<span class="mult bom">${nome}: ${mult}×</span>` : mult < 1 ? `<span class="mult ruim">${nome}: ${mult === 0 ? "0" : mult === 0.25 ? "¼" : "½"}×</span>` : `<span class="mult">${nome}: 1×</span>`;
    return a + (contra >= 2 ? `<span class="mult ruim">sofre ${contra}×</span>` : "");
  }
  /** Vida mostrada na tela durante a rodada (o estado já foi resolvido, a animação vai atrás) */
  let mostra: { meu: Map<number, number>; dele: Map<number, number>; campo: Campo } | null = null;
  function cenaDupla() {
    const e = E(), { tr, campo } = L(), t = tema(e.andar), c = mostra?.campo ?? campo ?? { meu: [], dele: [0, 1] };
    const vida = (lado: "meu" | "dele", k: number) => (mostra?.[lado].get(k) ?? (lado === "meu" ? e.time[k].vida : tr!.time[k].vida));
    const caixa = (lado: "meu" | "dele", slot: number) => {
      const k = c[lado][slot];
      if (k === null || k === undefined) return `<div class="hp caiu-hp"><div class="hp-top"><b>—</b></div></div>`;
      const mon = lado === "meu" ? e.time[k] : tr!.time[k], max = lado === "meu" ? vidaMax(mon) : (mon as Rival).vidaMax, v = vida(lado, k);
      return `<div class="hp ${v <= 0 ? "caiu-hp" : ""}" id="mm-hp-${lado}${slot}"><div class="hp-top"><b>${esc(P(mon.id).nome)}</b><span>Nv ${mon.nivel}</span></div><span class="barra-v ${v / max < 0.3 ? "baixa" : ""}"><i style="width:${(100 * v) / max}%"></i></span><small>${v}/${max}</small></div>`;
    };
    const poke = (lado: "meu" | "dele", slot: number) => {
      const k = c[lado][slot], mon = k === null || k === undefined ? null : lado === "meu" ? e.time[k] : tr!.time[k];
      const caido = mon && vida(lado, k!) <= 0;
      return `<div class="poke ${lado} ${mon ? "" : "vazio"}" id="mm-pk-${lado}${slot}"><span class="plat"></span>${mon ? sprite(mon.id, mon.brilhante).replace('class="sprite', `class="sprite${caido ? " caiu" : ""}`) : '<span class="vazio-poke">?</span>'}<span class="dano" id="mm-dn-${lado}${slot}"></span></div>`;
    };
    return `<div class="cena dupla" id="mm-cena" style="--ceu1:${t.ceu[0]};--ceu2:${t.ceu[1]};--plat:${t.plat}">
      ${caixa("dele", 0)}${caixa("dele", 1)}
      <div class="lado-dele">${poke("dele", 0)}${poke("dele", 1)}</div>
      <div class="lado-meu">${poke("meu", 0)}${poke("meu", 1)}</div>
      ${caixa("meu", 0)}${caixa("meu", 1)}
    </div>`;
  }
  function escolherDupla(aviso = "") {
    const e = E(), lt = L(), tr = lt.tr!;
    if (!lt.campo) lt.campo = { meu: [], dele: [0, 1].filter((k) => k < tr.time.length) };
    const campo = lt.campo;
    const emCampo = campo.meu.filter((k): k is number => k !== null && e.time[k].vida > 0);
    const livres = e.time.map((m, k) => k).filter((k) => e.time[k].vida > 0 && !emCampo.includes(k));
    lt.precisa = Math.min(2 - emCampo.length, livres.length);
    lt.marcados = [];
    mostra = null;
    const rivais = campo.dele.filter((k): k is number => k !== null).map((k) => tr.time[k]).filter((r) => r.vida > 0);
    modal(
      emCampo.length ? "Quem entra no lugar?" : `${tipoDeTreinador(tr.tipo).nome}: batalha em dupla`,
      `${bandeira()}${cenaDupla()}${aviso ? `<p class="narra">${esc(aviso)}</p>` : ""}
      <p class="contador" id="mm-contador">${lt.precisa === 1 ? "Escolha 1 Pokémon" : "Escolha 2 Pokémon"}</p>
      <div class="opcoes escolha-dupla ${e.time.length === 4 ? "quatro" : ""}">${e.time
        .map((m, k) => cartaoDoTime(m, rivais.map((r) => chips(m, r)).join(""), `data-marcar="${k}" ${emCampo.includes(k) ? "disabled" : ""}`))
        .join("")}</div>
      <div class="linha-btn"><button class="btn forte" data-acao="confirmarDupla" id="mm-confirmar" disabled>${emCampo.length ? "Entrar" : "Lutar"}</button></div>`
    );
  }
  function marcarNaDupla(k: number) {
    const lt = L(), l = lt.marcados!, j = l.indexOf(k);
    if (j >= 0) l.splice(j, 1);
    else {
      if (l.length >= lt.precisa!) l.shift();
      l.push(k);
    }
    raiz.querySelectorAll<HTMLElement>("[data-marcar]").forEach((b) => b.classList.toggle("marcada", l.includes(Number(b.dataset.marcar))));
    ($("confirmar") as HTMLButtonElement).disabled = l.length !== lt.precisa;
    const falta = lt.precisa! - l.length;
    $("contador").textContent = falta ? `Escolha ${falta} Pokémon` : "Pronto!";
  }
  function confirmarDupla() {
    const e = E(), lt = L(), campo = lt.campo!, fila = [...lt.marcados!];
    const ficam = campo.meu.filter((k): k is number => k !== null && e.time[k].vida > 0);
    campo.meu = [0, 1].map((s) => {
      const k = campo.meu[s];
      return k !== null && k !== undefined && ficam.includes(k) ? k : (fila.shift() ?? null);
    });
    rodadaAnimada();
  }
  function rodadaAnimada() {
    const e = E(), lt = L(), tr = lt.tr!, campo = lt.campo!;
    // Guarda o que aparece na tela antes de resolver a rodada
    mostra = {
      meu: new Map(e.time.map((m, k) => [k, m.vida])),
      dele: new Map(tr.time.map((r, k) => [k, r.vida])),
      campo: { meu: [...campo.meu], dele: [...campo.dele] },
    };
    const vistos = mostra;
    modal(`${tipoDeTreinador(tr.tipo).nome}: batalha em dupla`, `${bandeira()}${cenaDupla()}<p class="narra" id="mm-resultado">Vai, dupla!</p>${movimento ? '<p class="dica-pular">Toque na cena para acelerar</p>' : ""}<div class="linha-btn" id="mm-depois"></div>`);
    lt.rapido = false;
    const ouvir = () => talvez("cena")?.addEventListener("click", () => (lt.rapido = true));
    ouvir();
    // Nomes de antes da rodada (se alguém evoluir no meio, o nome novo aparece depois)
    const nomesMeus = e.time.map((m) => P(m.id).nome);
    const acoes: Acao[] = rodadaDupla(e, tr, campo);
    lt.xp = (lt.xp ?? 0) + acoes.reduce((soma, a) => soma + (a.xp ?? 0), 0);
    const espera = () => (!movimento || lt.rapido ? 0 : 560);
    const monDe = (lado: "meu" | "dele", slot: number) => {
      const k = vistos.campo[lado][slot];
      return k === null || k === undefined ? null : { k, mon: lado === "meu" ? e.time[k] : tr.time[k] };
    };
    const reinicia = (el: Element | null | undefined, cls: string) => {
      if (!el) return;
      el.classList.remove(cls);
      void (el as HTMLElement).offsetWidth;
      el.classList.add(cls);
    };
    const passo = (n: number) => {
      if (!vivo || !luta) return;
      if (n >= acoes.length) return depois(fimDaRodada, espera() + 200);
      const a = acoes[n], outro = a.lado === "meu" ? "dele" : "meu";
      const atk = monDe(a.lado, a.slot), alvo = monDe(outro, a.alvoSlot);
      if (!atk || !alvo) return passo(n + 1);
      const antes = vistos[outro].get(alvo.k) ?? 0, depoisDoGolpe = Math.max(0, antes - a.dano);
      vistos[outro].set(alvo.k, depoisDoGolpe);
      reinicia(raiz.querySelector(`#mm-pk-${a.lado}${a.slot} .sprite`), "investe");
      const sAlvo = raiz.querySelector(`#mm-pk-${outro}${a.alvoSlot} .sprite`);
      reinicia(sAlvo, "atingido");
      const f = talvez(`dn-${outro}${a.alvoSlot}`);
      if (f) {
        f.textContent = `-${a.dano}`;
        f.className = "dano " + (a.mult >= 2 ? "forte" : a.mult < 1 ? "fraco" : "");
        void f.offsetWidth;
        f.classList.add("mostra");
      }
      if (a.mult >= 2) reinicia(talvez("cena"), "treme");
      if (!lt.rapido || n % 3 === 0) tocar(a.mult >= 2 ? "forte" : "golpe");
      const cx = talvez(`hp-${outro}${a.alvoSlot}`), max = outro === "meu" ? vidaMax(alvo.mon) : (alvo.mon as Rival).vidaMax;
      if (cx) {
        cx.querySelector("i")!.setAttribute("style", `width:${(100 * depoisDoGolpe) / max}%`);
        cx.querySelector(".barra-v")!.classList.toggle("baixa", depoisDoGolpe / max < 0.3);
        cx.querySelector("small")!.textContent = `${depoisDoGolpe}/${max}`;
      }
      const nome = (lado: "meu" | "dele", x: { k: number; mon: { id: number } }) => (lado === "meu" ? nomesMeus[x.k] : P(x.mon.id).nome);
      const nA = nome(a.lado, atk), nB = nome(outro, alvo);
      let texto = a.mult >= 2 ? `${nA} acertou ${nB} em cheio: super efetivo!` : a.mult < 1 ? `${nA} atacou ${nB}, mas não foi muito efetivo.` : `${nA} atacou ${nB}.`;
      if (a.caiu) {
        sAlvo?.classList.add("caiu");
        cx?.classList.add("caiu-hp");
        texto += ` ${nB} caiu!`;
        if (outro === "dele" && a.entra !== undefined) {
          texto += ` ${tipoDeTreinador(tr.tipo).nome} manda ${P(tr.time[a.entra].id).nome}.`;
          const entra = a.entra;
          depois(() => {
            vistos.campo.dele[a.alvoSlot] = entra;
            const c = talvez("cena");
            if (c) {
              c.outerHTML = cenaDupla();
              ouvir();
            }
          }, espera() + 100);
        }
        if (outro === "dele") raiz.querySelector(".bandeira")?.replaceWith(Object.assign(document.createElement("div"), { innerHTML: bandeira() }).firstElementChild!);
      }
      $("resultado").textContent = texto;
      depois(() => passo(n + 1), espera() + (a.caiu && movimento && !lt.rapido ? 350 : 0));
    };
    depois(() => passo(0), movimento ? 450 : 0);
  }
  function fimDaRodada() {
    const e = E(), lt = L(), tr = lt.tr!, campo = lt.campo!;
    mostra = null;
    desenhar();
    salvar();
    if (!tr.time.some((r) => r.vida > 0)) return vitoriaTreinador();
    if (!vivos(e).length) {
      const botoes = $("depois");
      tocar("cai");
      if (e.itens.reviver) {
        $("resultado").textContent = "Sua dupla não aguentou… mas você tem um cristal de reviver.";
        botoes.innerHTML = `<button class="btn" data-acao="fim">Desistir</button><button class="btn forte" data-acao="reviverAgora">Usar o cristal</button>`;
      } else {
        $("resultado").textContent = "Sua dupla não aguentou…";
        botoes.innerHTML = `<button class="btn forte" data-acao="fim">Ver resultado</button>`;
      }
      return depois(() => botoes.querySelector("button")?.focus(), 30);
    }
    const caidos = campo.meu.filter((k) => k !== null && e.time[k].vida <= 0).length;
    const reservas = e.time.filter((m, k) => m.vida > 0 && !campo.meu.includes(k)).length;
    campo.meu = campo.meu.map((k) => (k !== null && e.time[k].vida <= 0 ? null : k));
    if (caidos && reservas) return escolherDupla("Um da sua dupla caiu. Quem entra?");
    rodadaAnimada();
  }

  function recrutar() {
    const e = E(), lt = L(), x = lt.x;
    const novo: Mon = { id: x.id, nivel: x.nivel, xp: 0, meu: true, vida: 0, ...(x.brilhante ? { brilhante: true } : {}) };
    novo.vida = Math.ceil(vidaMax(novo) * 0.6);
    if (e.time.length < maxTime(e)) {
      tocar("recrutar");
      e.time.push(novo);
      e.recrutados++;
      if (novo.brilhante) e.brilhantes = (e.brilhantes ?? 0) + 1;
      log(`${nomeDoSelvagem(x)} entrou no time!`);
      fechar();
      salvar();
      return;
    }
    lt.novo = novo;
    modal(
      "Seu time está cheio",
      `<p>Quem sai para ${esc(P(x.id).nome)} entrar?</p><div class="opcoes">${e.time
        .map(
          (m, i) =>
            `<button class="opcao" data-sai="${i}" style="--cor:${corDoTipo(P(m.id).tipos[0])}"><span class="o-foto">${sprite(m.id)}</span><b>${esc(P(m.id).nome)}</b><small>Nv ${m.nivel}${m.vida <= 0 ? " · caído" : ""}</small></button>`
        )
        .join("")}</div><div class="linha-btn"><button class="btn" data-acao="seguir">Desistir</button></div>`
    );
  }
  function trocarNoTime(i: number) {
    const e = E(), novo = L().novo;
    if (!novo || !e.time[i]) return;
    log(`${P(e.time[i].id).nome} saiu e ${P(novo.id).nome}${novo.brilhante ? " brilhante" : ""} entrou.`);
    e.time[i] = novo;
    e.recrutados++;
    if (novo.brilhante) e.brilhantes = (e.brilhantes ?? 0) + 1;
    tocar("recrutar");
    fechar();
    salvar();
  }
  const reviverTodos = () => E().time.forEach((m) => m.vida <= 0 && (m.vida = Math.ceil(vidaMax(m) * 0.5)));

  // ---------- Itens ----------
  function usar(item: Item) {
    const e = E();
    if (e.fim || aberto() || !e.itens[item]) return;
    if (item === "pocao") {
      if (!vivos(e).some((m) => m.vida < vidaMax(m))) {
        log("O time já está com a vida cheia.");
        return desenhar();
      }
      vivos(e).forEach((m) => (m.vida = Math.min(vidaMax(m), m.vida + Math.ceil(vidaMax(m) * 0.4))));
      log("Usou uma poção: +40% de vida no time.");
    }
    if (item === "fruta") {
      e.energia += 12;
      log("Comeu uma fruta: +12 de energia.");
    }
    if (item === "reviver") {
      if (!e.time.some((m) => m.vida <= 0)) {
        log("Ninguém caiu; guarde o cristal para depois.");
        return desenhar();
      }
      reviverTodos();
      log("Cristal de reviver: o time voltou com metade da vida.");
    }
    e.itens[item]--;
    tocar("item");
    desenhar();
    salvar();
  }

  // ---------- Fim ----------
  function fimDeJogo(venceu: boolean) {
    const e = E();
    if (e.fim) return;
    e.fim = true;
    e.venceu = venceu;
    const inf = e.modo === "infinito";
    if (venceu && !conquistou) {
      conquistou = true;
      gravar(CHAVE + ":conquistou", { sim: true });
    }
    const anterior = recordes[e.modo] ?? 0, novoRecorde = e.andar > anterior;
    if (novoRecorde) recordes = { ...recordes, [e.modo]: e.andar };
    gravar(CHAVE + ":recordes", recordes);
    if (e.modo === "dia") {
      doDia = { dia: e.dia, andar: e.andar, venceu };
      gravar(CHAVE + ":dia", doDia);
    }
    const ganhas = brasasDaPartida(e);
    if (!op.conta) {
      meta = { ...meta, brasas: meta.brasas + ganhas };
      gravar(CHAVE + ":meta", meta);
    }
    salvar();
    desenhar();
    tocar(venceu ? "vitoria" : "fim");
    fecharDica();
    const conta = op.conta
      ? `<div class="ganho" id="mm-ganho">Guardando na sua conta…</div>`
      : `<div class="ganho"><span class="brasas"><img class="pix" src="${icone("chama")}" alt="">+${ganhas}</span> brasas · você tem ${meta.brasas}</div>
        <p class="nota"><a href="${op.urlEntrar}">Entre com o Google</a> para ganhar XP, entrar no placar e guardar as brasas na conta.</p>`;
    modal(
      venceu ? "Masmorra conquistada!" : inf ? "Fim da descida" : "Fim da expedição",
      `<div class="placar-fim"><span class="pf-num">${e.andar}</span><span class="pf-de">${venceu ? "andares conquistados" : inf ? "andares no Abismo sem fundo" : `de ${ANDARES} andares`}</span>${novoRecorde ? '<span class="selo">Novo recorde!</span>' : ""}</div>
      ${pips(e.andar, "grandes", inf)}
      <p>${venceu ? "Você venceu os 10 andares e os dois chefes." + (conquistou ? " O Abismo sem fundo está liberado!" : "") : inf ? `Você desceu até o andar ${e.andar} e venceu ${e.chefes} ${e.chefes === 1 ? "chefe" : "chefes"}.` : `Você chegou no andar ${e.andar} de ${ANDARES}.`}${novoRecorde ? "" : ` Seu recorde: andar ${anterior}.`}</p>
      <div class="opcoes">${e.time
        .map((m) => `<div class="opcao" style="--cor:${corDoTipo(P(m.id).tipos[0])}"><span class="o-foto">${sprite(m.id, m.brilhante)}</span><b>${m.brilhante ? '<span class="estrela">✦</span> ' : ""}${esc(P(m.id).nome)}</b><small>Nv ${m.nivel}</small></div>`)
        .join("")}</div>
      <div class="numeros"><div><b>${e.derrotados}</b><small>Pokémon vencidos</small></div><div><b>${e.recrutados}</b><small>${e.recrutados === 1 ? "recrutado" : "recrutados"}</small></div><div><b>${e.evolucoes}</b><small>${e.evolucoes === 1 ? "evolução" : "evoluções"}</small></div><div><b>${e.passos}</b><small>passos</small></div></div>
      ${conta}
      <div class="linha-btn"><button class="btn" data-acao="compartilhar">Compartilhar</button><button class="btn forte" data-acao="menu">Jogar de novo</button></div>`
    );
    if (op.conta) {
      e.guardado = false;
      salvar();
      const fim = e;
      op.conta
        .registrar(e)
        .then((r) => {
          fim.guardado = true;
          if (e === fim) gravar(CHAVE, fim); // se já começou outra partida, não grava a velha por cima
          meta = r.progresso;
          const el = talvez("ganho");
          if (!el) return;
          el.innerHTML = r.registrado
            ? `<span class="brasas"><img class="pix" src="${icone("chama")}" alt="">+${r.brasas}</span> brasas · você tem ${meta.brasas}${r.xp ? ` · <b>+${r.xp} XP</b>` : ""}`
            : "Sua Masmorra do Dia de hoje já estava guardada na conta.";
        })
        .catch(() => {
          const el = talvez("ganho");
          if (el) el.textContent = "Não deu pra guardar na conta agora. O resultado ficou neste navegador e vai pra conta quando você abrir a Masmorra de novo.";
        });
    }
  }
  async function compartilhar(b: HTMLElement) {
    const e = E(), url = op.url(e), texto = textoDeCompartilhar(e);
    try {
      if (navigator.share) await navigator.share({ text: texto, url });
      else {
        await navigator.clipboard.writeText(`${texto}\n${url}`);
        b.textContent = "Copiado!";
      }
    } catch {
      // A pessoa fechou a janela de compartilhar
    }
  }

  // ---------- Eventos ----------
  $("legenda").innerHTML = (
    [
      ["grama", "Grama alta", "Pokémon selvagem"], ["bau", "Baú", "item surpresa"], ["pocao", "Poção", "cura o time"],
      ["fruta", "Fruta", "dá energia"], ["armadilha", "Armadilha", "machuca o time"], ["fonte", "Fonte", "cura tudo"],
      ["escada", "Escada", "desce um andar"], ["reviver", "Cristal", "revive quem caiu"],
      ["mercador", "Mercador", "uma troca de itens"], ["funda", "Passagem funda", "pula um andar"],
    ] as const
  )
    .map(([k, n, d]) => `<div class="li"><img class="pix" src="${icone(k)}" alt=""><div>${n}<small>${d}</small></div></div>`)
    .join("");
  botaoSom();

  const alvoBotao = (ev: Event, seletor: string) => (ev.target as Element | null)?.closest<HTMLElement>(seletor) ?? null;
  $("mapa").addEventListener("click", (ev) => {
    const b = alvoBotao(ev, "button[data-casa]");
    if (b && e) andar(Number(b.dataset.casa));
  });
  const marcar = (ev: Event) => {
    const b = alvoBotao(ev, "button.casa.alcance"), n = b ? Number(b.dataset.casa) : -1;
    if (n !== foco) {
      foco = n;
      sujo = true;
    }
  };
  const desmarcar = () => {
    foco = -1;
    sujo = true;
  };
  $("mapa").addEventListener("pointerover", marcar);
  $("mapa").addEventListener("focusin", marcar);
  $("mapa").addEventListener("pointerleave", desmarcar);
  $("mapa").addEventListener("focusout", desmarcar);
  $("dica").addEventListener("click", (ev) => {
    const b = alvoBotao(ev, "button[data-dica]");
    if (b) fecharDica(b.dataset.dica === "off");
  });
  $("som").addEventListener("click", () => {
    som.alternar();
    botaoSom();
    tocar("item");
  });
  $("hud").addEventListener("click", (ev) => {
    const b = alvoBotao(ev, "button[data-item]");
    if (b && e) usar(b.dataset.item as Item);
  });
  $("pausa").addEventListener("click", () => {
    if (!e || e.fim || aberto()) return;
    modal(
      "Partida pausada",
      `<p>Seu progresso fica salvo neste navegador. Dá pra fechar e voltar depois.</p><div class="linha-btn"><button class="btn" data-acao="encerrar">Encerrar partida</button><button class="btn forte" data-acao="ficar">Continuar</button></div>`
    );
  });
  $("corpo").addEventListener("click", (ev) => {
    const b = alvoBotao(ev, "button");
    if (!b || b.hasAttribute("disabled")) return;
    const d = b.dataset;
    if (d.inicial) return escolherInicial(Number(d.inicial));
    if (d.lutador) return lutar(Number(d.lutador));
    if (d.troca) return trocar(d.troca);
    if (d.melhoria) return void comprar(d.melhoria);
    if (d.sai) return trocarNoTime(Number(d.sai));
    if (d.marcar) return marcarNaDupla(Number(d.marcar));
    const a = d.acao;
    if (a === "dia" || a === "livre" || a === "infinito") iniciarPartida(a);
    else if (a === "menu") menu();
    else if (a === "acampamento") acampamento();
    else if (a === "compartilhar") void compartilhar(b);
    else if (!e) return;
    else if (a === "fugir") {
      e.energia -= 3;
      log("Você fugiu da batalha.");
      fechar();
      salvar();
    } else if (a === "seguir") seguirCom(fechar);
    else if (a === "recrutar") seguirCom(recrutar);
    else if (a === "evoOk") (depoisEvo ?? fechar)();
    else if (a === "trocar") escolherLutador();
    else if (a === "batalharTreinador") {
      if (tipoDeTreinador(L().tr!.tipo).dupla) escolherDupla();
      else escolherLutador();
    }
    else if (a === "confirmarDupla") confirmarDupla();
    else if (a === "reviverCansaco") {
      e.itens.reviver--;
      reviverTodos();
      log("Cristal de reviver: o time levantou, mas continua sem energia.");
      tocar("recrutar");
      fechar();
      salvar();
    } else if (a === "reviverAgora") {
      e.itens.reviver--;
      reviverTodos();
      log("Cristal de reviver: o time voltou com metade da vida.");
      desenhar();
      salvar();
      if (luta?.campo) {
        luta.campo.meu = [];
        escolherDupla();
      } else escolherLutador();
    } else if (a === "fim" || a === "encerrar") fimDeJogo(false);
    else if (a === "aposchefe") seguirCom(() => (E().andar >= ultimoAndar(E()) ? fimDeJogo(true) : perguntarDescer()));
    else if (a === "descer") descer();
    else if (a === "pular") {
      log("Você desceu pela passagem funda.");
      e.andar++;
      descer();
    } else if (a === "ficar") fechar();
  });
  const teclas: Record<string, number> = { ArrowUp: -N, ArrowDown: N, ArrowLeft: -1, ArrowRight: 1, w: -N, s: N, a: -1, d: 1 };
  function aoTeclar(ev: KeyboardEvent) {
    if (!e || aberto() || e.fim || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const alvo = ev.target as HTMLElement | null;
    if (alvo && (alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName))) return;
    const passo = teclas[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key];
    if (passo === undefined) return;
    const destino = e.pos + passo;
    if (vizinhos(e.pos).includes(destino)) {
      ev.preventDefault();
      andar(destino);
    }
  }
  window.addEventListener("keydown", aoTeclar);

  // ---------- Início ----------
  const salvo = ler<Partial<Estado>>(CHAVE, {});
  if (salvo.time?.length && !salvo.fim && salvo.mapa?.length) {
    e = salvo as Estado;
    e.filaEvo = [];
    e.time.forEach((m) => (m.meu = true));
    log("Continuando de onde você parou.");
    desenhar();
  } else menu();
  medir();
  quadroPedido = requestAnimationFrame(loop);

  return () => {
    vivo = false;
    cancelAnimationFrame(quadroPedido);
    timers.forEach(clearTimeout);
    observador.disconnect();
    window.removeEventListener("keydown", aoTeclar);
    som.fechar();
    raiz.innerHTML = "";
  };
}
