"""Nome de treinador, perfil público, seguir e placar."""

from app.core.security import create_access_token
from app.routers.liga import hoje_na_liga
from app.services.treinador import normalizar, problema_no_nome
from tests.conftest import _criar_usuario


def _headers(user):
    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


def _treinador(client, db, nome, publico=True):
    user = _criar_usuario(db, nome=nome.title())
    h = _headers(user)
    r = client.put("/me/treinador", json={"nome": nome, "perfil_publico": publico}, headers=h)
    assert r.status_code == 200, r.text
    return user, h


def _dex(client, h, classico=None, sombra=None):
    dia = hoje_na_liga().isoformat()
    for modo, t in (("classico", classico), ("sombra", sombra)):
        if t:
            r = client.post("/me/dex-do-dia/acertos", json={"dia": dia, "modo": modo, "tentativas": t, "pokemon_id": 25}, headers=h)
            assert r.status_code == 201


def _liga(client, h, vitorias, rerolls):
    r = client.post(
        "/me/liga/resultados",
        json={"modo": "dia", "dia": hoje_na_liga().isoformat(), "vitorias": vitorias, "rerolls_usados": rerolls,
              "pokemon_ids": [1, 4, 7, 25, 133, 150]},
        headers=h,
    )
    assert r.status_code == 201, r.text


# ---------- regras do nome ----------


def test_regras_do_nome():
    assert normalizar("  @Gustavo ") == "gustavo"
    assert normalizar("joão") == "joao"
    assert problema_no_nome("gustavo") is None
    assert problema_no_nome("bia.poke") is None
    assert problema_no_nome("lu_shiny") is None
    assert problema_no_nome("ab") is not None
    assert problema_no_nome("a" * 21) is not None
    assert problema_no_nome(".bia") is not None
    assert problema_no_nome("bia.") is not None
    assert problema_no_nome("bia..poke") is not None
    assert problema_no_nome("bia poke") is not None
    assert problema_no_nome("admin") is not None
    assert problema_no_nome("p0rr4") is not None
    assert problema_no_nome("ash.merda") is not None


def test_escolher_nome(client, auth):
    r = client.get("/me/treinador", headers=auth)
    assert r.json() == {"nome": None, "perfil_publico": False, "time_favorito_id": None}

    r = client.put("/me/treinador", json={"nome": "@Gustavo", "perfil_publico": True}, headers=auth)
    assert r.status_code == 200
    assert r.json()["nome"] == "gustavo"
    assert r.json()["perfil_publico"] is True

    r = client.put("/me/treinador", json={"nome": "nome com espaço"}, headers=auth)
    assert r.status_code == 400


def test_nome_ja_tem_dono(client, db, auth, outro_auth):
    client.put("/me/treinador", json={"nome": "gustavo"}, headers=auth)
    r = client.put("/me/treinador", json={"nome": "GUSTAVO"}, headers=outro_auth)
    assert r.status_code == 409

    assert client.get("/treinadores/disponivel", params={"nome": "gustavo"}, headers=outro_auth).json()["disponivel"] is False
    # Pra quem já é o dono, o próprio nome aparece como disponível
    assert client.get("/treinadores/disponivel", params={"nome": "gustavo"}, headers=auth).json()["disponivel"] is True
    livre = client.get("/treinadores/disponivel", params={"nome": "outro.nome"}).json()
    assert livre == {"nome": "outro.nome", "disponivel": True, "motivo": None}
    ruim = client.get("/treinadores/disponivel", params={"nome": "x"}).json()
    assert ruim["disponivel"] is False and ruim["motivo"]


def test_time_favorito_precisa_ser_seu(client, auth, outro_auth):
    time = client.post("/me/teams", json={"nome": "Time do Gary"}, headers=outro_auth).json()
    r = client.put("/me/treinador", json={"nome": "gustavo", "time_favorito_id": time["id"]}, headers=auth)
    assert r.status_code == 400


# ---------- perfil ----------


def test_perfil_publico_e_privado(client, db):
    _, h = _treinador(client, db, "caiodex")
    _dex(client, h, classico=3, sombra=2)

    r = client.get("/treinadores/caiodex")
    assert r.status_code == 200
    p = r.json()
    assert p["nome"] == "caiodex"
    assert p["sequencia_dex"] == 1
    assert p["hoje"]["classico"] == 3 and p["hoje"]["sombra"] == 2
    assert p["sou_eu"] is False and p["meu_hoje"] is None
    assert "email" not in p

    client.put("/me/treinador", json={"nome": "caiodex", "perfil_publico": False}, headers=h)
    assert client.get("/treinadores/caiodex").status_code == 404
    assert client.get("/treinadores/ninguem").status_code == 404


