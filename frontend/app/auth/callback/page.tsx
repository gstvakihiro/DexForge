"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { saveTokens } from "@/lib/auth";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const accessToken = searchParams.get("access_token");
  const refreshToken = searchParams.get("refresh_token");
  const hasError = !accessToken || !refreshToken;

  useEffect(() => {
    if (hasError || !accessToken || !refreshToken) return;

    saveTokens(accessToken, refreshToken);
    router.replace("/dashboard");
  }, [hasError, accessToken, refreshToken, router]);

  if (hasError) {
    return (
      <p className="text-casco">
        Não recebemos os tokens esperados do servidor.
      </p>
    );
  }

  return <p className="text-tinta-suave">Finalizando login...</p>;
}

export default function AuthCallbackPage() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <Suspense
        fallback={<p className="text-tinta-suave">Carregando...</p>}
      >
        <AuthCallbackContent />
      </Suspense>
    </div>
  );
}