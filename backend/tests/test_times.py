"""Team Builder (rotas /me/teams)."""

from sqlalchemy import text


def _criar(client, auth, nome="Kanto", ids=(6, 9, 3)):
    r = client.post("/me/teams", json={"nome": nome, "pokemon_ids": list(ids)}, headers=auth)
    assert r.status_code == 201, r.text
    return r.json()


def test_criar_time_na_ordem_e_com_tipos(client, auth):
    time = _criar(client, auth, nome="  Kanto  ")
    assert time["nome"] == "Kanto"  # espaços nas pontas são removidos
    assert [m["pokemon_nome"] for m in time["membros"]] == ["charizard", "blastoise", "venusaur"]
    assert time["membros"][0]["tipos"] == ["fire", "flying"]


def test_validacoes(client, auth):
    assert client.post("/me/teams", json={"nome": "x", "pokemon_ids": [6, 6]}, headers=auth).status_code == 422
    assert client.post("/me/teams", json={"nome": "x", "pokemon_ids": list(range(1, 8))}, headers=auth).status_code == 422
    assert client.post("/me/teams", json={"nome": "   ", "pokemon_ids": []}, headers=auth).status_code == 422
    assert client.post("/me/teams", json={"nome": "x", "pokemon_ids": [99999]}, headers=auth).status_code == 404


def test_trocar_membros_e_renomear(client, auth):
    tid = _criar(client, auth)["id"]
    r = client.put(f"/me/teams/{tid}", json={"pokemon_ids": [25, 94, 143, 149, 6, 9]}, headers=auth)
    assert [m["posicao"] for m in r.json()["membros"]] == list(range(6))

    r = client.put(f"/me/teams/{tid}", json={"nome": "Novo nome"}, headers=auth)
    assert r.json()["nome"] == "Novo nome" and len(r.json()["membros"]) == 6

    r = client.put(f"/me/teams/{tid}", json={"pokemon_ids": [9, 25]}, headers=auth)
    assert [m["pokemon_id"] for m in r.json()["membros"]] == [9, 25]


def test_time_de_outra_pessoa_e_invisivel(client, auth, outro_auth):
    tid = _criar(client, auth)["id"]
    assert client.get(f"/me/teams/{tid}", headers=outro_auth).status_code == 404
    assert client.put(f"/me/teams/{tid}", json={"nome": "hack"}, headers=outro_auth).status_code == 404
    assert client.delete(f"/me/teams/{tid}", headers=outro_auth).status_code == 404
    assert client.get("/me/teams", headers=outro_auth).json() == []


def test_apagar(client, auth):
    tid = _criar(client, auth)["id"]
    assert client.delete(f"/me/teams/{tid}", headers=auth).status_code == 204
    assert client.get(f"/me/teams/{tid}", headers=auth).status_code == 404


def test_apagar_usuario_apaga_times_e_membros(client, auth, usuario, db):
    _criar(client, auth)
    db.delete(usuario)
    db.commit()
    assert db.execute(text("select count(*) from team_members")).scalar() == 0
