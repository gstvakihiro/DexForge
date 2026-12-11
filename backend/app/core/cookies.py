"""
Sessão em cookies protegidos.

Os tokens ficam em cookies httpOnly: o JavaScript da página não consegue lê-los,
então um script malicioso (XSS) não tem como roubar a sessão. O navegador envia
os cookies sozinho em cada requisição para a API.

- dexforge_access:  access token (curta duração), httpOnly
- dexforge_refresh: refresh token (longa duração), httpOnly
- dexforge_sessao:  só um "1", legível pelo frontend, pra saber se mostra
                    "Entrar" ou "Meu painel". Não dá acesso a nada.

SameSite=Lax: o navegador não manda esses cookies em requisições de outros
sites que alteram dados (POST/PUT/DELETE), o que protege contra CSRF.
"""

from fastapi import Response

from app.core.config import settings
from app.core.security import create_access_token, create_refresh_token

COOKIE_ACCESS = "dexforge_access"
COOKIE_REFRESH = "dexforge_refresh"
COOKIE_SESSAO = "dexforge_sessao"
COOKIE_OAUTH_STATE = "dexforge_oauth_state"


def _seguro() -> bool:
    # Em produção o site é HTTPS: os cookies só trafegam criptografados
    return settings.frontend_url.startswith("https://")


def definir_sessao(response: Response, user_id: str) -> tuple[str, str]:
    """Grava os cookies da sessão e devolve (access_token, refresh_token)."""
    access, refresh = create_access_token(user_id), create_refresh_token(user_id)
    duracao_access = settings.jwt_access_token_expire_minutes * 60
    duracao_refresh = settings.jwt_refresh_token_expire_days * 24 * 60 * 60
    comum = {"secure": _seguro(), "samesite": "lax", "path": "/"}

    response.set_cookie(COOKIE_ACCESS, access, max_age=duracao_access, httponly=True, **comum)
    response.set_cookie(COOKIE_REFRESH, refresh, max_age=duracao_refresh, httponly=True, **comum)
    response.set_cookie(COOKIE_SESSAO, "1", max_age=duracao_refresh, httponly=False, **comum)
    return access, refresh


def limpar_sessao(response: Response) -> None:
    for nome in (COOKIE_ACCESS, COOKIE_REFRESH, COOKIE_SESSAO):
        response.delete_cookie(nome, path="/", secure=_seguro(), samesite="lax")


def definir_state_oauth(response: Response, state: str) -> None:
    # Vale só durante o login (10 minutos)
    response.set_cookie(
        COOKIE_OAUTH_STATE, state, max_age=600, httponly=True, secure=_seguro(), samesite="lax", path="/"
    )
