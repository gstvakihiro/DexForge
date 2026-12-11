"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Endereço antigo do retorno do login. Hoje o backend já abre a sessão em
 * cookies e manda direto pro painel; esta página só cuida de links antigos.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard");
  }, [router]);
  return <p className="py-20 text-center text-tinta-suave">Abrindo seu painel…</p>;
}
