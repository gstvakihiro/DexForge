/**
 * Equilíbrio da Masmorra: um jogador automático simples (sempre com as mesmas
 * sementes, então o resultado se repete) joga centenas de partidas. Se uma
 * mudança nas regras deixar o jogo fácil ou difícil demais, este teste avisa.
 */
import { expect, it } from "vitest";
import {
  comecar, descerPara, ehChefe, ganharXp, melhorEfeito, novaPartida, pesos, revelar, simularLuta, sorte, subirTime,
  ultimoAndar, vidaMax, vivos, vizinhos, maxTime, type Mon,
  caminhoAte, quemVe, rodadaDupla, tipoDeTreinador, treinadorEm, vencerTreinador, type Rival, type Treinador,
} from "./regras";

/** Quantos treinadores o jogador automático venceu e quantas vezes perdeu pra um */
const contagem = { vencidos: 0, derrotasPraTreinador: 0 };

function jogar(semente: number, modo: "livre" | "infinito" = "livre"): number {
  const { e, iniciais } = novaPartida(modo, "2026-12-31", semente, []);
  comecar(e, iniciais[semente % iniciais.length].id);
  const visitadas = new Set<number>();
  for (let passos = 0; passos < 3000; passos++) {
    const saudavel = vivos(e).every((m) => m.vida > 0.5 * vidaMax(m));
    if (e.energia <= 4 && e.itens.fruta) { e.itens.fruta--; e.energia += 12; }
    if (e.time.some((m) => m.vida <= 0) && e.itens.reviver) { e.itens.reviver--; e.time.forEach((m) => m.vida <= 0 && (m.vida = Math.ceil(vidaMax(m) * 0.5))); }
    if (vivos(e).some((m) => m.vida < 0.4 * vidaMax(m)) && e.itens.pocao) { e.itens.pocao--; vivos(e).forEach((m) => (m.vida = Math.min(vidaMax(m), m.vida + Math.ceil(vidaMax(m) * 0.4)))); }
    const ops = vizinhos(e.pos);
    const nota = (i: number) => {
      const c = e.mapa[i]; let n = 0;
      if (c.visto) {
        if (c.t === "escada") n = saudavel || e.energia < 8 ? 50 : 5;
        else if (["bau", "pocao", "fruta", "fonte"].includes(c.t)) n = 30;
        else if (c.t === "grama") n = saudavel ? 20 : -5;
        else if (c.t === "armadilha") n = -20;
      }
      if (!visitadas.has(i)) n += 10;
      return n + sorte({ r: semente + passos * 7 + i }) * 6;
    };
    const i = ops.reduce((a, b) => (nota(b) > nota(a) ? b : a));
    visitadas.add(i);
    const reviver = () => {
      if (!e.itens.reviver) return false;
      e.itens.reviver--; e.time.forEach((m) => m.vida <= 0 && (m.vida = Math.ceil(vidaMax(m) * 0.5)));
      return true;
    };
    const lutarCom = (t: Treinador): boolean => {
      if (tipoDeTreinador(t.tipo).dupla) {
        const campo = { meu: [] as (number | null)[], dele: [0, 1] as (number | null)[] };
        for (let r = 0; r < 200 && t.time.some((x) => x.vida > 0); r++) {
          if (!vivos(e).length && !reviver()) return false;
          const livres = e.time.map((_, k) => k).filter((k) => e.time[k].vida > 0).sort((a, b) => e.time[b].vida - e.time[a].vida);
          campo.meu = [0, 1].map((s) => {
            const k = campo.meu[s];
            if (k !== null && k !== undefined && e.time[k].vida > 0) return k;
            return livres.find((j) => !campo.meu.includes(j)) ?? null;
          });
          rodadaDupla(e, t, campo);
        }
      } else {
        for (const x of t.time) if (x.vida > 0 && !luta(x, false, true)) return false;
      }
      vencerTreinador(e, t);
      contagem.vencidos++;
      return true;
    };
    const naCasa = treinadorEm(e, i);
    if (naCasa && !naCasa.vencido) {
      if (!lutarCom(naCasa)) { contagem.derrotasPraTreinador++; return e.andar; }
      continue;
    }
    e.pos = i; e.passos++;
    if (e.energia > 0) e.energia--;
    else vivos(e).forEach((m) => (m.vida = Math.max(0, m.vida - Math.ceil(vidaMax(m) * 0.08))));
    revelar(e);
    if (!vivos(e).length) return e.andar;
    const c = e.mapa[i];
    function luta(x: { id: number; nivel: number } | Rival, chefe: boolean, treinador = false): boolean {
      const vm = Math.floor(vidaMax(x) * (chefe ? 1.8 : 1));
      const inimigo = treinador ? (x as Rival) : { ...x, vida: vm, vidaMax: vm };
      while (inimigo.vida > 0) {
        const vivosAgora = vivos(e);
        if (!vivosAgora.length) {
          if (e.itens.reviver) { e.itens.reviver--; e.time.forEach((m) => m.vida <= 0 && (m.vida = Math.ceil(vidaMax(m) * 0.5))); continue; }
          return false;
        }
        const m = vivosAgora.reduce((a, b) => (melhorEfeito(b.id, x.id) > melhorEfeito(a.id, x.id) ? b : a));
        const rod = simularLuta(e, m, inimigo, chefe, treinador);
        const [meu, dele] = rod[rod.length - 1];
        m.vida = meu; inimigo.vida = dele;
        if (dele <= 0) { e.derrotados++; ganharXp(e, m, x, chefe); }
      }
      return true;
    }
    const viu = quemVe(e, i);
    if (viu) {
      const caminho = caminhoAte(viu, i);
      if (caminho.length) viu.pos = caminho[caminho.length - 1];
      if (!lutarCom(viu)) { contagem.derrotasPraTreinador++; return e.andar; }
    }
    if (c.t === "grama" && c.selvagem) {
      if (!luta(c.selvagem, false)) return e.andar;
      const x = c.selvagem; c.t = "vazio"; delete c.selvagem;
      if (sorte(e) < 0.45) {
        const novo: Mon = { id: x.id, nivel: x.nivel, xp: 0, vida: 0, meu: true }; novo.vida = Math.ceil(vidaMax(novo) * 0.6);
        if (e.time.length < maxTime(e)) e.time.push(novo);
        else { const k = e.time.reduce((a, m, j) => (m.nivel < e.time[a].nivel ? j : a), 0); if (novo.nivel > e.time[k].nivel) e.time[k] = novo; }
      }
    } else if (c.t === "escada") {
      if (c.chefe) {
        if (!luta(c.chefe, true)) return e.andar;
        delete c.chefe; e.chefes++; e.time.forEach((t) => { t.nivel++; t.vida = Math.max(t.vida, Math.ceil(vidaMax(t) * 0.5)); }); e.itens.reviver++;
      }
      if (saudavel || e.energia < 8 || true) {
        if (e.andar >= ultimoAndar(e)) return 11;
        if (e.andar >= 60) return e.andar;
        descerPara(e, e.andar + 1);
        visitadas.clear();
      }
    } else if (c.t === "bau") {
      c.t = "vazio";
      const p = pesos<"pocao" | "fruta" | "reviver" | "treino">(e, [["pocao", 38], ["fruta", 30], ["reviver", 12], ["treino", 20]]);
      if (p === "treino") subirTime(e); else e.itens[p]++;
    } else if (c.t === "pocao") { e.itens.pocao++; c.t = "vazio"; }
    else if (c.t === "fruta") { e.itens.fruta++; c.t = "vazio"; }
    else if (c.t === "armadilha") { vivos(e).forEach((m) => (m.vida = Math.max(1, m.vida - Math.ceil(vidaMax(m) * 0.2)))); c.t = "vazio"; }
    else if (c.t === "fonte") { vivos(e).forEach((m) => (m.vida = vidaMax(m))); c.t = "vazio"; }
    void ehChefe;
  }
  return e.andar;
}

