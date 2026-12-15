"""
Endpoints de autenticação via Google OAuth.

Fluxo completo:
1. Frontend manda o navegador pra GET /auth/google/login
2. Geramos um "state" aleatório (guardado num cookie) e redirecionamos pro Google
3. Usuário confirma login/permissões no Google
4. Google redireciona de volta pra GET /auth/google/callback com um "code" e o "state"
5. Conferimos se o "state" é o mesmo do cookie (impede login forjado / CSRF)
6. Trocamos o "code" por um access_token do Google e pegamos email/nome/foto
7. Criamos ou atualizamos o usuário no nosso banco
8. Gravamos nossos tokens em cookies protegidos e mandamos o usuário pro painel

Em produção, o frontend acessa a API pelo próprio domínio (/api/... na Vercel,
que repassa pro Railway). Por isso os cookies são "do site" e funcionam em
qualquer navegador.
"""

import secrets
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Body, Cookie, Depends, HTTPException, Response, status
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.cookies import (
    COOKIE_ACCESS,
    COOKIE_OAUTH_STATE,
    COOKIE_REFRESH,
    definir_sessao,
    definir_state_oauth,
    limpar_sessao,
)
from app.core.security import decode_token
from app.db.database import get_db
from app.models.user import User
from app.schemas.user import RefreshRequest, RefreshResponse, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"

# auto_error=False: o token pode vir no header OU no cookie
bearer_scheme = HTTPBearer(auto_error=False)


@router.get("/google/login")
def google_login():
    """Monta a URL de login do Google e redireciona o usuário pra lá."""
    state = secrets.token_urlsafe(32)
    params = {
        "client_id": settings.google_client_id,
        "redirect_uri": settings.google_redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "select_account",
        "state": state,
    }
    response = RedirectResponse(f"{GOOGLE_AUTH_URL}?{urlencode(params)}")
    definir_state_oauth(response, state)
    return response


@router.get("/google/callback")
def google_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    state_cookie: str | None = Cookie(None, alias=COOKIE_OAUTH_STATE),
    db: Session = Depends(get_db),
):
    """Recebe o retorno do Google, cria/atualiza o usuário e abre a sessão em cookies."""
    # Pessoa cancelou na tela do Google: volta pra home sem erro feio
    if error or not code:
        return RedirectResponse(f"{settings.frontend_url}/?login=cancelado")

    # O "state" tem que ser o mesmo que geramos no início deste login
    if not state or not state_cookie or not secrets.compare_digest(state, state_cookie):
        raise HTTPException(status_code=400, detail="Login inválido ou expirado. Tente entrar de novo.")

    # 1. Troca o "code" por um access_token do Google
    token_response = httpx.post(
        GOOGLE_TOKEN_URL,
        data={
            "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret,
            "code": code,
            "grant_type": "authorization_code",
            "redirect_uri": settings.google_redirect_uri,
        },
        timeout=10,
    )
    if token_response.status_code != 200:
        raise HTTPException(status_code=400, detail="Falha ao trocar code por token com o Google")

    google_access_token = token_response.json()["access_token"]

    # 2. Usa esse token pra pegar os dados do usuário
    userinfo_response = httpx.get(
        GOOGLE_USERINFO_URL,
        headers={"Authorization": f"Bearer {google_access_token}"},
        timeout=10,
    )
    if userinfo_response.status_code != 200:
        raise HTTPException(status_code=400, detail="Falha ao buscar dados do usuário no Google")

    google_user = userinfo_response.json()
    # google_user contém: sub (id único), email, name, picture

    # 3. Cria ou atualiza o usuário no nosso banco
    user = db.query(User).filter(User.provider_id == google_user["sub"]).first()

    if user is None:
        user = User(
            email=google_user["email"],
            nome=google_user["name"],
            avatar_url=google_user.get("picture"),
            provider="google",
            provider_id=google_user["sub"],
        )
        db.add(user)
    else:
        user.nome = google_user["name"]
        user.avatar_url = google_user.get("picture")

    db.commit()
    db.refresh(user)

    # 4. Abre a sessão (tokens em cookies protegidos) e manda pro painel
    response = RedirectResponse(f"{settings.frontend_url}/dashboard")
    definir_sessao(response, str(user.id))
    response.delete_cookie(COOKIE_OAUTH_STATE, path="/")
    return response


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    access_cookie: str | None = Cookie(None, alias=COOKIE_ACCESS),
    db: Session = Depends(get_db),
) -> User:
    """
    Dependency usada em qualquer endpoint que exige usuário autenticado.
    Aceita o token no cookie (navegador) ou no header "Authorization: Bearer"
    (útil pra testar a API pelo /docs ou por scripts).
    """
    token = credentials.credentials if credentials else access_cookie
    payload = decode_token(token) if token else None
    if payload is None or payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido ou expirado",
        )

    user = db.query(User).filter(User.id == payload["sub"]).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário não encontrado")

    return user


def get_usuario_opcional(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    access_cookie: str | None = Cookie(None, alias=COOKIE_ACCESS),
    db: Session = Depends(get_db),
) -> User | None:
    """Como get_current_user, mas devolve None pra quem não está logado (páginas públicas)."""
    token = credentials.credentials if credentials else access_cookie
    payload = decode_token(token) if token else None
    if payload is None or payload.get("type") != "access":
        return None
    return db.query(User).filter(User.id == payload["sub"]).first()


@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    """Dados do usuário logado."""
    return current_user


@router.post("/refresh", response_model=RefreshResponse)
def refresh_tokens(
    response: Response,
    dados: RefreshRequest | None = Body(None),
    refresh_cookie: str | None = Cookie(None, alias=COOKIE_REFRESH),
    db: Session = Depends(get_db),
):
    """
    Troca um refresh token válido por um par novo de tokens.
    O frontend chama isso sozinho quando o access token expira (15 min).
    O refresh token vem do cookie; o corpo JSON continua aceito pra clientes de API.
    """
    token = (dados.refresh_token if dados else None) or refresh_cookie
    payload = decode_token(token) if token else None
    user = None
    if payload is not None and payload.get("type") == "refresh":
        user = db.query(User).filter(User.id == payload["sub"]).first()

    if user is None:
        # Sessão acabou: apaga os cookies pra o frontend mostrar "Entrar" de novo
        erro = Response(status_code=status.HTTP_401_UNAUTHORIZED)
        limpar_sessao(erro)
        return erro

    access, refresh = definir_sessao(response, str(user.id))
    return RefreshResponse(access_token=access, refresh_token=refresh)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout():
    """Encerra a sessão apagando os cookies."""
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    limpar_sessao(response)
    return response
