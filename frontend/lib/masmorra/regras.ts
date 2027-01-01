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
/** dia: a do dia, igual pra todos; livre: mapa novo e melhorias; infinito: o Abismo sem fundo */
export type Modo = "dia" | "livre" | "infinito";
/** Andares especiais, que aparecem de vez em quando a partir do andar 3 */
export type Evento = "escuro" | "tesouro" | "ninho";
export const EVENTOS: Record<Evento, { nome: string; aviso: string }> = {
  escuro: { nome: "Andar escuro", aviso: "A tocha quase não ilumina: você só vê a casa em que está. Em troca, há mais baús." },
  tesouro: { nome: "Sala do tesouro", aviso: "Baús por toda parte, mas o chão está cheio de armadilhas." },
  ninho: { nome: "Ninho", aviso: "Grama por todo lado, e todos os selvagens são do mesmo tipo. Muita experiência!" },
};
/** Chance de um selvagem ser brilhante */
export const CHANCE_BRILHANTE = 1 / 40;

export interface Mon {
  id: number;
  nivel: number;
  xp: number;
  vida: number;
  /** Do seu time (bate um pouco mais forte que os selvagens) */
  meu?: boolean;
  brilhante?: boolean;
}
export interface Inimigo {
  id: number;
  nivel: number;
  /** Brilhante: raro, um pouco mais forte, e fica marcado no seu time */
  brilhante?: boolean;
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
  /** Os chefes que vêm pela frente, sorteados antes (pra dar o aviso um andar antes) */
  chefesPrevistos: Record<number, number>;
  evento?: Evento | null;
  /** Brilhantes que entraram no time */
  brilhantes?: number;
  /** Treinadores do andar (partidas salvas antes deles não têm) */
  treinadores?: Treinador[];
  /** Treinadores vencidos na partida */
  vencidos?: number;
  /** Partida terminada: false enquanto não foi guardada na conta (o jogo tenta de novo depois) */
  guardado?: boolean;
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
/** Depois do andar 10 (no Abismo sem fundo), os temas recomeçam */
export const tema = (andar: number): Tema => {
  const a = ((andar - 1) % ANDARES) + 1;
  return TEMAS.find((t) => a <= t.ate) ?? TEMAS[TEMAS.length - 1];
};
/** Andares de chefe: 5 e 10; no Abismo sem fundo, a cada 5 andares */
export const ehChefe = (e: Pick<Estado, "modo">, andar: number) => (e.modo === "infinito" ? andar % 5 === 0 : CHEFES.includes(andar));
const poolDoChefe = (andar: number) => (andar % 10 === 0 ? CHEFES_DO_ANDAR[10] : CHEFES_DO_ANDAR[5]);
/** O último andar (no infinito, não tem) */
export const ultimoAndar = (e: Pick<Estado, "modo">) => (e.modo === "infinito" ? Infinity : ANDARES);

// ---------- Batalha ----------

export const vidaMax = (m: Inimigo) => Math.floor((2 * P(m.id).stats[0] * m.nivel) / 100 + m.nivel + 10) * 2;
const ataque = (p: Poke) => Math.max(p.stats[1], p.stats[3]);
const defesa = (p: Poke) => (p.stats[2] + p.stats[4]) / 2;
/** O melhor multiplicador de tipo que o atacante tem contra o defensor */
export const melhorEfeito = (atk: number, def: number) => Math.max(...P(atk).tipos.map((t) => efetividade(t, P(def).tipos)));
export function golpe(e: Pick<Estado, "r"> & { andar?: number }, a: Inimigo & { meu?: boolean }, b: Inimigo, chefe: boolean, treinador = false): number {
  const pa = P(a.id), pb = P(b.id), mult = melhorEfeito(a.id, b.id);
  const base = ((2 * a.nivel) / 5 + 2) * 55 * (ataque(pa) / defesa(pb)) / 50 + 2;
  // Seu time bate mais forte que os selvagens (você é o herói); chefes compensam,
  // e os Pokémon de treinador ficam no meio (são treinados, mas não são chefes)
  const lado = (a.meu ? 1.2 : chefe ? 1.1 : treinador ? 1 : 0.85) * (a.meu ? 1 : furiaDoAbismo(e.andar ?? 1));
  return Math.max(1, Math.round(base * mult * (0.85 + sorte(e) * 0.15) * lado));
}
export const xpPara = (n: number) => 4 + n * 3;
/**
 * A partir do andar 2 os selvagens já vêm mais fortes, do 6 em diante sobem mais um nível por andar,
 * e no Abismo, depois do andar 20, mais dois.
 */
export const nivelDoAndar = (andar: number) =>
  1 + andar * 2 + (andar >= 2 ? AJUSTE_DO_ANDAR_2 : 0) + Math.max(0, andar - 5) + Math.max(0, andar - ANDAR_DA_FURIA) * 2;
/** Do andar 20 em diante o Abismo fica bravo: os Pokémon de lá batem 3% mais forte a cada andar */
export const ANDAR_DA_FURIA = 20;
export const furiaDoAbismo = (andar: number) => 1 + Math.max(0, andar - ANDAR_DA_FURIA) * 0.03;
/**
 * No Abismo (depois do andar 10), a experiência depende da diferença de nível, como nos jogos
 * mais novos: vencer alguém bem mais fraco rende pouco, e alguém mais forte rende mais.
 * Assim o time acompanha os andares em vez de disparar.
 */
export function fatorDeXp(andar: number, nivelDoInimigo: number, nivelDoSeu: number): number {
  if (andar <= ANDARES) return 1;
  const f = ((2 * nivelDoInimigo + 10) / (nivelDoInimigo + nivelDoSeu + 10)) ** 2.5;
  return Math.min(1.5, Math.max(0.1, f));
}
export const AJUSTE_DO_ANDAR_2 = 3;
/** Os Pokémon que aparecem num andar: mais fortes quanto mais fundo (sem lendários) */
export function poolDoAndar(andar: number): Poke[] {
  const teto = Math.min(600, 255 + andar * 28 + (andar >= 2 ? 25 : 0) + Math.max(0, andar - 5) * 20);
  const piso = Math.min(450, Math.max(180, teto - 150));
  return COMUNS.filter((p) => total(p) >= piso && total(p) <= teto);
}
export function selvagemDoAndar(e: Pick<Estado, "r">, andar: number, pool = poolDoAndar(andar)): Inimigo {
  const brilhante = sorte(e) < CHANCE_BRILHANTE;
  const nivel = Math.max(2, nivelDoAndar(andar) + inteiro(e, -1, 1)) + (brilhante ? 2 : 0);
  return { id: umDe(e, pool).id, nivel, ...(brilhante ? { brilhante: true } : {}) };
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
  const bonusAtivo: Record<string, boolean> = modo !== "dia" ? Object.fromEntries(melhorias.map((m) => [m, true])) : {};
  const e: Estado = {
    modo, dia, r: semente, semente, bonus: bonusAtivo, andar: 1,
    energia: ENERGIA_INICIAL + (bonusAtivo.tocha ? 8 : 0),
    time: [], itens: { pocao: 1 + (bonusAtivo.mochila ? 1 : 0), fruta: 1, reviver: 1 },
    derrotados: 0, recrutados: 0, evolucoes: 0, chefes: 0, passos: 0, fim: false, venceu: false,
    registro: [], mapa: [], pos: 0, filaEvo: [], chefesPrevistos: {}, evento: null, brilhantes: 0,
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
  if (e.evento === "escuro") return; // no andar escuro, só a casa em que você está
  vizinhos(e.pos).forEach((j) => (e.mapa[j].visto = true));
  if (bonus(e, "lanterna")) diagonais(e.pos).forEach((j) => (e.mapa[j].visto = true));
}

export function gerarAndar(e: Estado) {
  const casas: Casa[] = Array.from({ length: N * N }, () => ({ t: "vazio", visto: false }));
  const inicio = inteiro(e, 0, N * N - 1);
  const escada = umDe(e, casas.map((_, i) => i).filter((i) => distancia(i, inicio) >= 5));
  // De vez em quando, um andar especial (nunca no 1, no 2 nem num andar de chefe)
  const chefeAqui = ehChefe(e, e.andar);
  e.evento = e.andar >= 3 && !chefeAqui && sorte(e) < 0.22 ? pesos<Evento>(e, [["escuro", 1], ["tesouro", 1], ["ninho", 1]]) : null;
  const tabela: [TipoCasa, number][] =
    e.evento === "tesouro" ? [["vazio", 30], ["grama", 18], ["bau", 24], ["pocao", 4], ["fruta", 6], ["armadilha", 20], ["fonte", 1]]
    : e.evento === "ninho" ? [["vazio", 24], ["grama", 56], ["bau", 6], ["pocao", 5], ["fruta", 6], ["armadilha", 3], ["fonte", 2]]
    : e.evento === "escuro" ? [["vazio", 42], ["grama", 24], ["bau", 14], ["pocao", 5], ["fruta", 7], ["armadilha", 7], ["fonte", 2]]
    : [["vazio", 44], ["grama", 26], ["bau", 8], ["pocao", 5], ["fruta", 7], ["armadilha", 7], ["fonte", 2]];
  let pool = poolDoAndar(e.andar);
  if (e.evento === "ninho") {
    // Todos do mesmo tipo (um tipo que tenha Pokémon bastantes nessa faixa)
    const porTipo = new Map<string, Poke[]>();
    pool.forEach((p) => p.tipos.forEach((t) => porTipo.set(t, [...(porTipo.get(t) ?? []), p])));
    const tipos = [...porTipo.entries()].filter(([, l]) => l.length >= 4).map(([t]) => t).sort();
    if (tipos.length) pool = porTipo.get(umDe(e, tipos))!;
  }
  casas.forEach((c, i) => {
    if (i === inicio) return;
    c.t = pesos<TipoCasa>(e, tabela);
    if (c.t === "grama") c.selvagem = selvagemDoAndar(e, e.andar, pool);
  });
  casas[escada] = { t: "escada", visto: false };
  const livres = (d: number) =>
    casas.map((_, i) => i).filter((i) => i !== inicio && i !== escada && casas[i].t !== "funda" && casas[i].t !== "mercador" && distancia(i, inicio) >= d);
  // Passagem funda: pula um andar, mas nunca um chefe
  if (e.andar + 2 <= ultimoAndar(e) && !chefeAqui && !ehChefe(e, e.andar + 1) && sorte(e) < 0.4) {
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
  if (chefeAqui) {
    const id = e.chefesPrevistos?.[e.andar] || umDe(e, poolDoChefe(e.andar)).id;
    casas[escada].chefe = { id, nivel: nivelDoAndar(e.andar) + 2 };
  }
  // No Abismo, o chefe do próximo bloco é sorteado um andar antes, pra dar o aviso
  if (e.modo === "infinito" && ehChefe(e, e.andar + 1) && !e.chefesPrevistos[e.andar + 1]) {
    e.chefesPrevistos = { ...e.chefesPrevistos, [e.andar + 1]: umDe(e, poolDoChefe(e.andar + 1)).id };
  }
  e.mapa = casas;
  e.pos = inicio;
  e.treinadores = gerarTreinadores(e, inicio, escada);
  revelar(e);
}

/** Desce pro andar indicado: +5 de energia e um andar novo */
export function descerPara(e: Estado, andar: number) {
  e.andar = andar;
  e.energia += 5;
  gerarAndar(e);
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
  const base = inimigo.nivel * (chefe ? 6 : 3), ganho = Math.round(base * fatorDeXp(e.andar, inimigo.nivel, lutador.nivel));
  e.time.forEach((t) => {
    if (t.vida <= 0) return;
    const fator = fatorDeXp(e.andar, inimigo.nivel, t.nivel);
    t.xp += Math.round((t === lutador ? base : base / 2) * fator);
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
export function simularLuta(e: Estado, m: Mon, x: Inimigo & { vida: number }, chefe: boolean, treinador = false): [number, number, "eu" | "ele"][] {
  const rodadas: [number, number, "eu" | "ele"][] = [];
  let meu = m.vida, dele = x.vida;
  const euPrimeiro = P(m.id).stats[5] >= P(x.id).stats[5];
  while (meu > 0 && dele > 0 && rodadas.length < 60) {
    if (euPrimeiro) {
      dele -= golpe(e, m, x, false); rodadas.push([meu, Math.max(0, dele), "eu"]);
      if (dele <= 0) break;
      meu -= golpe(e, x, m, chefe, treinador); rodadas.push([Math.max(0, meu), dele, "ele"]);
    } else {
      meu -= golpe(e, x, m, chefe, treinador); rodadas.push([Math.max(0, meu), dele, "ele"]);
      if (meu <= 0) break;
      dele -= golpe(e, m, x, false); rodadas.push([meu, Math.max(0, dele), "eu"]);
    }
  }
  return rodadas;
}

/** O chefe que vem pela frente (pro aviso nos andares 4 e 9), ou null */
export function alvoChefe(e: Estado): { alvo: number; p: Poke } | null {
  const alvo = ehChefe(e, e.andar) ? e.andar : ehChefe(e, e.andar + 1) ? e.andar + 1 : 0;
  if (!alvo) return null;
  if (e.andar === alvo && !e.mapa.some((c) => c.chefe)) return null;
  const id = e.chefesPrevistos?.[alvo] || e.mapa.find((c) => c.chefe)?.chefe?.id;
  return id ? { alvo, p: P(id) } : null;
}

// ---------- Treinadores ----------

export type Direcao = "cima" | "baixo" | "esquerda" | "direita";
export const PASSO: Record<Direcao, [number, number]> = { cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0] };
export interface TipoDeTreinador {
  id: string;
  nome: string;
  /** "o Montanhista", "a Médium", "as Gêmeas" */
  artigo: "o" | "a" | "as";
  tipos: string[] | null;
  /** Em dupla: 4 Pokémon, dois de cada vez */
  dupla?: boolean;
  /** Um nível acima e prêmio melhor */
  forte?: boolean;
  /** Em que temas aparece (índices de TEMAS) */
  temas: number[];
  /** Tem desenho de costas (só quem tem fica olhando para cima) */
  costas?: boolean;
}
export const TREINADORES: TipoDeTreinador[] = [
  { id: "novato", nome: "Treinador novato", artigo: "o", tipos: null, temas: [0] },
  { id: "montanhista", nome: "Montanhista", artigo: "o", tipos: ["rock", "ground"], temas: [0, 2] },
  { id: "campistas", nome: "Dupla de Campistas", artigo: "a", tipos: ["grass", "bug"], dupla: true, temas: [0, 2] },
  { id: "gemeas", nome: "Gêmeas", artigo: "as", tipos: null, dupla: true, temas: [0, 1] },
  { id: "gelo", nome: "Treinadora de Gelo", artigo: "a", tipos: ["ice"], temas: [1], costas: true },
  { id: "nadador", nome: "Nadador", artigo: "o", tipos: ["water"], temas: [1] },
  { id: "cientista", nome: "Cientista", artigo: "o", tipos: ["electric", "steel"], temas: [2, 3] },
  { id: "medium", nome: "Médium", artigo: "a", tipos: ["ghost", "psychic"], temas: [2, 3] },
  { id: "dragoes", nome: "Domadora de Dragões", artigo: "a", tipos: ["dragon"], forte: true, temas: [3] },
];
export const tipoDeTreinador = (id: string) => TREINADORES.find((t) => t.id === id) ?? TREINADORES[0];
export type Rival = Inimigo & { vida: number; vidaMax: number };
export interface Treinador {
  tipo: string;
  pos: number;
  olha: Direcao;
  time: Rival[];
  vencido: boolean;
}
/** Alcance da visão, em casas */
export const VISAO = 2;

const linhaDe = (pos: number, olha: Direcao, n: number): number[] => {
  const [dc, dl] = PASSO[olha], out: number[] = [];
  let c = pos % N, l = Math.floor(pos / N);
  for (let k = 0; k < n; k++) {
    c += dc;
    l += dl;
    if (c < 0 || c >= N || l < 0 || l >= N) break;
    out.push(l * N + c);
  }
  return out;
};
/** As casas que o treinador vê: em linha reta, até outro treinador ou a borda */
export function visaoDe(e: Pick<Estado, "treinadores">, t: Treinador): number[] {
  const out: number[] = [];
  for (const j of linhaDe(t.pos, t.olha, VISAO)) {
    if ((e.treinadores ?? []).some((o) => o !== t && o.pos === j)) break;
    out.push(j);
  }
  return out;
}
export const treinadorEm = (e: Pick<Estado, "treinadores">, pos: number) => (e.treinadores ?? []).find((t) => t.pos === pos);
/** Quem ainda não foi vencido e vê esta casa */
export const quemVe = (e: Pick<Estado, "treinadores">, pos: number) =>
  (e.treinadores ?? []).find((t) => !t.vencido && visaoDe(e, t).includes(pos));
/** O caminho que o treinador faz até parar do seu lado */
export function caminhoAte(t: Treinador, pos: number): number[] {
  const linha = linhaDe(t.pos, t.olha, VISAO), k = linha.indexOf(pos);
  return k > 0 ? linha.slice(0, k) : [];
}
/** Quantos treinadores por andar: 1 até o andar 5, às vezes 2 daí pra frente; nenhum no andar escuro */
export function quantosTreinadores(e: Pick<Estado, "r" | "evento">, andar: number): number {
  if (e.evento === "escuro") return 0;
  return ((andar - 1) % ANDARES) + 1 >= 6 || andar > ANDARES ? (sorte(e) < 0.5 ? 2 : 1) : 1;
}
export function timeDoTreinador(e: Pick<Estado, "r">, tipo: TipoDeTreinador, andar: number): Rival[] {
  // No andar 1 você só tem o parceiro: o primeiro treinador leva só 2 Pokémon
  const qtd = tipo.dupla ? 4 : andar === 1 ? 2 : 3, doTipo = (p: Poke) => !tipo.tipos || p.tipos.some((t) => tipo.tipos!.includes(t));
  let pool = poolDoAndar(andar).filter(doTipo);
  if (pool.length < qtd + 2) {
    // Poucos desse tipo na faixa do andar: abre um pouco a faixa
    const teto = Math.max(...poolDoAndar(andar).map(total)) + 60;
    pool = COMUNS.filter((p) => doTipo(p) && total(p) <= teto && total(p) >= Math.min(300, teto - 260));
  }
  if (pool.length < qtd) pool = COMUNS.filter(doTipo);
  const lista: Poke[] = [];
  while (lista.length < qtd) {
    const p = umDe(e, pool);
    if (!lista.includes(p)) lista.push(p);
  }
  return lista.map((p) => {
    const nivel = Math.max(2, nivelDoAndar(andar) + inteiro(e, -2, -1) + (tipo.forte ? 1 : 0) - (tipo.dupla ? 1 : 0) - (andar <= 2 ? 1 : 0));
    const vm = vidaMax({ id: p.id, nivel });
    return { id: p.id, nivel, vida: vm, vidaMax: vm };
  });
}
/** Põe os treinadores do andar em casas vazias, longe de onde você começa e sem enxergar o começo */
export function gerarTreinadores(e: Estado, inicio: number, escada: number): Treinador[] {
  const qtd = quantosTreinadores(e, e.andar), out: Treinador[] = [];
  const temaAqui = TEMAS.indexOf(tema(e.andar));
  const doTema = TREINADORES.filter((t) => t.temas.includes(temaAqui) && (!t.dupla || e.andar >= 3));
  for (let n = 0; n < qtd; n++) {
    const tipo = e.andar === 1 ? TREINADORES[0] : umDe(e, doTema.filter((t) => !out.some((o) => o.tipo === t.id)));
    if (!tipo) break;
    const lugares: [number, Direcao][] = [];
    e.mapa.forEach((c, i) => {
      if (c.t !== "vazio" || i === inicio || i === escada || distancia(i, inicio) < 3 || out.some((o) => o.pos === i || distancia(o.pos, i) < 2)) return;
      for (const d of (tipo.costas ? ["baixo", "cima", "esquerda", "direita"] : ["baixo", "esquerda", "direita"]) as Direcao[]) {
        const v = linhaDe(i, d, VISAO);
        if (v.length === VISAO && !v.includes(inicio) && !v.includes(escada) && !out.some((o) => v.includes(o.pos))) lugares.push([i, d]);
      }
    });
    if (!lugares.length) break;
    const [pos, olha] = umDe(e, lugares);
    out.push({ tipo: tipo.id, pos, olha, time: timeDoTreinador(e, tipo, e.andar), vencido: false });
  }
  return out;
}
/** Prêmio por vencer um treinador (além da experiência de cada Pokémon) */
export const premioDoTreinador = (t: Treinador): Item => (tipoDeTreinador(t.tipo).forte ? "reviver" : "pocao");
export function vencerTreinador(e: Estado, t: Treinador): Item {
  t.vencido = true;
  e.vencidos = (e.vencidos ?? 0) + 1;
  const item = premioDoTreinador(t);
  e.itens[item]++;
  return item;
}

// ---- Luta em dupla ----
/** Quem está em campo: índices no seu time e no time do treinador (null = vaga vazia) */
export interface Campo {
  meu: (number | null)[];
  dele: (number | null)[];
}
export interface Acao {
  lado: "meu" | "dele";
  slot: number;
  alvoSlot: number;
  dano: number;
  mult: number;
  caiu: boolean;
  /** O treinador mandou este Pokémon (índice no time dele) pro lugar de quem caiu */
  entra?: number;
  /** Experiência que o seu Pokémon ganhou ao derrubar o rival */
  xp?: number;
}
/** Alvo: quem leva mais dano pelo tipo; no empate, quem está com menos vida */
function alvoDe(atk: Inimigo, opcoes: { mon: Inimigo & { vida: number }; max: number; slot: number }[]) {
  return opcoes.reduce((a, b) => {
    const ma = melhorEfeito(atk.id, a.mon.id), mb = melhorEfeito(atk.id, b.mon.id);
    if (mb !== ma) return mb > ma ? b : a;
    return b.mon.vida / b.max < a.mon.vida / a.max ? b : a;
  });
}
/**
 * Uma rodada em dupla: todos em campo atacam uma vez, do mais rápido pro mais
 * lento. Quem do treinador cai é trocado na hora pelo próximo; quem do seu time
 * cai deixa a vaga vazia (você escolhe quem entra depois da rodada).
 */
export function rodadaDupla(e: Estado, t: Treinador, campo: Campo): Acao[] {
  type Lutador = { lado: "meu" | "dele"; slot: number };
  const monDe = (l: Lutador): (Mon | Rival) | null => {
    const k = (l.lado === "meu" ? campo.meu : campo.dele)[l.slot];
    return k === null || k === undefined ? null : l.lado === "meu" ? e.time[k] : t.time[k];
  };
  const todos: Lutador[] = [0, 1].flatMap((s) => [{ lado: "meu" as const, slot: s }, { lado: "dele" as const, slot: s }]);
  const ordem = todos
    .filter((l) => (monDe(l)?.vida ?? 0) > 0)
    .map((l) => ({ l, vel: P(monDe(l)!.id).stats[5], sorteio: sorte(e) }))
    .sort((a, b) => b.vel - a.vel || a.sorteio - b.sorteio)
    .map((x) => x.l);
  const acoes: Acao[] = [];
  for (const l of ordem) {
    const atk = monDe(l);
    if (!atk || atk.vida <= 0) continue;
    const outro = l.lado === "meu" ? "dele" : "meu";
    const opcoes = [0, 1]
      .map((s) => ({ mon: monDe({ lado: outro, slot: s }), slot: s }))
      .filter((o): o is { mon: Mon | Rival; slot: number } => !!o.mon && o.mon.vida > 0)
      .map((o) => ({ ...o, max: "vidaMax" in o.mon ? o.mon.vidaMax : vidaMax(o.mon) }));
    if (!opcoes.length) break;
    const alvo = alvoDe(atk, opcoes), mult = melhorEfeito(atk.id, alvo.mon.id);
    const dano = Math.min(alvo.mon.vida, golpe(e, atk, alvo.mon, false, true));
    alvo.mon.vida -= dano;
    const acao: Acao = { lado: l.lado, slot: l.slot, alvoSlot: alvo.slot, dano, mult, caiu: alvo.mon.vida <= 0 };
    if (acao.caiu && outro === "dele") {
      e.derrotados++;
      acao.xp = ganharXp(e, atk as Mon, alvo.mon, false);
      const reserva = t.time.findIndex((x, j) => x.vida > 0 && !campo.dele.includes(j));
      campo.dele[alvo.slot] = reserva >= 0 ? reserva : null;
      if (reserva >= 0) acao.entra = reserva;
    }
    acoes.push(acao);
    if (!t.time.some((x) => x.vida > 0) || !vivos(e).length) break;
  }
  return acoes;
}

export function textoDeCompartilhar(e: Estado): string {
  const time = e.time.map((m) => `${P(m.id).nome}${m.brilhante ? " ✦" : ""} Nv ${m.nivel}`).join(", ");
  if (e.modo === "infinito") return `DexForge · Abismo sem fundo\nDesci até o andar ${e.andar}!\nTime: ${time}`;
  const cab = e.modo === "dia" ? `DexForge · Masmorra do Dia ${e.dia.slice(8)}/${e.dia.slice(5, 7)}` : "DexForge · Masmorra";
  const trilha = Array.from({ length: ANDARES }, (_, k) => (k < e.andar ? "🟧" : "⬛")).join("");
  return `${cab}\n${e.venceu ? "Conquistei os 10 andares!" : `Cheguei no andar ${e.andar} de ${ANDARES}`}\n${trilha}\nTime: ${time}`;
}
