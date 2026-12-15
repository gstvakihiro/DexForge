import type { Metadata } from "next";
import PerfilDoTreinador from "./perfil";

export async function generateMetadata({ params }: { params: Promise<{ nome: string }> }): Promise<Metadata> {
  const { nome } = await params;
  const limpo = decodeURIComponent(nome).toLowerCase();
  const titulo = `@${limpo} · DexForge`;
  const descricao = `Perfil de treinador de @${limpo} no DexForge: nível, conquistas, time favorito e o placar do dia.`;
  return { title: titulo, description: descricao, openGraph: { title: titulo, description: descricao } };
}

export default async function TreinadorPage({ params }: { params: Promise<{ nome: string }> }) {
  const { nome } = await params;
  return <PerfilDoTreinador nome={decodeURIComponent(nome).toLowerCase()} />;
}
