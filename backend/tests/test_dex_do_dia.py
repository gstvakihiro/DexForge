"""Dex do Dia: acertos, sequência, XP e conquistas (rotas /me/dex-do-dia)."""

from datetime import date, timedelta

from app.models.dex_do_dia import DexAcerto
from app.routers.liga import hoje_na_liga
from app.services.dex_do_dia import maior_sequencia, sequencia_atual, xp_do_acerto


def _acerto(dia=None, modo="classico", tentativas=3, pokemon_id=445):
    return {"dia": (dia or hoje_na_liga()).isoformat(), "modo": modo, "tentativas": tentativas, "pokemon_id": pokemon_id}


def test_regras_de_xp_e_sequencia():
    assert [xp_do_acerto(t) for t in (1, 3, 9, 40)] == [60, 50, 20, 20]
    d = date(2026, 12, 15)
    dias = {d - timedelta(days=i) for i in range(3)} | {d - timedelta(days=10)}
    assert sequencia_atual(dias, d) == 3
    assert sequencia_atual(dias, d + timedelta(days=1)) == 3  # hoje ainda não jogou
    assert sequencia_atual(dias, d + timedelta(days=2)) == 0
    assert maior_sequencia(dias) == 3
    assert maior_sequencia(set()) == 0


def test_exige_login(client):
    assert client.get("/me/dex-do-dia").status_code == 401
    assert client.post("/me/dex-do-dia/acertos", json=_acerto()).status_code == 401


def test_registra_acerto_e_vale_o_primeiro_de_cada_modo(client, auth):
    r = client.post("/me/dex-do-dia/acertos", json=_acerto(tentativas=3), headers=auth)
    assert r.status_code == 201
    assert r.json()["registrado"] is True and r.json()["xp_ganho"] == 50
    assert r.json()["resumo"]["acertos_de_hoje"] == {"classico": 3}
    assert r.json()["resumo"]["sequencia"] == 1

    repetido = client.post("/me/dex-do-dia/acertos", json=_acerto(tentativas=1), headers=auth)
    assert repetido.status_code == 200
    assert repetido.json() == {**repetido.json(), "registrado": False, "xp_ganho": 0}
    assert repetido.json()["resumo"]["acertos_de_hoje"] == {"classico": 3}

    sombra = client.post("/me/dex-do-dia/acertos", json=_acerto(modo="sombra", tentativas=6), headers=auth)
    assert sombra.json()["xp_ganho"] == 35
    assert sombra.json()["resumo"]["acertos_de_hoje"] == {"classico": 3, "sombra": 6}


def test_aceita_ontem_mas_nao_antes(client, auth):
    hoje = hoje_na_liga()
    assert client.post("/me/dex-do-dia/acertos", json=_acerto(dia=hoje - timedelta(days=1)), headers=auth).status_code == 201
    assert client.post("/me/dex-do-dia/acertos", json=_acerto(dia=hoje - timedelta(days=2)), headers=auth).status_code == 400
    assert client.post("/me/dex-do-dia/acertos", json=_acerto(dia=hoje + timedelta(days=1)), headers=auth).status_code == 400


def test_valida_o_acerto(client, auth):
    for ruim in (_acerto(modo="carta"), _acerto(tentativas=0), _acerto(pokemon_id=0), _acerto(pokemon_id=10001)):
        assert client.post("/me/dex-do-dia/acertos", json=ruim, headers=auth).status_code == 422


def test_sequencia_vem_dos_dias_anteriores(client, auth, usuario, db):
    hoje = hoje_na_liga()
    for i in range(1, 4):
        db.add(DexAcerto(user_id=usuario.id, dia=hoje - timedelta(days=i), modo="classico", tentativas=4, pokemon_id=1))
    db.commit()
    assert client.get("/me/dex-do-dia", headers=auth).json()["sequencia"] == 3
    client.post("/me/dex-do-dia/acertos", json=_acerto(), headers=auth)
    assert client.get("/me/dex-do-dia", headers=auth).json()["sequencia"] == 4


def test_cada_um_ve_o_seu(client, auth, outro_auth):
    client.post("/me/dex-do-dia/acertos", json=_acerto(), headers=auth)
    assert client.get("/me/dex-do-dia", headers=outro_auth).json() == {
        "hoje": hoje_na_liga().isoformat(), "sequencia": 0, "acertos_de_hoje": {}
    }


def test_xp_entra_no_nivel_e_libera_conquistas(client, auth, usuario, db):
    def novas():
        return {c["codigo"] for c in client.post("/me/conquistas/verificar", headers=auth).json()["novas"]}

    hoje = hoje_na_liga()
    # 6 dias seguidos antes de hoje + hoje = 7
    for i in range(1, 7):
        db.add(DexAcerto(user_id=usuario.id, dia=hoje - timedelta(days=i), modo="classico", tentativas=5, pokemon_id=1))
    db.commit()
    assert "semana_seguida" not in novas()

    client.post("/me/dex-do-dia/acertos", json=_acerto(tentativas=1), headers=auth)
    client.post("/me/dex-do-dia/acertos", json=_acerto(modo="sombra", tentativas=2), headers=auth)
    assert {"de_primeira", "olho_afiado", "semana_seguida"} <= novas()

    fontes = client.get("/me/nivel", headers=auth).json()["fontes"]
    assert fontes["dex"] == 6 * 40 + 60 + 55