def test_perfil_mostra_time_e_conquistas(client, db):
    _, h = _treinador(client, db, "bia.poke")
    time = client.post("/me/teams", json={"nome": "Favorito", "pokemon_ids": [25]}, headers=h).json()
    client.put("/me/treinador", json={"nome": "bia.poke", "time_favorito_id": time["id"]}, headers=h)
    client.post("/me/conquistas/verificar", headers=h)  # "Primeiro time" é desbloqueada

    p = client.get("/treinadores/bia.poke").json()
    assert p["time_favorito"] == "Favorito"
    assert [m["pokemon_id"] for m in p["time"]] == [25]
    assert p["conquistas"] >= 1
    assert p["conquistas_recentes"][0]["emoji"]
    assert p["grades_completas"] == 0 and p["recorde_maior_menor"] is None

    client.post("/me/maior-ou-menor/partidas", json={"modo": "peso", "sequencia": 8}, headers=h)
    client.post("/me/maior-ou-menor/partidas", json={"modo": "misto", "sequencia": 5}, headers=h)
    client.post("/me/grade", json={"dia": hoje_na_liga().isoformat(), "respostas": [1, 4, 7, 25, 133, 150, 6, 9, 3], "palpites": 9}, headers=h)
    p = client.get("/treinadores/bia.poke").json()
    assert p["recorde_maior_menor"] == 8
    assert p["grades_completas"] == 1


def test_seguir(client, db):
    _, h_caio = _treinador(client, db, "caiodex")
    _, h_bia = _treinador(client, db, "bia.poke")
    _dex(client, h_bia, classico=4)

    assert client.post("/treinadores/caiodex/seguir", headers=h_bia).status_code == 204
    assert client.post("/treinadores/caiodex/seguir", headers=h_bia).status_code == 204  # repetir não quebra

    p = client.get("/treinadores/caiodex", headers=h_bia).json()
    assert p["eu_sigo"] is True
    assert p["seguidores"] == 1
    assert p["meu_hoje"]["classico"] == 4

    assert client.post("/treinadores/bia.poke/seguir", headers=h_bia).status_code == 400
    assert client.post("/treinadores/caiodex/seguir").status_code == 401

    assert client.delete("/treinadores/caiodex/seguir", headers=h_bia).status_code == 204
    assert client.get("/treinadores/caiodex", headers=h_bia).json()["eu_sigo"] is False


def test_nao_segue_perfil_privado(client, db):
    _treinador(client, db, "secreto", publico=False)
    _, h = _treinador(client, db, "curioso")
    assert client.post("/treinadores/secreto/seguir", headers=h).status_code == 404


# ---------- placar ----------


def test_placar_dex_dos_amigos(client, db):
    _, h_eu = _treinador(client, db, "gustavo")
    _, h_caio = _treinador(client, db, "caiodex")
    _, h_bia = _treinador(client, db, "bia.poke")
    _, h_lu = _treinador(client, db, "lu_shiny")
    _treinador(client, db, "estranho")  # não sigo: não aparece

    for nome in ("caiodex", "bia.poke", "lu_shiny"):
        client.post(f"/treinadores/{nome}/seguir", headers=h_eu)

    _dex(client, h_caio, classico=3, sombra=2)  # 5, dois modos
    _dex(client, h_bia, classico=4, sombra=4)  # 8, dois modos
    _dex(client, h_eu, classico=1)  # só um modo: fica atrás de quem fechou os dois
    # lu ainda não jogou

    r = client.get("/placar", params={"jogo": "dex", "escopo": "amigos"}, headers=h_eu).json()
    nomes = [l["nome"] for l in r["linhas"]]
    assert nomes == ["caiodex", "bia.poke", "gustavo", "lu_shiny"]
    assert [l["posicao"] for l in r["linhas"]] == [1, 2, 3, None]
    assert r["linhas"][2]["eu"] is True
    assert r["segue_alguem"] is True and r["tem_nome"] is True


def test_placar_some_quem_ficou_privado(client, db):
    _, h_eu = _treinador(client, db, "gustavo")
    _, h_caio = _treinador(client, db, "caiodex")
    client.post("/treinadores/caiodex/seguir", headers=h_eu)
    _dex(client, h_caio, classico=2)
    client.put("/me/treinador", json={"nome": "caiodex", "perfil_publico": False}, headers=h_caio)

    amigos = client.get("/placar", params={"escopo": "amigos"}, headers=h_eu).json()
    assert [l["nome"] for l in amigos["linhas"]] == ["gustavo"]
    todos = client.get("/placar", params={"escopo": "todos"}).json()
    assert todos["linhas"] == []


def test_placar_liga_de_todos(client, db):
    _, h_a = _treinador(client, db, "ana")
    _, h_b = _treinador(client, db, "beto")
    _, h_c = _treinador(client, db, "caca")
    _liga(client, h_a, 4, 2)
    _liga(client, h_b, 4, 0)  # mesmas vitórias, menos sorteios extras: na frente
    _liga(client, h_c, 5, 3)

    r = client.get("/placar", params={"jogo": "liga", "escopo": "todos"}).json()
    assert [l["nome"] for l in r["linhas"]] == ["caca", "beto", "ana"]
    assert r["linhas"][0]["hoje"]["liga_vitorias"] == 5


def test_placar_dos_amigos_exige_login(client):
    assert client.get("/placar", params={"escopo": "amigos"}).status_code == 401
    assert client.get("/placar", params={"escopo": "todos"}).status_code == 200


def test_sem_nome_voce_aparece_so_pra_voce(client, db, auth):
    _dex(client, auth, classico=2)
    r = client.get("/placar", params={"escopo": "amigos"}, headers=auth).json()
    assert r["tem_nome"] is False
    assert r["linhas"][0]["eu"] is True and r["linhas"][0]["nome"] is None
    assert client.get("/placar", params={"escopo": "todos"}).json()["linhas"] == []
