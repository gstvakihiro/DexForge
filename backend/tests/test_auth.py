"""Tokens JWT: acesso, renovação e rejeição de tokens inválidos."""

from datetime import timedelta

from app.core.security import _create_token, create_access_token, create_refresh_token


def test_me_com_token_valido(client, auth, usuario):
    r = client.get("/auth/me", headers=auth)
    assert r.status_code == 200 and r.json()["email"] == usuario.email


def test_me_rejeita_token_invalido_ou_expirado(client, usuario):
    assert client.get("/auth/me", headers={"Authorization": "Bearer lixo"}).status_code == 401
    expirado = _create_token({"sub": str(usuario.id), "type": "access"}, timedelta(minutes=-1))
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {expirado}"}).status_code == 401


def test_refresh_token_nao_serve_como_access(client, usuario):
    token = create_refresh_token(str(usuario.id))
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_renovar_tokens(client, usuario):
    r = client.post("/auth/refresh", json={"refresh_token": create_refresh_token(str(usuario.id))})
    assert r.status_code == 200
    novo = r.json()["access_token"]
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {novo}"}).status_code == 200


def test_renovar_rejeita_access_token(client, usuario):
    r = client.post("/auth/refresh", json={"refresh_token": create_access_token(str(usuario.id))})
    assert r.status_code == 401


# ---- Sessão em cookies e login com Google ----

from unittest.mock import patch  # noqa: E402
from urllib.parse import parse_qs, urlparse  # noqa: E402

import httpx  # noqa: E402

from app.core.cookies import COOKIE_ACCESS, COOKIE_OAUTH_STATE, COOKIE_REFRESH, COOKIE_SESSAO  # noqa: E402


def _iniciar_login(client):
    r = client.get("/auth/google/login", follow_redirects=False)
    assert r.status_code == 307
    params = parse_qs(urlparse(r.headers["location"]).query)
    return params["state"][0]


def _google_falso(sub="google-123"):
    """Simula as duas chamadas ao Google (trocar code e buscar o perfil)."""
    token = httpx.Response(200, json={"access_token": "token-do-google"})
    perfil = httpx.Response(200, json={"sub": sub, "email": "ash@pallet.com", "name": "Ash", "picture": None})
    return patch("app.routers.auth.httpx.post", return_value=token), patch("app.routers.auth.httpx.get", return_value=perfil)


def test_login_manda_state_e_guarda_em_cookie(client):
    state = _iniciar_login(client)
    assert len(state) > 20
    assert client.cookies.get(COOKIE_OAUTH_STATE) == state


def test_callback_abre_sessao_em_cookies_sem_tokens_na_url(client):
    state = _iniciar_login(client)
    p1, p2 = _google_falso()
    with p1, p2:
        r = client.get("/auth/google/callback", params={"code": "abc", "state": state}, follow_redirects=False)
    assert r.status_code == 307
    assert r.headers["location"] == "http://localhost:3000/dashboard"  # sem token na URL

    cabecalhos = r.headers.get_list("set-cookie")
    access = next(c for c in cabecalhos if c.startswith(f"{COOKIE_ACCESS}="))
    assert "HttpOnly" in access and "SameSite=lax" in access
    sessao = next(c for c in cabecalhos if c.startswith(f"{COOKIE_SESSAO}="))
    assert "HttpOnly" not in sessao  # o frontend precisa ler esse

    # Com os cookies, o /auth/me funciona sem header nenhum
    me = client.get("/auth/me")
    assert me.status_code == 200 and me.json()["email"] == "ash@pallet.com"


def test_callback_recusa_state_errado_ou_ausente(client):
    _iniciar_login(client)
    p1, p2 = _google_falso()
    with p1, p2:
        assert client.get("/auth/google/callback", params={"code": "abc", "state": "forjado"}).status_code == 400
        client.cookies.clear()
        assert client.get("/auth/google/callback", params={"code": "abc", "state": "qualquer"}).status_code == 400


def test_cancelar_no_google_volta_pra_home(client):
    r = client.get("/auth/google/callback", params={"error": "access_denied"}, follow_redirects=False)
    assert r.headers["location"] == "http://localhost:3000/?login=cancelado"


def test_login_de_novo_nao_duplica_usuario(client, db):
    from app.models.user import User

    for _ in range(2):
        state = _iniciar_login(client)
        p1, p2 = _google_falso()
        with p1, p2:
            client.get("/auth/google/callback", params={"code": "abc", "state": state}, follow_redirects=False)
    assert db.query(User).filter(User.provider_id == "google-123").count() == 1


def test_renovar_pelo_cookie(client, usuario):
    client.cookies.set(COOKIE_REFRESH, create_refresh_token(str(usuario.id)))
    r = client.post("/auth/refresh")
    assert r.status_code == 200
    assert any(c.startswith(f"{COOKIE_ACCESS}=") for c in r.headers.get_list("set-cookie"))
    assert client.get("/auth/me").status_code == 200


def test_renovacao_falha_apaga_os_cookies(client):
    client.cookies.set(COOKIE_REFRESH, "lixo")
    r = client.post("/auth/refresh")
    assert r.status_code == 401
    assert any(c.startswith(f"{COOKIE_SESSAO}=") and "Max-Age=0" in c for c in r.headers.get_list("set-cookie"))


def test_logout_apaga_os_cookies(client):
    r = client.post("/auth/logout")
    assert r.status_code == 204
    apagados = {c.split("=")[0] for c in r.headers.get_list("set-cookie") if "Max-Age=0" in c}
    assert apagados == {COOKIE_ACCESS, COOKIE_REFRESH, COOKIE_SESSAO}


def test_sessao_completa_ate_o_logout(client):
    """Login pelo Google, uso da API pelo cookie e logout, como no navegador."""
    state = _iniciar_login(client)
    p1, p2 = _google_falso()
    with p1, p2:
        client.get("/auth/google/callback", params={"code": "abc", "state": state}, follow_redirects=False)
    assert client.put("/me/pokemon/6", json={"favorito": True}).status_code == 200
    client.post("/auth/logout")
    assert client.get("/auth/me").status_code == 401
