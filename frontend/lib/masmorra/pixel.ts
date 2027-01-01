/**
 * A pixel art da Masmorra: cada casa é desenhada em 16×16 pixels e depois
 * ampliada sem suavizar, pro visual de jogo antigo. Tudo é desenhado no código
 * (sem imagens), então os objetos, o chão de cada andar e os ícones ficam leves.
 */

import { hash, N, rngDe, tema, type Estado, type Tema } from "./regras";

type Ctx = CanvasRenderingContext2D;
/** (contexto, x, y, tempo em segundos, semente, se anima) */
export type Desenho = (c: Ctx, x: number, y: number, t: number, s: number, mov: boolean) => void;

export const T = 16, LW = N * T;
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function px(c: Ctx, x: number, y: number, w: number, h: number, cor: string) { c.fillStyle = cor; c.fillRect(x, y, w, h); }
function disco(c: Ctx, cx: number, cy: number, r: number, cor: string) { c.fillStyle = cor; for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= r * r) c.fillRect(x, y, 1, 1); }
const SOMBRA = "rgba(0,0,0,.4)";
export const OBJ: Record<string, Desenho> = {
  grama(c, x, y, t, s, mov) {
    const r = rngDe(s);
    px(c, x + 2, y + 13, 12, 2, "#1d3f22");
    for (let i = 0; i < 7; i++) {
      const bx = x + 2 + Math.round(i * 11 / 6), h = 6 + Math.floor(r() * 6);
      const ginga = mov ? Math.round(Math.sin(t * 2.4 + i * .9 + s) * .9) : 0;
      for (let k = 0; k < h; k++) {
        const cor = k < h * .4 ? "#2e6b34" : k < h - 2 ? "#46a04c" : "#8fe07f";
        px(c, bx + (k >= h - 3 ? ginga : 0), y + 13 - k, 1, 1, cor);
      }
      px(c, bx + 1, y + 12, 1, 2, "#2e6b34");
    }
  },
  bau(c, x, y) {
    px(c, x + 3, y + 14, 10, 1, SOMBRA);
    px(c, x + 3, y + 8, 10, 6, "#9a5a24"); px(c, x + 3, y + 13, 10, 1, "#6e3d15");
    px(c, x + 4, y + 4, 8, 1, "#e19a52"); px(c, x + 3, y + 5, 10, 3, "#c27a35"); px(c, x + 4, y + 5, 8, 1, "#e19a52");
    px(c, x + 3, y + 8, 10, 1, "#5a3313");
    px(c, x + 3, y + 5, 1, 9, "#ffd34d"); px(c, x + 12, y + 5, 1, 9, "#e0b030");
    px(c, x + 7, y + 7, 2, 3, "#ffd34d"); px(c, x + 7, y + 9, 2, 1, "#8a6a10");
  },
  pocao(c, x, y) {
    px(c, x + 4, y + 14, 8, 1, SOMBRA);
    px(c, x + 6, y + 2, 4, 2, "#cfd6de"); px(c, x + 7, y + 4, 2, 2, "#e6eef5");
    px(c, x + 5, y + 6, 6, 1, "#e0588a"); px(c, x + 4, y + 7, 8, 7, "#e0588a");
    px(c, x + 10, y + 8, 2, 6, "#a8335f"); px(c, x + 4, y + 13, 8, 1, "#a8335f");
    px(c, x + 5, y + 8, 1, 3, "#ffb3cf");
  },
  fruta(c, x, y) {
    px(c, x + 3, y + 14, 10, 1, SOMBRA);
    disco(c, x + 6, y + 10.5, 3.6, "#4f86e0"); disco(c, x + 10, y + 10.5, 3.6, "#3a6fc9");
    px(c, x + 4, y + 9, 1, 1, "#bcd6ff"); px(c, x + 9, y + 9, 1, 1, "#9cc0ff");
    px(c, x + 8, y + 5, 1, 2, "#4c9a2e"); px(c, x + 9, y + 4, 1, 1, "#4c9a2e"); px(c, x + 10, y + 3, 2, 1, "#5fae3a"); px(c, x + 9, y + 5, 2, 1, "#8fd36a");
  },
  reviver(c, x, y) {
    px(c, x + 4, y + 15, 8, 1, SOMBRA);
    for (let k = 0; k < 12; k++) {
      const hw = k < 6 ? k + 1 : 11 - k + 1;
      px(c, x + 8 - hw, y + 3 + k, hw * 2, 1, "#ffd84a");
      px(c, x + 8 + hw - 1, y + 3 + k, 1, 1, "#d4a514");
      if (hw > 2) px(c, x + 8 - hw + 1, y + 3 + k, Math.max(1, hw - 2), 1, "#fff3b0");
    }
  },
  armadilha(c, x, y) {
    px(c, x + 2, y + 13, 12, 2, "#4a4f57"); px(c, x + 2, y + 13, 12, 1, "#666c75");
    for (const b of [4, 8, 12]) for (let k = 0; k < 7; k++) {
      const yy = y + 12 - k;
      if (k < 3) { px(c, x + b - 1, yy, 1, 1, "#e6ebf0"); px(c, x + b, yy, 1, 1, "#b9c0c9"); px(c, x + b + 1, yy, 1, 1, "#7c838d"); }
      else px(c, x + b, yy, 1, 1, k === 6 ? "#ffffff" : "#c9d0d8");
    }
  },
  fonte(c, x, y, t, s, mov) {
    const f = mov ? Math.floor(t * 5) % 2 : 0;
    px(c, x + 3, y + 14, 10, 1, SOMBRA);
    px(c, x + 2, y + 11, 12, 3, "#8d96a3"); px(c, x + 2, y + 11, 12, 1, "#b9c2cc"); px(c, x + 3, y + 12, 10, 1, "#5ec8ff");
    px(c, x + 7, y + 4, 2, 7, "#9fe3ff"); px(c, x + 7, y + 4, 1, 7, "#d9f6ff");
    px(c, x + 6, y + 2, 4, 1, "#d9f6ff");
    px(c, x + 5 - f, y + 3 + f, 1, 1, "#9fe3ff"); px(c, x + 10 + f, y + 3 + f, 1, 1, "#9fe3ff");
    px(c, x + 4 - f, y + 6 + f, 1, 1, "#7fd0ff"); px(c, x + 11 + f, y + 6 + f, 1, 1, "#7fd0ff");
  },
  escada(c, x, y, t, s, mov) {
    const g = mov ? .5 + .5 * Math.sin(t * 3) : .7;
    px(c, x + 1, y + 2, 14, 13, "#1d1922");
    px(c, x + 2, y + 3, 12, 11, "#050407");
    px(c, x + 2, y + 3, 12, 2, "#9a91a6"); px(c, x + 2, y + 5, 12, 1, "#4a4352");
    px(c, x + 3, y + 6, 10, 2, "#6f6779"); px(c, x + 3, y + 8, 10, 1, "#332d3a");
    px(c, x + 4, y + 9, 8, 2, "#463f50"); px(c, x + 4, y + 11, 8, 1, "#1e1a24");
    px(c, x + 5, y + 12, 6, 1, "#2a2530");
    px(c, x + 1, y + 2, 14, 1, `rgba(255,196,100,${.35 + .45 * g})`);
    px(c, x + 1, y + 2, 1, 13, `rgba(255,196,100,${.15 + .3 * g})`); px(c, x + 14, y + 2, 1, 13, `rgba(255,196,100,${.15 + .3 * g})`);
  },
  mercador(c, x, y) {
    px(c, x + 2, y + 14, 12, 1, SOMBRA);
    px(c, x + 3, y + 6, 1, 8, "#7a4d1c"); px(c, x + 12, y + 6, 1, 8, "#5a3313");
    for (let k = 0; k < 6; k++) px(c, x + 2 + k * 2, y + 3, 2, 3, k % 2 ? "#f3e9dc" : "#e0475a");
    for (let k = 0; k < 6; k++) px(c, x + 2 + k * 2, y + 6, 1, 1, k % 2 ? "#f3e9dc" : "#e0475a");
    px(c, x + 2, y + 2, 12, 1, "#a8303f");
    px(c, x + 2, y + 10, 12, 3, "#9a5a24"); px(c, x + 2, y + 10, 12, 1, "#c27a35"); px(c, x + 2, y + 13, 12, 1, "#6e3d15");
    px(c, x + 4, y + 8, 2, 2, "#e0588a"); px(c, x + 4, y + 7, 2, 1, "#cfd6de");
    px(c, x + 7, y + 8, 2, 2, "#4f86e0");
    px(c, x + 10, y + 8, 2, 2, "#ffd84a"); px(c, x + 10, y + 8, 1, 1, "#fff3b0");
  },
  funda(c, x, y, t, s, mov) {
    const g = mov ? .5 + .5 * Math.sin(t * 2.2) : .7;
    disco(c, x + 8, y + 9, 6.2, "#2a1838");
    disco(c, x + 8, y + 9, 5, "#05030a");
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2 + (mov ? t * 1.5 : 0), r = 5.6;
      px(c, x + Math.round(8 + Math.cos(a) * r - .5), y + Math.round(9 + Math.sin(a) * r * .9 - .5), 1, 1, `rgba(179,107,255,${.35 + .5 * g})`);
    }
    px(c, x + 7, y + 8, 2, 2, `rgba(224,184,255,${.25 + .5 * g})`);
  },
  estrela(c, x, y) {
    const w = [1, 1, 3, 3, 13, 11, 9, 7, 9, 11, 5];
    w.forEach((l, k) => { const off = k >= 8 ? (k === 8 ? 0 : 0) : 0; px(c, x + 8 - Math.ceil(l / 2) + off, y + 2 + k, l, 1, "#ffb547"); if (l > 4 && k < 9) px(c, x + 8 - Math.ceil(l / 2) + 2, y + 2 + k, Math.max(1, l - 6), 1, "#fff1a8"); });
    px(c, x + 5, y + 12, 2, 1, "#ffb547"); px(c, x + 9, y + 12, 2, 1, "#ffb547");
  },
  lanterna(c, x, y) {
    px(c, x + 6, y + 1, 4, 1, "#8d96a3"); px(c, x + 5, y + 2, 1, 2, "#8d96a3"); px(c, x + 10, y + 2, 1, 2, "#8d96a3");
    px(c, x + 4, y + 4, 8, 2, "#5a3313");
    px(c, x + 4, y + 6, 8, 7, "#3b2a1a"); px(c, x + 5, y + 6, 6, 7, "#ffd34d"); px(c, x + 6, y + 7, 4, 5, "#fff1a8");
    px(c, x + 7, y + 9, 2, 2, "#ff9a3d");
    px(c, x + 4, y + 13, 8, 2, "#5a3313"); px(c, x + 4, y + 15, 8, 1, SOMBRA);
  },
  chama(c, x, y) {
    const w = [1, 2, 3, 3, 4, 5, 6, 7, 8, 8, 7, 5];
    w.forEach((l, k) => {
      px(c, x + 8 - Math.ceil(l / 2), y + 2 + k, l, 1, "#ff6a2a");
      if (k > 3) px(c, x + 8 - Math.ceil((l - 3) / 2), y + 2 + k, l - 3, 1, "#ffb547");
      if (k > 6) px(c, x + 8 - Math.ceil((l - 5) / 2), y + 2 + k, Math.max(1, l - 5), 1, "#fff1a8");
    });
    px(c, x + 4, y + 14, 8, 1, "#6b3a1c");
  },
};
function deco(c: Ctx, tipo: Tema["deco"], x: number, y: number, r: () => number) {
  const cx = x + (r() < .5 ? 2 + Math.floor(r() * 3) : 9 + Math.floor(r() * 3)), cy = y + (r() < .5 ? 6 : 13);
  if (tipo === "musgo") { for (let k = 0; k < 6; k++) px(c, cx + Math.floor(r() * 4), cy - Math.floor(r() * 3), 1, 1, r() < .5 ? "#5c8a4a" : "#7fae5e"); px(c, cx + 1, cy + 1, 2, 1, "#8a8294"); }
  if (tipo === "cristal") { px(c, cx, cy - 5, 2, 6, "#7fe3ff"); px(c, cx, cy - 5, 1, 6, "#d2f7ff"); px(c, cx + 2, cy - 3, 2, 4, "#3aa6d6"); px(c, cx + 2, cy - 3, 1, 1, "#9fe9ff"); px(c, cx - 1, cy - 1, 1, 2, "#3aa6d6"); }
  if (tipo === "ruina") { px(c, cx - 1, cy - 6, 5, 7, "#b39a78"); px(c, cx - 1, cy - 6, 5, 1, "#d6c19e"); px(c, cx + 3, cy - 6, 1, 7, "#6f5940"); px(c, cx + 1, cy - 4, 1, 2, "#6f5940"); px(c, cx - 1, cy + 1, 5, 1, SOMBRA); }
  if (tipo === "abismo") { let xx = cx, yy = cy - 4; for (let k = 0; k < 6; k++) { px(c, xx, yy, 1, 1, k % 2 ? "#b36bff" : "#e0b8ff"); xx += r() < .5 ? 1 : 0; yy += 1; } }
}
export function gerarTerreno(st: Pick<Estado, "andar" | "semente" | "mapa">): HTMLCanvasElement {
  const cv = document.createElement("canvas"); cv.width = cv.height = LW; const c = cv.getContext("2d")!;
  const t = tema(st.andar), [base, escuro, claro] = t.piso;
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) * T, y = Math.floor(i / N) * T, r = rngDe(hash(`${st.andar}:${i}:${st.semente || 0}`));
    if (t.deco === "ruina") {
      px(c, x, y, T, T, t.rejunte);
      for (let fila = 0; fila < 4; fila++) {
        const desl = fila % 2 ? 4 : 0;
        for (let bx = -desl; bx < T; bx += 8) {
          const x0 = Math.max(0, bx), x1 = Math.min(T, bx + 8) - 1;
          if (x1 <= x0) continue;
          const cor = r() < .3 ? claro : r() < .25 ? escuro : base;
          px(c, x + x0, y + fila * 4, x1 - x0, 3, cor); px(c, x + x0, y + fila * 4, x1 - x0, 1, claro);
        }
      }
    } else {
      px(c, x, y, T, T, escuro);
      for (const [qx, qy] of [[0, 0], [8, 0], [0, 8], [8, 8]]) {
        const sx = x + qx + Math.floor(r() * 2), sy = y + qy + Math.floor(r() * 2), w = 6 + Math.floor(r() * 2), h = 6 + Math.floor(r() * 2);
        px(c, sx, sy, w, h, r() < .3 ? claro : base); px(c, sx, sy, w, 1, claro); px(c, sx, sy + h - 1, w, 1, t.rejunte);
      }
    }
    for (let k = 0; k < 3; k++) px(c, x + Math.floor(r() * T), y + Math.floor(r() * T), 1, 1, r() < .5 ? claro : t.rejunte);
    const cel = st.mapa[i];
    if (cel && cel.t === "vazio" && r() < .24) deco(c, t.deco, x, y, r);
    px(c, x + T - 1, y, 1, T, t.rejunte); px(c, x, y + T - 1, T, 1, t.rejunte);
  }
  return cv;
}
const _icones: Record<string, string> = {};
export function icone(k: string): string {
  if (_icones[k]) return _icones[k];
  const cv = document.createElement("canvas"); cv.width = cv.height = T; const c = cv.getContext("2d")!;
  OBJ[k](c, 0, 0, 0, 3, false);
  return _icones[k] = cv.toDataURL();
}
