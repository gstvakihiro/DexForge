"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import MarcadoresColecao from "@/components/marcadores-colecao";
import PokemonCard from "@/components/pokemon-card";
import RandomPokemonButton from "@/components/random-pokemon-button";
import {
  searchPokemon,
  POKEMON_TYPES,
  GENERATIONS,
  getJogos,
  nomeDoTipo,
  type Jogo,
  type PokemonSummary,
} from "@/lib/pokemon";
import { getColecao, type Marcacao } from "@/lib/colecao";
import { useLogado } from "@/lib/use-logado";

const PAGE_SIZE = 24;
const MENSAGEM_ERRO = "A busca falhou. Confira sua conexão e tente de novo.";

interface Pagina {
  chave: string;
  resultados: PokemonSummary[];
  total: number;
}

const campo =
  "rounded-xl border-2 border-tinta/15 bg-painel px-4 py-2.5 text-[15px] text-tinta focus:outline-none focus-visible:border-lente";

const CHAVE_ROLAGEM = "dexforge:rolagem-busca";

function Pokedex() {
  const router = useRouter();
  const params = useSearchParams();

  // A URL guarda a busca: filtros e quantos Pokémon já foram carregados.
  // Assim, ao voltar de uma ficha, a busca reaparece igual (e dá pra compartilhar o link).
  const nomeUrl = params.get("nome") ?? "";
  const tipo = params.get("tipo") ?? "";
  const geracao = params.get("geracao") ?? "";
  const jogo = params.get("jogo") ?? "";
  const mostrarUrl = Math.min(100, Math.max(PAGE_SIZE, Number(params.get("mostrar")) || PAGE_SIZE));

  const [nomeInput, setNomeInput] = useState(nomeUrl);
  // Se a URL mudar por fora (ex: clicar em "Pokédex" no menu limpa a busca),
  // o campo de texto acompanha. Ajuste durante a renderização, como o React recomenda.
  const [nomeUrlAnterior, setNomeUrlAnterior] = useState(nomeUrl);
  if (nomeUrl !== nomeUrlAnterior) {
    setNomeUrlAnterior(nomeUrl);
    if (nomeUrl !== nomeInput.trim().toLowerCase()) setNomeInput(nomeUrl);
  }
  // Valores da primeira carga: se a URL pedia 48, a primeira busca já traz 48
  const [limiteInicial] = useState(mostrarUrl);

  // Resultado da última busca, marcado com a "chave" dos filtros que o geraram.
  // Assim o loading é derivado (chave atual != chave do resultado), sem
  // precisar de setState síncrono dentro de useEffect.
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [erro, setErro] = useState<{ chave: string; mensagem: string } | null>(null);
  const [carregandoMais, setCarregandoMais] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Limpa o timer do debounce se a página for desmontada
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function atualizarUrl(mudancas: Record<string, string | number | null>) {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(mudancas)) {
      if (v === null || v === "" || (k === "mostrar" && v === PAGE_SIZE)) q.delete(k);
      else q.set(k, String(v));
    }
    const texto = q.toString();
    router.replace(texto ? `/pokemon?${texto}` : "/pokemon", { scroll: false });
  }

  // Lista de jogos pro filtro (carrega uma vez; se falhar, o filtro só não aparece)
  const [listaJogos, setListaJogos] = useState<Jogo[]>([]);
  useEffect(() => {
    let cancelado = false;
    getJogos()
      .then((lista) => {
        if (!cancelado) setListaJogos(lista);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, []);
  const nomeDoJogo = listaJogos.find((j) => j.slug === jogo)?.nome;

  // Logado: marca nos cards quem já foi capturado (e os favoritos), sem precisar abrir a ficha
  const logado = useLogado();
  const [marcacoes, setMarcacoes] = useState<Map<number, Marcacao> | null>(null);
  useEffect(() => {
    if (!logado) return;
    let cancelado = false;
    getColecao("todos")
      .then((dados) => {
        if (!cancelado) setMarcacoes(new Map(dados.itens.map((m) => [m.pokemon_id, m])));
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [logado]);

  // Trocar um filtro recomeça a lista do início
  function mudarFiltro(campo: "nome" | "tipo" | "geracao" | "jogo", valor: string) {
    atualizarUrl({ [campo]: valor, mostrar: null });
  }

  // Debounce direto no onChange: só atualiza o filtro de nome 400ms depois
  // que a pessoa parar de digitar, pra não disparar uma requisição a cada letra.
  function handleNomeChange(valor: string) {
    setNomeInput(valor);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => mudarFiltro("nome", valor.trim().toLowerCase()), 400);
  }

  const chave = JSON.stringify({ nome: nomeUrl, tipo, geracao, jogo });
  const [chaveInicial] = useState(chave);

  // Busca a primeira página sempre que os filtros mudam. Os setState só
  // acontecem dentro do callback da Promise (assíncrono), o que o React permite.
  useEffect(() => {
    let cancelado = false;
    searchPokemon({
      nome: nomeUrl || undefined,
      tipo: tipo || undefined,
      geracao: geracao || undefined,
      jogo: jogo || undefined,
      limit: chave === chaveInicial ? limiteInicial : PAGE_SIZE,
      offset: 0,
    })
      .then((data) => {
        if (!cancelado) {
          setPagina({ chave, resultados: data.resultados, total: data.total });
        }
      })
      .catch(() => {
        if (!cancelado) setErro({ chave, mensagem: MENSAGEM_ERRO });
      });
    return () => {
      cancelado = true;
    };
  }, [chave, chaveInicial, limiteInicial, nomeUrl, tipo, geracao, jogo]);

  const erroAtual = erro?.chave === chave ? erro.mensagem : null;
  const paginaAtual = pagina?.chave === chave ? pagina : null;
  const resultados = paginaAtual?.resultados ?? [];
  const total = paginaAtual?.total ?? 0;
  const loading = (!paginaAtual && !erroAtual) || carregandoMais;

  // Voltando de uma ficha: devolve a rolagem pra onde a pessoa estava
  useEffect(() => {
    if (!paginaAtual) return;
    let salvo: { busca: string; y: number } | null = null;
    try {
      salvo = JSON.parse(sessionStorage.getItem(CHAVE_ROLAGEM) ?? "null");
      sessionStorage.removeItem(CHAVE_ROLAGEM);
    } catch {
      return;
    }
    if (salvo && salvo.busca === window.location.search) {
      const y = salvo.y;
      requestAnimationFrame(() => window.scrollTo({ top: y }));
    }
  }, [paginaAtual]);

  function lembrarRolagem() {
    try {
      sessionStorage.setItem(
        CHAVE_ROLAGEM,
        JSON.stringify({ busca: window.location.search, y: window.scrollY })
      );
    } catch {
      // sem sessionStorage (navegação privada restrita): só não restaura a rolagem
    }
  }

  async function carregarMais() {
    if (!paginaAtual) return;
    setCarregandoMais(true);
    try {
      const data = await searchPokemon({
        nome: nomeUrl || undefined,
        tipo: tipo || undefined,
        geracao: geracao || undefined,
        jogo: jogo || undefined,
        limit: PAGE_SIZE,
        offset: paginaAtual.resultados.length,
      });
      setPagina((prev) =>
        prev && prev.chave === chave
          ? { ...prev, resultados: [...prev.resultados, ...data.resultados], total: data.total }
          : prev
      );
      // Guarda na URL quantos já estão na tela (até 100, o máximo de uma busca)
      atualizarUrl({ mostrar: Math.min(100, paginaAtual.resultados.length + data.resultados.length) });
    } catch {
      setErro({ chave, mensagem: MENSAGEM_ERRO });
    } finally {
      setCarregandoMais(false);
    }
  }

  const temMais = resultados.length < total;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight text-tinta">Pokédex</h1>
          <p className="mt-1 text-tinta-suave" aria-live="polite">
            {paginaAtual
              ? jogo && !nomeUrl && !tipo && !geracao
                ? `${total} Pokémon em ${nomeDoJogo ?? "este jogo"}`
                : `${total} Pokémon ${nomeUrl || tipo || geracao || jogo ? "encontrados" : "registrados"}`
              : "Carregando registros…"}
          </p>
        </div>
        <RandomPokemonButton />
      </header>

      <div className="mb-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
        <label className="sr-only" htmlFor="filtro-nome">Buscar por nome</label>
        <input
          id="filtro-nome"
          type="search"
          placeholder="Buscar por nome"
          value={nomeInput}
          onChange={(e) => handleNomeChange(e.target.value)}
          className={`${campo} placeholder:text-tinta-suave/70`}
        />
        <label className="sr-only" htmlFor="filtro-tipo">Tipo</label>
        <select id="filtro-tipo" value={tipo} onChange={(e) => mudarFiltro("tipo", e.target.value)} className={campo}>
          <option value="">Todos os tipos</option>
          {POKEMON_TYPES.map((t) => (
            <option key={t} value={t}>
              {nomeDoTipo(t)}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="filtro-jogo">Jogo</label>
        <select id="filtro-jogo" value={jogo} onChange={(e) => mudarFiltro("jogo", e.target.value)} className={campo}>
          <option value="">Todos os jogos</option>
          {listaJogos.map((j) => (
            <option key={j.slug} value={j.slug}>
              {j.nome}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="filtro-geracao">Geração</label>
        <select id="filtro-geracao" value={geracao} onChange={(e) => mudarFiltro("geracao", e.target.value)} className={campo}>
          <option value="">Todas as gerações</option>
          {GENERATIONS.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
      </div>

      {erroAtual && (
        <p role="alert" className="mb-6 rounded-xl bg-casco/10 px-4 py-3 text-center text-sm text-alerta">
          {erroAtual}
        </p>
      )}

      {!loading && !erroAtual && resultados.length === 0 && (
        <div className="py-16 text-center">
          <p className="font-display text-xl font-semibold text-tinta">Nenhum Pokémon com esses filtros</p>
          <p className="mt-1 text-sm text-tinta-suave">Tente outro nome ou limpe o tipo e a geração.</p>
        </div>
      )}

      <div onClickCapture={lembrarRolagem} className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {resultados.map((p) => (
          <PokemonCard
            key={p.id}
            id={p.id}
            nome={p.nome}
            spriteUrl={p.sprite_url}
            tipos={p.tipos}
            marcadores={
              logado && marcacoes ? (
                <MarcadoresColecao favorito={marcacoes.get(p.id)?.favorito} capturado={marcacoes.get(p.id)?.capturado} />
              ) : undefined
            }
            rotuloNumero={
              p.numero_regional
                ? `${p.pokedex_regional} Nº ${String(p.numero_regional).padStart(3, "0")}`
                : undefined
            }
          />
        ))}
        {loading &&
          Array.from({ length: 8 }).map((_, i) => (
            <div key={`esqueleto-${i}`} className="aspect-[4/5] animate-pulse rounded-2xl bg-tela-funda" />
          ))}
      </div>

      {!loading && temMais && (
        <div className="mt-10 flex justify-center">
          <button
            onClick={carregarMais}
            className="rounded-xl bg-contraste px-6 py-3 font-display font-semibold text-contraste-texto shadow-[0_4px_0_0_#000] transition-transform active:translate-y-1 active:shadow-none"
          >
            Mostrar mais {Math.min(PAGE_SIZE, total - resultados.length)}
          </button>
        </div>
      )}
    </div>
  );
}

export default function PokedexPage() {
  return (
    <Suspense fallback={null}>
      <Pokedex />
    </Suspense>
  );
}
