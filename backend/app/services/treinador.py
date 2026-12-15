"""
Regras do nome de treinador (o @nome que aparece no placar e no perfil).

- 3 a 20 caracteres: letras sem acento, números, ponto e sublinhado
- não começa nem termina com ponto, nem tem dois pontos seguidos
- sem palavrões nem nomes que se passam pelo site
O nome é guardado em minúsculas, então "Gustavo" e "gustavo" são o mesmo.
"""

import re
import unicodedata

TAMANHO_MINIMO = 3
TAMANHO_MAXIMO = 20
_FORMATO = re.compile(r"^[a-z0-9_](?:[a-z0-9_]|\.(?!\.))*[a-z0-9_]$")

RESERVADOS = {
    "admin", "administrador", "adm", "root", "sistema", "suporte", "moderador", "mod", "oficial",
    "dexforge", "staff", "equipe", "api", "null", "undefined", "anonimo", "voce", "eu",
}

# Trechos que não podem aparecer em nenhum lugar do nome. Comparados sem pontos,
# sublinhados e com números trocados pelas letras parecidas (p0rr4 → porra).
PROIBIDOS = (
    "porra", "caralh", "buceta", "boceta", "xoxota", "piroca", "pica", "cacete", "foder", "fodase",
    "fodid", "puta", "puto", "viado", "viadinho", "bicha", "traveco", "arrombad", "otario",
    "vagabund", "vadia", "piranha", "corno", "merda", "bosta", "cuzao", "cusao", "retardad",
    "mongoloid", "macaco", "crioulo", "nazi", "hitler", "estupr", "pedofil", "fuck", "shit",
    "bitch", "nigg", "nigga", "fag", "cunt", "whore", "slut", "rape", "dick", "pussy", "penis",
    "vagina", "sexo", "porn", "xvideo",
)
_TROCAS = str.maketrans({"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s"})


def normalizar(nome: str) -> str:
    """Tira o @, espaços nas pontas e acentos, e deixa minúsculo."""
    nome = nome.strip().lstrip("@").lower()
    return unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode()


def problema_no_nome(nome: str) -> str | None:
    """Explica o que há de errado com o nome (já normalizado), ou None se está ok."""
    if not TAMANHO_MINIMO <= len(nome) <= TAMANHO_MAXIMO:
        return f"Use de {TAMANHO_MINIMO} a {TAMANHO_MAXIMO} caracteres"
    if not _FORMATO.match(nome):
        return "Use só letras sem acento, números, ponto e _ (sem ponto no começo, no fim ou repetido)"
    if nome in RESERVADOS:
        return "Esse nome é reservado"
    limpo = nome.replace(".", "").replace("_", "").translate(_TROCAS)
    if any(p in limpo for p in PROIBIDOS):
        return "Escolha outro nome"
    return None
