"""Níveis, XP e títulos."""

from datetime import datetime, timedelta, timezone

from app.models.liga import LigaResultado
from app.models.user_pokemon import UserPokemon
from app.routers.liga import hoje_na_liga
from app.services import nivel as svc

TIME = [6, 25, 94, 130, 143, 448]


def _liga(**extra):
    return {"modo": "livre", "vitorias": 3, "rerolls_usados": 0, "pokemon_ids": TIME, **extra}


def _capturar(db, usuario, ids):
    for i in ids:
        db.add(UserPokemon(user_id=usuario.id, pokemon_id=i, pokemon_nome=f"p{i}", capturado=True, favorito=False, tipos=["normal"]))
    db.commit()


def test_curva_de_niveis():
    assert svc.xp_para_nivel(1) == 0
    assert svc.xp_para_nivel(2) == 100
    assert svc.xp_para_nivel(10) == 2340
    assert svc.xp_para_nivel(30) == 19140
    assert svc.nivel_do_xp(0) == 1
    assert svc.nivel_do_xp(99) == 1 and svc.nivel_do_xp(100) == 2
    assert svc.nivel_do_xp(10**9) == 30
    assert len(svc.TITULOS) == 30 and svc.titulo(30) == "Mestre Pokémon"


def test_xp_de_cada_fonte(client, auth, usuario, db):
    _capturar(db, usuario, range(1, 152))  # Kanto inteiro
    client.post("/me/liga/resultados", json=_liga(vitorias=5), headers=auth)
    client.post("/me/liga/resultados", json=_liga(modo="dia", dia=hoje_na_liga().isoformat(), vitorias=2), headers=auth)
    client.post("/me/conquistas/verificar", headers=auth)

    n = client.get("/me/nivel", headers=auth).json()
    conquistas = n["fontes"]["conquistas"] // svc.XP_POR_CONQUISTA
    assert n["fontes"]["pokedex"] == 151 * 10
    assert n["fontes"]["geracoes"] == 500
    assert n["fontes"]["liga"] == (5 * 15 + 50) + (2 * 15) * 2
    assert conquistas >= 5  # primeira captura, 10, 50, 100, Kanto, Liga...
    assert n["xp"] == sum(n["fontes"].values())
    assert n["nivel"] == svc.nivel_do_xp(n["xp"])
    assert n["xp_do_nivel"] <= n["xp"] < n["xp_do_proximo"]


def test_ligas_livres_rendem_xp_so_5_por_dia(client, auth):
    ganhos = [client.post("/me/liga/resultados", json=_liga(), headers=auth).json()["xp_ganho"] for _ in range(7)]
    assert ganhos == [45] * 5 + [0, 0]
    # A Liga do Dia não entra no limite e vale o dobro; repetida não rende nada
    dia = hoje_na_liga().isoformat()
    assert client.post("/me/liga/resultados", json=_liga(modo="dia", dia=dia), headers=auth).json()["xp_ganho"] == 90
    assert client.post("/me/liga/resultados", json=_liga(modo="dia", dia=dia), headers=auth).json()["xp_ganho"] == 0


def test_limite_de_ligas_livres_e_por_dia(client, auth, usuario, db):
    ontem = datetime.now(timezone.utc) - timedelta(days=1)
    for _ in range(5):
        db.add(LigaResultado(user_id=usuario.id, modo="livre", vitorias=1, rerolls_usados=0, pokemon_ids=TIME, criado_em=ontem))
    db.commit()
    assert client.post("/me/liga/resultados", json=_liga(), headers=auth).json()["xp_ganho"] == 45


def test_subida_de_nivel_e_anunciada_uma_vez(client, auth, usuario, db):
    assert client.post("/me/conquistas/verificar", headers=auth).json()["subiu_para"] is None
    _capturar(db, usuario, range(1, 31))  # 300 XP + conquistas
    resp = client.post("/me/conquistas/verificar", headers=auth).json()
    nivel = client.get("/me/nivel", headers=auth).json()["nivel"]
    assert resp["subiu_para"] == {"nivel": nivel, "titulo": svc.titulo(nivel)}
    assert client.post("/me/conquistas/verificar", headers=auth).json()["subiu_para"] is None


def test_xp_cai_ao_desmarcar_mas_titulos_ficam(client, auth, usuario, db):
    _capturar(db, usuario, range(1, 31))
    client.post("/me/conquistas/verificar", headers=auth)
    alcancado = client.get("/me/nivel", headers=auth).json()["nivel"]
    assert alcancado > 1

    for i in range(1, 31):
        client.put(f"/me/pokemon/{i}", json={"capturado": False}, headers=auth)
    n = client.get("/me/nivel", headers=auth).json()
    assert n["fontes"]["pokedex"] == 0
    assert n["nivel"] < alcancado
    assert n["nivel_maximo"] == alcancado
    assert all(t["desbloqueado"] == (t["nivel"] <= alcancado) for t in n["titulos"])

    # Pode exibir um título de quando estava mais alto
    escolhido = client.put("/me/nivel/titulo", json={"nivel": alcancado}, headers=auth).json()
    assert escolhido["titulo"] == svc.titulo(alcancado) and escolhido["titulo_escolhido"] == alcancado


def test_escolher_titulo(client, auth):
    assert client.put("/me/nivel/titulo", json={"nivel": 2}, headers=auth).status_code == 400
    assert client.put("/me/nivel/titulo", json={"nivel": 0}, headers=auth).status_code == 400
    n = client.put("/me/nivel/titulo", json={"nivel": 1}, headers=auth).json()
    assert n["titulo"] == "Novato"
    n = client.put("/me/nivel/titulo", json={"nivel": None}, headers=auth).json()
    assert n["titulo_escolhido"] is None


def test_painel_traz_o_nivel(client, auth):
    d = client.get("/me/dashboard", headers=auth).json()
    assert d["nivel"]["nivel"] == 1 and d["nivel"]["titulo"] == "Novato"
    assert len(d["nivel"]["titulos"]) == 30


def test_nivel_exige_login(client):
    assert client.get("/me/nivel").status_code == 401
    assert client.put("/me/nivel/titulo", json={"nivel": 1}).status_code == 401


def test_painel_tambem_anuncia_a_subida(client, auth, usuario, db):
    _capturar(db, usuario, range(1, 31))
    assert client.get("/me/dashboard", headers=auth).json()["subiu_para"] is not None
    assert client.post("/me/conquistas/verificar", headers=auth).json()["subiu_para"] is None
