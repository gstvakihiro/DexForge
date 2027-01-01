/**
 * Regras da Masmorra: um roguelite de exploração. Você desce 10 andares no
 * escuro com um Pokémon e monta o time pelo caminho.
 *
 * Tudo aqui é puro (sem DOM): o estado da partida é um objeto simples, que dá
 * pra salvar no navegador e continuar depois. O sorteio usa uma semente que
 * fica dentro do estado (e.r), então recarregar a página não muda o que vem
 * pela frente, e a Masmorra do Dia é igual pra todo mundo.
 */

import { POKEMON } from "@/lib/liga/dados";
import { efetividade } from "@/lib/type-chart";
import evolucoes from "./evolucoes.json";

export const N = 7;
export const ANDARES = 10;
export const CHEFES = [5, 10];
export const ENERGIA_INICIAL = 34;

export interface Poke {
  id: number;
  nome: string;
  tipos: string[];
  /** [HP, Ataque, Defesa, Atq. especial, Def. especial, Velocidade] */
  stats: number[];
  lendario: boolean;
}

const legivel = (slug: string) => slug.split("-").map((p) => p[0].toUpperCase() + p.slice(1)).join(" ");
export const POKE: Poke[] = POKEMON.map((p) => ({ ...p, nome: legivel(p.nome) }));
export const P = (id: number): Poke => POKE[id - 1];
export const total = (p: Poke) => p.stats.reduce((a, b) => a + b, 0);
const COMUNS = POKE.filter((p) => !p.lendario);
/** Chefes: no andar 5, Pokémon fortes mas não lendários; no 10, os mais fortes */
export const CHEFES_DO_ANDAR: Record<number, Poke[]> = {
  5: COMUNS.filter((p) => total(p) >= 470 && total(p) <= 535),
  10: POKE.filter((p) => total(p) >= 540 && total(p) <= 680),
};
/** Espécie → [evolução, nível em que evolui na Masmorra] (scripts/gerar_dados_masmorra.py) */
export const EVO = evolucoes as unknown as Record<string, [number, number][]>;

export type TipoCasa = "vazio" | "grama" | "bau" | "pocao" | "fruta" | "armadilha" | "fonte" | "escada" | "mercador" | "funda";
export type Item = "pocao" | "fruta" | "reviver";
export type Modo = "dia" | "livre";

export interface Mon {
  id: number;
  nivel: number;
  xp: number;
  vida: number;
  /** Do seu time (bate um pouco mais forte que os selvagens) */
  meu?: boolean;
}
export interface Inimigo {
  id: number;
  nivel: number;
}
export interface Casa {
  t: TipoCasa;
  visto: boolean;
  selvagem?: Inimigo;
  chefe?: Inimigo;
  /** Trocas do mercador (chaves de TROCAS) */
  trocas?: string[];
}
export interface Estado {
  modo: Modo;
  dia: string;
  /** Estado do sorteio */
  r: number;
  semente: number;
  bonus: Record<string, boolean>;
  andar: number;
  energia: number;
  time: Mon[];
  itens: Record<Item, number>;
  derrotados: number;
  recrutados: number;
  evolucoes: number;
  chefes: number;
  passos: number;
  fim: boolean;
  venceu: boolean;
  registro: string[];
  mapa: Casa[];
  pos: number;
  /** Evoluções que ainda vão ser mostradas: [antes, depois] */
  filaEvo: [number, number][];
  /** Os chefes dos andares 5 e 10, sorteados no começo (pra dar o aviso antes) */
  chefesPrevistos: Record<number, number>;
}

// ---------- Sorteio ----------

