/**
 * Funções utilitárias de autenticação.
 *
 * Por enquanto guardamos os tokens no localStorage — simples e suficiente
 * pra validar o fluxo. Numa fase futura, o ideal é mover o refresh_token
 * pra um cookie httpOnly (mais seguro contra ataques XSS).
 */

const ACCESS_TOKEN_KEY = "dexforge_access_token";
const REFRESH_TOKEN_KEY = "dexforge_refresh_token";

export function saveTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function isLoggedIn(): boolean {
  return getAccessToken() !== null;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export interface CurrentUser {
  id: string;
  email: string;
  nome: string;
  avatar_url: string | null;
  created_at: string;
}

/**
 * Busca os dados do usuário logado, usando o token salvo.
 * Devolve null se não estiver logado ou se o token for inválido.
 */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  if (!getAccessToken()) return null;

  const response = await authFetch("/auth/me");
  if (!response.ok) return null;

  return response.json();
}

// Se várias requisições receberem 401 ao mesmo tempo, todas esperam
// o MESMO refresh, em vez de cada uma disparar o seu.
let refreshEmAndamento: Promise<boolean> | null = null;

async function renovarTokens(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!response.ok) return false;

  const data = await response.json();
  saveTokens(data.access_token, data.refresh_token);
  return true;
}

/**
 * fetch() autenticado: adiciona o header Authorization e, se o access_token
 * tiver expirado (401), renova com o refresh_token e tenta mais uma vez.
 * Se nem o refresh funcionar, limpa os tokens (sessão encerrada).
 */
export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const comToken = (): RequestInit => ({
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${getAccessToken() ?? ""}` },
  });

  let response = await fetch(`${API_URL}${path}`, comToken());
  if (response.status !== 401) return response;

  refreshEmAndamento ??= renovarTokens().finally(() => {
    refreshEmAndamento = null;
  });
  const renovou = await refreshEmAndamento;

  if (!renovou) {
    clearTokens();
    return response;
  }

  response = await fetch(`${API_URL}${path}`, comToken());
  if (response.status === 401) clearTokens();
  return response;
}

/**
 * Monta a URL que inicia o login com Google (redireciona pro backend).
 */
export function getGoogleLoginUrl(): string {
  return `${API_URL}/auth/google/login`;
}
