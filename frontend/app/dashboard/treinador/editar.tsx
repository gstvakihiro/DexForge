"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NaoAutenticadoError } from "@/lib/colecao";
import { listarTimes, type Team } from "@/lib/teams";
import {
  normalizarNome,
  obterTreinador,
  problemaNoNome,
  salvarTreinador,
  verificarNome,
  type Treinador,
} from "@/lib/treinador";

type Checagem = { status: "vazio" } | { status: "checando" } | { status: "ok" } | { status: "problema"; motivo: string };

export default function EditarTreinador() {
  const router = useRouter();
  const [inicial, setInicial] = useState<{ treinador: Treinador; times: Team[] } | null>(null);
  const [erroAoCarregar, setErroAoCarregar] = useState(false);
  const [texto, setTexto] = useState("");
  const [publico, setPublico] = useState(true);
  const [time, setTime] = useState<string>("");
  const [checagem, setChecagem] = useState<Checagem>({ status: "vazio" });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelado = false;
    Promise.all([obterTreinador(), listarTimes()])
      .then(([treinador, times]) => {
        if (cancelado) return;
        setInicial({ treinador, times });
        setTexto(treinador.nome ?? "");
        // Quem ainda não tem nome começa com o perfil ligado (escolher um nome é querer aparecer)
        setPublico(treinador.nome ? treinador.perfil_publico : true);
        setTime(treinador.time_favorito_id ?? "");
        if (treinador.nome) setChecagem({ status: "ok" });
      })
      .catch((e) => {
        if (cancelado) return;
        if (e instanceof NaoAutenticadoError) router.replace("/");
        else setErroAoCarregar(true);
      });
    return () => {
      cancelado = true;
    };
  }, [router]);

  function mudarNome(valor: string) {
    setTexto(valor);
    setErro(null);
    if (espera.current) clearTimeout(espera.current);
    const nome = normalizarNome(valor);
    if (!nome) return setChecagem({ status: "vazio" });
    const problema = problemaNoNome(nome);
    if (problema) return setChecagem({ status: "problema", motivo: problema });
    setChecagem({ status: "checando" });
    espera.current = setTimeout(() => {
      verificarNome(nome)
        .then((d) => {
          if (normalizarNome(valor) !== d.nome) return;
          setChecagem(d.disponivel ? { status: "ok" } : { status: "problema", motivo: d.motivo ?? "Indisponível" });
        })
        .catch(() => setChecagem({ status: "vazio" }));
    }, 400);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const nome = normalizarNome(texto);
    setSalvando(true);
    setErro(null);
    try {
      const salvo = await salvarTreinador({ nome, perfil_publico: publico, time_favorito_id: time || null });
      router.push(salvo.perfil_publico ? `/treinador/${salvo.nome}` : "/dashboard");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu pra salvar agora.");
      setSalvando(false);
    }
  }

  if (erroAoCarregar) {
    return <p className="py-20 text-center text-tinta-suave">Não deu pra carregar agora. Tenta de novo em instantes.</p>;
  }
  if (!inicial) {
    return (
      <div className="mx-auto flex max-w-xl animate-pulse flex-col gap-4">
        <div className="h-12 w-64 rounded-xl bg-painel" />
        <div className="h-14 rounded-xl bg-painel" />
        <div className="h-20 rounded-xl bg-painel" />
      </div>
    );
  }

  const nomeNormalizado = normalizarNome(texto);
  const podeSalvar = checagem.status === "ok" && !salvando;

  return (
    <form onSubmit={salvar} className="mx-auto flex max-w-xl flex-col gap-5">
      <Link href={inicial.treinador.nome ? `/treinador/${inicial.treinador.nome}` : "/dashboard"} className="text-sm text-tinta-suave hover:text-tinta">
        ‹ {inicial.treinador.nome ? "Perfil" : "Painel"}
      </Link>
      <header>
        <h1 className="font-display text-4xl font-bold tracking-tight text-tinta">Seu nome de treinador</h1>
        <p className="mt-1 text-tinta-suave">
          É como os amigos te acham e como você aparece no placar. Seu nome real e seu e-mail nunca aparecem.
        </p>
      </header>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="nome" className="text-sm font-semibold text-tinta">
          Nome
        </label>
        <div
          className={`flex items-center gap-1 rounded-xl border-2 bg-painel px-3 ${
            checagem.status === "ok" ? "border-emerald-500" : checagem.status === "problema" ? "border-alerta" : "border-tinta/15"
          } focus-within:ring-2 focus-within:ring-lente/40`}
        >
          <span className="text-lg text-tinta-suave">@</span>
          <input
            id="nome"
            value={texto}
            onChange={(e) => mudarNome(e.target.value)}
            maxLength={21}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            aria-describedby="nome-ajuda"
            className="min-w-0 flex-1 bg-transparent py-3 text-lg text-tinta outline-none focus-visible:outline-none"
          />
          <span className="shrink-0 text-sm" aria-live="polite">
            {checagem.status === "ok" && <span className="text-emerald-600 dark:text-emerald-400">✓ disponível</span>}
            {checagem.status === "checando" && <span className="text-tinta-suave">verificando…</span>}
          </span>
        </div>
        <p id="nome-ajuda" className={`text-xs ${checagem.status === "problema" ? "text-alerta" : "text-tinta-suave"}`}>
          {checagem.status === "problema"
            ? checagem.motivo
            : nomeNormalizado && nomeNormalizado !== texto.trim().replace(/^@/, "")
              ? `Vai ficar @${nomeNormalizado}`
              : "De 3 a 20 caracteres: letras sem acento, números, ponto e _."}
        </p>
      </div>

      <label className="flex cursor-pointer items-center gap-4 rounded-2xl bg-painel p-4">
        <span className="flex-1">
          <span className="block font-semibold text-tinta">Perfil público</span>
          <span className="block text-sm text-tinta-suave">
            Aparecer no placar e ter uma página com nível, conquistas e time favorito. Desligado, só você se vê.
          </span>
        </span>
        <input type="checkbox" checked={publico} onChange={(e) => setPublico(e.target.checked)} className="peer sr-only" />
        <span
          aria-hidden
          className="relative h-7 w-12 shrink-0 rounded-full bg-tinta/20 transition-colors after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-emerald-500 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-lente"
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="time" className="text-sm font-semibold text-tinta">
          Time favorito
        </label>
        <select
          id="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="rounded-xl border-2 border-tinta/15 bg-painel px-3 py-3 text-tinta"
        >
          <option value="">{inicial.times.length ? "O último time que você mexeu" : "Você ainda não montou times"}</option>
          {inicial.times.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nome} ({t.membros.length})
            </option>
          ))}
        </select>
      </div>

      {erro && (
        <p className="text-sm text-alerta" role="alert">
          {erro}
        </p>
      )}

      <button
        disabled={!podeSalvar}
        className="rounded-xl bg-casco py-3 font-display text-lg font-semibold text-white shadow-[0_4px_0_0_var(--color-casco-escuro)] disabled:opacity-50"
      >
        {salvando ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