it("a masmorra é vencível, mas não fácil, e o Abismo vai fundo", () => {
  const sementes = Array.from({ length: 200 }, (_, k) => 1000 + k * 7919);
  const livre = sementes.map((x) => jogar(x, "livre"));
  const conquistas = livre.filter((a) => a === 11).length / livre.length;
  const mediana = [...livre].sort((a, b) => a - b)[livre.length / 2];
  // Conquistar os 10 andares é raro pro jogador automático (uma pessoa pensa melhor)
  expect(conquistas).toBeGreaterThan(0.04);
  expect(conquistas).toBeLessThan(0.25);
  expect(mediana).toBeGreaterThanOrEqual(3);
  expect(mediana).toBeLessThanOrEqual(6);
  // O andar 2 ficou mais difícil, mas não é um muro
  expect(livre.filter((a) => a <= 2).length / livre.length).toBeLessThan(0.45);
  // Os treinadores aparecem, quase sempre são vencidos, e às vezes derrubam
  expect(contagem.vencidos).toBeGreaterThan(200);
  expect(contagem.derrotasPraTreinador / (contagem.vencidos + contagem.derrotasPraTreinador)).toBeLessThan(0.15);
  const abismo = sementes.map((x) => jogar(x, "infinito"));
  expect(Math.max(...abismo)).toBeGreaterThanOrEqual(20);
});
