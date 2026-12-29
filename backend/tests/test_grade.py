"""Grade do Dia: guardar o resultado, raridade, XP, conquistas e placar."""

from datetime import timedelta

from app.core.security import create_access_token
from app.routers.liga import hoje_na_liga
from app.services.grade import contagem_do_dia, raridade, xp_da_grade
from tests.conftest import _criar_usuario

COMPLETA = [1, 4, 7, 25, 133, 150, 6, 9, 3]


def _headers(user):
    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


def _jogar(client, h, respostas, palpites=9, dia=None):
    return client.post(
        "/me/grade",
        json={"dia": (dia or hoje_na_liga()).isoformat(), "respostas": respostas, "palpites": palpites},
        headers=h,
    )


def test_xp_da_grade():
    assert xp_da_grade(0) == 0
    assert xp_da_grade(5) == 50
    assert xp_da_grade(9) == 110  # 90 + 20 de grade completa


def test_raridade():
    jogadores, por_casa = contagem_do_dia([[25] + [0] * 8, [25] + [0] * 8, [133] + [0] * 8, [0] * 9])
    porcentos, pontos = raridade([133] + [0] * 8, jogadores, por_casa)
    assert jogadores == 4
    assert porcentos[0] == 25 and porcentos[1] is None
    assert pontos == 25 + 8 * 100


def test_guardar_resultado(client, auth):
    r = _jogar(client, auth, COMPLETA)
    assert r.status_code == 201
    corpo = r.json()
    assert corpo["registrado"] is True
    assert corpo["xp_ganho"] == 110
    assert corpo["resultado"]["acertos"] == 9
    assert corpo["resultado"]["raridade"] == [100] * 9  # só você jogou: 100% em tudo
    assert corpo["resultado"]["jogadores"] == 1

    # Repetir não conta de novo
    r = _jogar(client, auth, [0] * 9, palpites=9)
    assert r.status_code == 200
    assert r.json()["registrado"] is False and r.json()["xp_ganho"] == 0
    assert r.json()["resultado"]["acertos"] == 9

    assert client.get("/me/grade", headers=auth).json()["acertos"] == 9


def test_sem_jogar_responde_404(client, auth):
    assert client.get("/me/grade", headers=auth).status_code == 404
    assert client.get("/me/grade").status_code == 401


def test_validacoes(client, auth):
    assert _jogar(client, auth, [25, 25] + [0] * 7).status_code == 422  # repetido
    assert _jogar(client, auth, [2000] + [0] * 8).status_code == 422
    assert _jogar(client, auth, [25] * 1).status_code == 422
    assert _jogar(client, auth, COMPLETA, palpites=5).status_code == 400  # mais acertos que palpites
    velha = hoje_na_liga() - timedelta(days=3)
    assert _jogar(client, auth, COMPLETA, dia=velha).status_code == 400
    ontem = hoje_na_liga() - timedelta(days=1)
    assert _jogar(client, auth, COMPLETA, dia=ontem).status_code == 201


def test_raridade_muda_com_mais_gente(client, db, auth):
    _jogar(client, auth, [25] + [0] * 8, palpites=9)
    for nome in ("ana", "beto", "caca"):
        _jogar(client, _headers(_criar_usuario(db, nome=nome)), [133] + [0] * 8, palpites=9)
    r = client.get("/me/grade", headers=auth).json()
    assert r["jogadores"] == 4
    assert r["raridade"][0] == 25


def test_xp_e_conquistas(client, auth):
    _jogar(client, auth, COMPLETA, palpites=9)
    nivel = client.get("/me/nivel", headers=auth).json()
    assert nivel["fontes"]["grade"] == 110
    client.post("/me/conquistas/verificar", headers=auth)
    codigos = {c["codigo"] for c in client.get("/me/dashboard", headers=auth).json()["conquistas"] if c["desbloqueada"]}
    assert {"grade_completa", "sem_errar"} <= codigos


def test_placar_da_grade(client, db):
    h = {}
    for nome in ("ana", "beto", "caca"):
        u = _criar_usuario(db, nome=nome)
        h[nome] = _headers(u)
        client.put("/me/treinador", json={"nome": nome}, headers=h[nome])
    _jogar(client, h["ana"], [25] + [0] * 8, palpites=9)
    _jogar(client, h["beto"], [25, 4] + [0] * 7, palpites=9)  # mais casas: na frente
    _jogar(client, h["caca"], [133] + [0] * 8, palpites=9)  # mesma quantidade da ana, mas mais original

    r = client.get("/placar", params={"jogo": "grade", "escopo": "todos"}).json()
    assert [l["nome"] for l in r["linhas"]] == ["beto", "caca", "ana"]
    assert r["linhas"][0]["hoje"]["grade_acertos"] == 2