export function hash(texto: string): number {
  let h = 2166136261;
  for (const c of texto) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function sorte(e: Pick<Estado, "r">): number {
  e.r = (e.r + 0x6d2b79f5) | 0;
  let t = Math.imul(e.r ^ (e.r >>> 15), 1 | e.r);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const inteiro = (e: Pick<Estado, "r">, a: number, b: number) => a + Math.floor(sorte(e) * (b - a + 1));
export const umDe = <T>(e: Pick<Estado, "r">, lista: readonly T[]): T => lista[Math.floor(sorte(e) * lista.length)];
export function pesos<T>(e: Pick<Estado, "r">, tabela: readonly (readonly [T, number])[]): T {
  const soma = tabela.reduce((a, x) => a + x[1], 0);
  let v = sorte(e) * soma;
  for (const [x, w] of tabela) if ((v -= w) <= 0) return x;
  return tabela[0][0];
}
/** Sorteio separado, só pro visual (as pedrinhas do chão): não mexe no do jogo */
export function rngDe(semente: number): () => number {
  let s = semente | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const sementeDoDia = (dia: string) => hash("dexforge-masmorra:" + dia);

// ---------- Andares ----------

export interface Tema {
  ate: number;
  nome: string;
  piso: [string, string, string];
  rejunte: string;
  ceu: [string, string];
  plat: string;
  acento: string;
  deco: "musgo" | "cristal" | "ruina" | "abismo";
}
export const TEMAS: Tema[] = [
  { ate: 3, nome: "Caverna rasa", piso: ["#5d5668", "#4a4454", "#736b80"], rejunte: "#2c2734", ceu: ["#3a3446", "#1c1824"], plat: "#6f6780", acento: "#8c80a8", deco: "musgo" },
  { ate: 5, nome: "Gruta de cristal", piso: ["#33507a", "#284066", "#43689a"], rejunte: "#152440", ceu: ["#1f3a60", "#0c1729"], plat: "#4a78ad", acento: "#5ab4e6", deco: "cristal" },
  { ate: 8, nome: "Ruínas antigas", piso: ["#8c7254", "#76603f", "#a3876a"], rejunte: "#3f301d", ceu: ["#55402a", "#1f170d"], plat: "#9d8263", acento: "#d6a560", deco: "ruina" },
  { ate: 10, nome: "Abismo", piso: ["#3d2a4b", "#2f2039", "#4d3660"], rejunte: "#150c1c", ceu: ["#331b44", "#0b0610"], plat: "#5e3f78", acento: "#b36bff", deco: "abismo" },
];
export const tema = (andar: number): Tema => TEMAS.find((t) => andar <= t.ate) ?? TEMAS[TEMAS.length - 1];

// ---------- Batalha ----------

export const vidaMax = (m: Inimigo) => Math.floor((2 * P(m.id).stats[0] * m.nivel) / 100 + m.nivel + 10) * 2;
const ataque = (p: Poke) => Math.max(p.stats[1], p.stats[3]);
const defesa = (p: Poke) => (p.stats[2] + p.stats[4]) / 2;
/** O melhor multiplicador de tipo que o atacante tem contra o defensor */
export const melhorEfeito = (atk: number, def: number) => Math.max(...P(atk).tipos.map((t) => efetividade(t, P(def).tipos)));
export function golpe(e: Pick<Estado, "r">, a: Inimigo & { meu?: boolean }, b: Inimigo, chefe: boolean): number {
  const pa = P(a.id), pb = P(b.id), mult = melhorEfeito(a.id, b.id);
  const base = ((2 * a.nivel) / 5 + 2) * 55 * (ataque(pa) / defesa(pb)) / 50 + 2;
  // Seu time bate mais forte que os selvagens (você é o herói); chefes compensam
  const lado = a.meu ? 1.2 : chefe ? 1.1 : 0.85;
  return Math.max(1, Math.round(base * mult * (0.85 + sorte(e) * 0.15) * lado));
}
export const xpPara = (n: number) => 4 + n * 3;
/** Do andar 6 em diante os selvagens sobem um nível a mais por andar */
export const nivelDoAndar = (andar: number) => 1 + andar * 2 + Math.max(0, andar - 5);
export function selvagemDoAndar(e: Pick<Estado, "r">, andar: number): Inimigo {
  const teto = 255 + andar * 28 + Math.max(0, andar - 5) * 20, piso = Math.max(180, teto - 150);
  const pool = COMUNS.filter((p) => total(p) >= piso && total(p) <= teto);
  return { id: umDe(e, pool).id, nivel: Math.max(2, nivelDoAndar(andar) + inteiro(e, -1, 1)) };
}

// ---------- Acampamento ----------

export const MELHORIAS = [
  { id: "mochila", nome: "Mochila maior", desc: "Começa com uma poção a mais", custo: 25, icone: "pocao" },
  { id: "parceiros", nome: "Mais parceiros", desc: "Escolha entre 4 parceiros em vez de 3", custo: 40, icone: "grama" },
  { id: "tocha", nome: "Tocha reforçada", desc: "Começa com 8 de energia a mais", custo: 60, icone: "chama" },
  { id: "treino", nome: "Treino de base", desc: "O parceiro começa no nível 10", custo: 80, icone: "estrela" },
  { id: "lanterna", nome: "Lanterna", desc: "Enxerga também as casas na diagonal", custo: 100, icone: "lanterna" },
  { id: "quarto", nome: "Quarto lugar no time", desc: "Leve até 4 Pokémon", custo: 150, icone: "reviver" },
] as const;
export const bonus = (e: Estado | null, id: string) => !!e?.bonus?.[id];
export const maxTime = (e: Estado) => (bonus(e, "quarto") ? 4 : 3);
/** Igual ao servidor: 2 por andar, 1 por Pokémon vencido (até 60), 8 por chefe, 20 se conquistar */
export const brasasDaPartida = (e: Estado) => e.andar * 2 + Math.min(e.derrotados, 60) + e.chefes * 8 + (e.venceu ? 20 : 0);

// ---------- Partida ----------

export function log(e: Estado, texto: string) {
  e.registro.unshift(texto);
  e.registro = e.registro.slice(0, 3);
}
export const vivos = (e: Estado) => e.time.filter((m) => m.vida > 0);

/** Começa uma partida. As melhorias só valem na Partida livre. */
export function novaPartida(modo: Modo, dia: string, semente: number, melhorias: readonly string[]): { e: Estado; iniciais: Poke[] } {
  const bonusAtivo: Record<string, boolean> = modo === "livre" ? Object.fromEntries(melhorias.map((m) => [m, true])) : {};
  const e: Estado = {
    modo, dia, r: semente, semente, bonus: bonusAtivo, andar: 1,
    energia: ENERGIA_INICIAL + (bonusAtivo.tocha ? 8 : 0),
    time: [], itens: { pocao: 1 + (bonusAtivo.mochila ? 1 : 0), fruta: 1, reviver: 1 },
    derrotados: 0, recrutados: 0, evolucoes: 0, chefes: 0, passos: 0, fim: false, venceu: false,
    registro: [], mapa: [], pos: 0, filaEvo: [], chefesPrevistos: {},
  };
  const iniciais: Poke[] = [];
  const qtd = bonusAtivo.parceiros ? 4 : 3;
  const pool = COMUNS.filter((p) => total(p) >= 300 && total(p) <= 340);
  while (iniciais.length < qtd) {
    const p = umDe(e, pool);
    if (!iniciais.some((x) => x.tipos[0] === p.tipos[0])) iniciais.push(p);
  }
  e.chefesPrevistos = { 5: umDe(e, CHEFES_DO_ANDAR[5]).id, 10: umDe(e, CHEFES_DO_ANDAR[10]).id };
  return { e, iniciais };
}

export function comecar(e: Estado, id: number) {
  const m: Mon = { id, nivel: bonus(e, "treino") ? 10 : 8, xp: 0, meu: true, vida: 0 };
  m.vida = vidaMax(m);
  e.time = [m];
  gerarAndar(e);
  log(e, `Você entrou na masmorra com ${P(id).nome}. Procure a escada.`);
}

export const vizinhos = (i: number) =>
  [i - N, i + N, i % N ? i - 1 : -1, (i + 1) % N ? i + 1 : -1].filter((j) => j >= 0 && j < N * N);
export function diagonais(i: number) {
  const r = Math.floor(i / N), c = i % N, fora: number[] = [];
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < N && cc >= 0 && cc < N) fora.push(rr * N + cc);
  }
  return fora;
}
export const distancia = (a: number, b: number) => Math.abs((a % N) - (b % N)) + Math.abs(Math.floor(a / N) - Math.floor(b / N));
export function revelar(e: Estado) {
  e.mapa[e.pos].visto = true;
  vizinhos(e.pos).forEach((j) => (e.mapa[j].visto = true));
  if (bonus(e, "lanterna")) diagonais(e.pos).forEach((j) => (e.mapa[j].visto = true));
}

export function gerarAndar(e: Estado) {
  const casas: Casa[] = Array.from({ length: N * N }, () => ({ t: "vazio", visto: false }));
  const inicio = inteiro(e, 0, N * N - 1);
  const escada = umDe(e, casas.map((_, i) => i).filter((i) => distancia(i, inicio) >= 5));
  casas.forEach((c, i) => {
    if (i === inicio) return;
    c.t = pesos<TipoCasa>(e, [["vazio", 44], ["grama", 26], ["bau", 8], ["pocao", 5], ["fruta", 7], ["armadilha", 7], ["fonte", 2]]);
    if (c.t === "grama") c.selvagem = selvagemDoAndar(e, e.andar);
  });
  casas[escada] = { t: "escada", visto: false };
  const livres = (d: number) =>
    casas.map((_, i) => i).filter((i) => i !== inicio && i !== escada && casas[i].t !== "funda" && casas[i].t !== "mercador" && distancia(i, inicio) >= d);
  // Passagem funda: pula um andar, mas nunca um chefe
  if (e.andar + 2 <= ANDARES && !CHEFES.includes(e.andar) && !CHEFES.includes(e.andar + 1) && sorte(e) < 0.4) {
    const j = umDe(e, livres(3));
    if (j !== undefined) casas[j] = { t: "funda", visto: false };
  }
  if (e.andar >= 2 && sorte(e) < 0.5) {
    const j = umDe(e, livres(2));
    if (j !== undefined) {
      const ids = Object.keys(TROCAS), escolha: string[] = [];
      while (escolha.length < 3) {
        const k = umDe(e, ids);
        if (!escolha.includes(k)) escolha.push(k);
      }
      casas[j] = { t: "mercador", visto: false, trocas: escolha };
    }
  }
  if (CHEFES.includes(e.andar)) {
    const id = e.chefesPrevistos?.[e.andar] || umDe(e, CHEFES_DO_ANDAR[e.andar]).id;
    casas[escada].chefe = { id, nivel: nivelDoAndar(e.andar) + 2 };
  }
  e.mapa = casas;
  e.pos = inicio;
  revelar(e);
}

/** Evolui quem passou do nível, mantendo a proporção de vida. Devolve quantas evoluções houve. */
export function evoluir(e: Estado): number {
  let n = 0;
  for (const t of e.time) {
    let opcoes: [number, number][];
    while ((opcoes = (EVO[t.id] || []).filter(([, nv]) => t.nivel >= nv)).length) {
      const antes = t.id, prop = t.vida / vidaMax(t);
      t.id = umDe(e, opcoes)[0];
      if (t.vida > 0) t.vida = Math.max(1, Math.round(vidaMax(t) * prop));
      log(e, `${P(antes).nome} evoluiu para ${P(t.id).nome}!`);
      e.filaEvo.push([antes, t.id]);
      n++;
    }
  }
  e.evolucoes += n;
  return n;
}

export function subirTime(e: Estado) {
  e.time.forEach((m) => {
    m.nivel++;
    if (m.vida > 0) m.vida = Math.min(vidaMax(m), m.vida + 6);
  });
  evoluir(e);
}

/** Ganha XP depois de vencer (quem lutou leva tudo; os outros vivos, metade) */
export function ganharXp(e: Estado, lutador: Mon, inimigo: Inimigo, chefe: boolean): number {
  const ganho = Math.round(inimigo.nivel * (chefe ? 6 : 3));
  e.time.forEach((t) => {
    if (t.vida <= 0) return;
    t.xp += t === lutador ? ganho : Math.round(ganho / 2);
    while (t.xp >= xpPara(t.nivel)) {
      t.xp -= xpPara(t.nivel);
      t.nivel++;
      t.vida = Math.min(vidaMax(t), t.vida + 5);
    }
  });
  evoluir(e);
  return ganho;
}

export interface Troca {
  da: string;
  recebe: string;
  pode: (e: Estado) => boolean;
  fazer: (e: Estado) => void;
}
export const TROCAS: Record<string, Troca> = {
  energiaPocao: { da: "8 de energia", recebe: "1 poção", pode: (e) => e.energia >= 8, fazer: (e) => { e.energia -= 8; e.itens.pocao++; } },
  pocaoEnergia: { da: "1 poção", recebe: "12 de energia", pode: (e) => e.itens.pocao >= 1, fazer: (e) => { e.itens.pocao--; e.energia += 12; } },
  pocoesReviver: { da: "2 poções", recebe: "1 cristal de reviver", pode: (e) => e.itens.pocao >= 2, fazer: (e) => { e.itens.pocao -= 2; e.itens.reviver++; } },
  frutaNivel: { da: "1 fruta", recebe: "+1 nível no time todo", pode: (e) => e.itens.fruta >= 1, fazer: (e) => { e.itens.fruta--; subirTime(e); } },
  vidaNivel: {
    da: "30% da vida do time", recebe: "+1 nível no time todo", pode: (e) => vivos(e).length > 0,
    fazer: (e) => { vivos(e).forEach((m) => (m.vida = Math.max(1, m.vida - Math.ceil(vidaMax(m) * 0.3)))); subirTime(e); },
  },
  reviverPocoes: { da: "1 cristal de reviver", recebe: "3 poções", pode: (e) => e.itens.reviver >= 1, fazer: (e) => { e.itens.reviver--; e.itens.pocao += 3; } },
  energiaFruta: { da: "5 de energia", recebe: "1 fruta", pode: (e) => e.energia >= 5, fazer: (e) => { e.energia -= 5; e.itens.fruta++; } },
};

/** Simula uma luta inteira. Cada rodada: [sua vida, vida dele, quem bateu]. */
export function simularLuta(e: Estado, m: Mon, x: Inimigo & { vida: number }, chefe: boolean): [number, number, "eu" | "ele"][] {
  const rodadas: [number, number, "eu" | "ele"][] = [];
  let meu = m.vida, dele = x.vida;
  const euPrimeiro = P(m.id).stats[5] >= P(x.id).stats[5];
  while (meu > 0 && dele > 0 && rodadas.length < 60) {
    if (euPrimeiro) {
      dele -= golpe(e, m, x, false); rodadas.push([meu, Math.max(0, dele), "eu"]);
      if (dele <= 0) break;
      meu -= golpe(e, x, m, chefe); rodadas.push([Math.max(0, meu), dele, "ele"]);
    } else {
      meu -= golpe(e, x, m, chefe); rodadas.push([Math.max(0, meu), dele, "ele"]);
      if (meu <= 0) break;
      dele -= golpe(e, m, x, false); rodadas.push([meu, Math.max(0, dele), "eu"]);
    }
  }
  return rodadas;
}

/** O chefe que vem pela frente (pro aviso nos andares 4 e 9), ou null */
export function alvoChefe(e: Estado): { alvo: number; p: Poke } | null {
  const alvo = e.andar >= 4 && e.andar <= 5 ? 5 : e.andar >= 9 ? 10 : 0;
  if (!alvo) return null;
  if (e.andar === alvo && !e.mapa.some((c) => c.chefe)) return null;
  const id = e.chefesPrevistos?.[alvo] || e.mapa.find((c) => c.chefe)?.chefe?.id;
  return id ? { alvo, p: P(id) } : null;
}

export function textoDeCompartilhar(e: Estado, url: string): string {
  const cab = e.modo === "dia" ? `DexForge · Masmorra do Dia ${e.dia.slice(8)}/${e.dia.slice(5, 7)}` : "DexForge · Masmorra";
  const trilha = Array.from({ length: ANDARES }, (_, k) => (k < e.andar ? "🟧" : "⬛")).join("");
  return `${cab}\n${e.venceu ? "Conquistei os 10 andares!" : `Cheguei no andar ${e.andar} de ${ANDARES}`}\n${trilha}\nTime: ${e.time
    .map((m) => `${P(m.id).nome} Nv ${m.nivel}`)
    .join(", ")}\n${url}`;
}
