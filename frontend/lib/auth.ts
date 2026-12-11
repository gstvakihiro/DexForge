/**
 * Sessão do usuário.
 *
 * Os tokens ficam em cookies httpOnly criados pelo backend: o JavaScript da
 * página nunca vê os tokens, então um script malicioso não consegue roubá-los.
 * O navegador manda os cookies sozinho em cada chamada para /api/...
 *
 * Todas as chamadas vão para /api no próprio domínio do site; o Next.js
 * repassa para o backend (ver "rewrites" no next.config.ts). Assim os cookies
 * são do próprio site e funcionam em qualquer navegador.
 */

export const API = "/api";

/** Evento disparado quando a pessoa entra ou sai, pra a interface se atualizar. */
export const EVENTO_SESSAO = "dexforge:sessao";

function avisarMudancaDeSessao() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_SESSAO));
}

/**
 * Diz se há sessão aberta. Lê o cookie "dexforge_sessao", que só contém "1"
 * e serve de sinal pra interface (os tokens em si não são legíveis daqui).
 */
export function isLoggedIn(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").includes("dexforge_sessao=1");
}

// Limpa os tokens da versão antiga (que ficavam no localStorage)
if (typeof window !== "undefined") {
  try {
    localStorage.removeItem("dexforge_access_token");
    localStorage.removeItem("dexforge_refresh_token");
  } catch {
    // navegação privada pode bloquear o localStorage: nada a fazer
  }
}

export interface CurrentUser {
  id: string;
  email: string;
  nome: string;
  avatar_url: string | null;
  created_at: string;
}

/**
 * Busca os dados do usuário logado.
 * Devolve null se não estiver logado ou se a sessão tiver expirado.
 */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  if (!isLoggedIn()) return null;
  const response = await authFetch("/auth/me");
  if (!response.ok) return null;
  return response.json();
}

// Se várias requisições receberem 401 ao mesmo tempo, todas esperam
// o MESMO refresh, em vez de cada uma disparar o seu.
let refreshEmAndamento: Promise<boolean> | null = null;

async function renovarSessao(): Promise<boolean> {
  const response = await fetch(`${API}/auth/refresh`, { method: "POST" });
  if (!response.ok) avisarMudancaDeSessao(); // o backend apagou os cookies
  return response.ok;
}

/**
 * fetch() para rotas que exigem login. Se o access token tiver expirado (401),
 * renova a sessão pelo refresh token (também em cookie) e tenta mais uma vez.
 */
export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  let response = await fetch(`${API}${path}`, init);
  if (response.status !== 401) return response;

  refreshEmAndamento ??= renovarSessao().finally(() => {
    refreshEmAndamento = null;
  });
  if (!(await refreshEmAndamento)) return response;

  response = await fetch(`${API}${path}`, init);
  return response;
}

/** Encerra a sessão no backend (que apaga os cookies). */
export async function sair(): Promise<void> {
  try {
    await fetch(`${API}/auth/logout`, { method: "POST" });
  } finally {
    avisarMudancaDeSessao();
  }
}

/** URL que inicia o login com Google (o backend redireciona pro Google). */
export function getGoogleLoginUrl(): string {
  return `${API}/auth/google/login`;
}
