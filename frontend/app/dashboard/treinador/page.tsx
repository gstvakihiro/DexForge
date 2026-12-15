import type { Metadata } from "next";
import EditarTreinador from "./editar";

export const metadata: Metadata = {
  title: "Seu nome de treinador · DexForge",
};

export default function EditarTreinadorPage() {
  return <EditarTreinador />;
}
