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
