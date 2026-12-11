"""
Dados no formato da PokéAPI (com valores reais dos jogos) usados nos testes.

Substituem as chamadas HTTP à PokéAPI: os testes rodam sem internet e sempre
com os mesmos dados.
"""
import httpx
B = "https://pokeapi.co/api/v2"
ART = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/{}.png"
STATS = ["hp", "attack", "defense", "special-attack", "special-defense", "speed"]
# id: (nome, tipos, stats, altura dm, peso hg, especie)
P = {
 1:("bulbasaur",["grass","poison"],[45,49,49,65,65,45],7,69,"bulbasaur"),
 2:("ivysaur",["grass","poison"],[60,62,63,80,80,60],10,130,"ivysaur"),
 3:("venusaur",["grass","poison"],[80,82,83,100,100,80],20,1000,"venusaur"),
 4:("charmander",["fire"],[39,52,43,60,50,65],6,85,"charmander"),
 5:("charmeleon",["fire"],[58,64,58,80,65,80],11,190,"charmeleon"),
 6:("charizard",["fire","flying"],[78,84,78,109,85,100],17,905,"charizard"),
 7:("squirtle",["water"],[44,48,65,50,64,43],5,90,"squirtle"),
 8:("wartortle",["water"],[59,63,80,65,80,58],10,225,"wartortle"),
 9:("blastoise",["water"],[79,83,100,85,105,78],16,855,"blastoise"),
 10:("caterpie",["bug"],[45,30,35,20,20,45],3,29,"caterpie"),
 11:("metapod",["bug"],[50,20,55,25,25,30],7,99,"metapod"),
 12:("butterfree",["bug","flying"],[60,45,50,90,80,70],11,320,"butterfree"),
 25:("pikachu",["electric"],[35,55,40,50,50,90],4,60,"pikachu"),
 94:("gengar",["ghost","poison"],[60,65,60,130,75,110],15,405,"gengar"),
 131:("lapras",["water","ice"],[130,85,80,85,95,60],25,2200,"lapras"),
 133:("eevee",["normal"],[55,55,50,45,65,55],3,65,"eevee"),
 143:("snorlax",["normal"],[160,110,65,65,110,30],21,4600,"snorlax"),
 149:("dragonite",["dragon","flying"],[91,134,95,100,100,80],22,2100,"dragonite"),
 196:("espeon",["psychic"],[65,65,60,130,95,110],9,265,"espeon"),
 700:("sylveon",["fairy"],[95,65,65,110,130,60],10,235,"sylveon"),
 10034:("charizard-mega-x",["fire","dragon"],[78,130,111,130,85,100],17,1105,"charizard"),
 10035:("charizard-mega-y",["fire","flying"],[78,104,78,159,115,100],17,1005,"charizard"),
 10196:("charizard-gmax",["fire","flying"],[78,84,78,109,85,100],280,10000,"charizard"),
}
ESPECIE_ID = {"bulbasaur":1,"ivysaur":2,"venusaur":3,"charmander":4,"charmeleon":5,"charizard":6,"squirtle":7,"wartortle":8,
  "blastoise":9,"caterpie":10,"metapod":11,"butterfree":12,"pikachu":25,"gengar":94,"lapras":131,"eevee":133,"snorlax":143,
  "dragonite":149,"espeon":196,"sylveon":700}
sp = lambda n, i: {"name": n, "url": f"{B}/pokemon-species/{i}/"}
lvl = lambda l: [{"trigger": {"name": "level-up"}, "min_level": l}]
item = lambda n: [{"trigger": {"name": "use-item"}, "item": {"name": n}}]
amizade = lambda t=None: [{"trigger": {"name": "level-up"}, "min_happiness": 160, "time_of_day": t or ""}]
no = lambda n, i, det, filhos=(): {"species": sp(n, i), "evolution_details": det, "evolves_to": list(filhos)}
CHAINS = {
 "1": no("bulbasaur",1,[],[no("ivysaur",2,lvl(16),[no("venusaur",3,lvl(32))])]),
 "2": no("charmander",4,[],[no("charmeleon",5,lvl(16),[no("charizard",6,lvl(36))])]),
 "3": no("squirtle",7,[],[no("wartortle",8,lvl(16),[no("blastoise",9,lvl(36))])]),
 "4": no("caterpie",10,[],[no("metapod",11,lvl(7),[no("butterfree",12,lvl(10))])]),
 "10": no("pichu",172,[],[no("pikachu",25,amizade(),[no("raichu",26,item("thunder-stone"))])]),
 "39": no("gastly",92,[],[no("haunter",93,lvl(25),[no("gengar",94,[{"trigger":{"name":"trade"}}])])]),
 "56": no("lapras",131,[]),
 "67": no("eevee",133,[],[no("vaporeon",134,item("water-stone")),no("jolteon",135,item("thunder-stone")),
        no("flareon",136,item("fire-stone")),no("espeon",196,amizade("day")),no("umbreon",197,amizade("night")),
        no("leafeon",470,item("leaf-stone")),no("glaceon",471,item("ice-stone")),
        no("sylveon",700,[{"trigger":{"name":"level-up"},"min_affection":2}])]),
 "72": no("munchlax",446,[],[no("snorlax",143,amizade())]),
 "76": no("dratini",147,[],[no("dragonair",148,lvl(30),[no("dragonite",149,lvl(55))])]),
}
CHAIN_DA_ESPECIE = {"bulbasaur":"1","ivysaur":"1","venusaur":"1","charmander":"2","charmeleon":"2","charizard":"2","squirtle":"3",
  "wartortle":"3","blastoise":"3","caterpie":"4","metapod":"4","butterfree":"4","pikachu":"10","gengar":"39","lapras":"56",
  "eevee":"67","espeon":"67","sylveon":"67","snorlax":"72","dragonite":"76"}
VARIEDADES = {"charizard":[("charizard",6,True),("charizard-mega-x",10034,False),("charizard-mega-y",10035,False),("charizard-gmax",10196,False)],
              "eevee":[("eevee",133,True),("eevee-gmax",10205,False)], "pikachu":[("pikachu",25,True),("pikachu-gmax",10199,False)]}

# Só pra a listagem: nomes e tipos reais do 13 ao 24, e o resto da Pokédex preenchido até 1025
LISTA_EXTRA = {13:("weedle",["bug","poison"]),14:("kakuna",["bug","poison"]),15:("beedrill",["bug","poison"]),
  16:("pidgey",["normal","flying"]),17:("pidgeotto",["normal","flying"]),18:("pidgeot",["normal","flying"]),
  19:("rattata",["normal"]),20:("raticate",["normal"]),21:("spearow",["normal","flying"]),22:("fearow",["normal","flying"]),
  23:("ekans",["poison"]),24:("arbok",["poison"])}
def _lista():
    nomes = {i: v[0] for i, v in P.items()}
    nomes.update({i: v[0] for i, v in LISTA_EXTRA.items()})
    for i in range(1, 1026):
        nomes.setdefault(i, f"especie-{i}")
    return sorted(nomes.items())
def _tipos():
    t = {v[0]: v[1] for v in P.values()}
    t.update({v[0]: v[1] for v in LISTA_EXTRA.values()})
    return t

def _poke(n):
    for i,(nome,tipos,stats,alt,peso,esp) in P.items():
        if n in (str(i), nome):
            return {"id":i,"name":nome,"height":alt,"weight":peso,"types":[{"slot":k+1,"type":{"name":t}} for k,t in enumerate(tipos)],
                    "stats":[{"stat":{"name":s},"base_stat":v} for s,v in zip(STATS,stats)],
                    "sprites":{"other":{"official-artwork":{"front_default":ART.format(i)}}},"cries":{},
                    "species":{"url":f"{B}/pokemon-species/{esp}/"}}
    return None

# Pokédex regionais (a de Galar com números só ilustrativos, pros testes)
def _pokedex(slug):
    if slug == "kanto":
        return [(i, n) for i, n in _lista() if i <= 151]
    if slug == "galar":
        return [(810, "grookey"), (25, "pikachu"), (133, "eevee"), (94, "gengar"), (6, "charizard")]
    if slug == "isle-of-armor":
        return [(1, "bulbasaur"), (7, "squirtle"), (25, "pikachu")]
    return []

# Onde o Pikachu aparece (formato de /pokemon/{id}/encounters)
def _det(metodo, nmin, nmax, chance):
    return {"method": {"name": metodo}, "min_level": nmin, "max_level": nmax, "chance": chance, "condition_values": []}
def _ver(versao, *detalhes):
    return {"version": {"name": versao}, "max_chance": max(d["chance"] for d in detalhes), "encounter_details": list(detalhes)}
ENCONTROS = {
    25: [
        {"location_area": {"name": "viridian-forest-area"},
         "version_details": [_ver("red", _det("walk", 3, 5, 5)), _ver("blue", _det("walk", 3, 5, 5))]},
        {"location_area": {"name": "kanto-power-plant-area"},
         "version_details": [_ver("red", _det("walk", 20, 22, 25), _det("walk", 24, 24, 10)), _ver("blue", _det("walk", 20, 24, 25))]},
        {"location_area": {"name": "pallet-town-area"},
         "version_details": [_ver("yellow", _det("gift", 5, 5, 100))]},
        {"location_area": {"name": "galar-route-4-area"},
         "version_details": [_ver("sword", _det("walk", 15, 18, 10)), _ver("shield", _det("walk", 15, 18, 10))]},
        {"location_area": {"name": "rolling-fields-max-den-a"},
         "version_details": [_ver("sword", _det("max-raid", 15, 20, 5))]},
        {"location_area": {"name": "area-que-nao-existe-na-tabela"},
         "version_details": [_ver("colosseum", _det("snag", 10, 10, 100))]},
    ],
}

def fetch(url):
    caminho = url.split("/api/v2/")[1].rstrip("/")
    if caminho.startswith("pokemon?"):
        return {"results":[{"name":n,"url":f"{B}/pokemon/{i}/"} for i,n in _lista()]}
    tipo_, _, chave = caminho.partition("/")
    if tipo_ == "type":
        return {"pokemon":[{"pokemon":{"name":n},"slot":t.index(chave)+1} for n,t in _tipos().items() if chave in t]}
    if tipo_ == "pokedex":
        return {"pokemon_entries": [{"entry_number": k + 1 if chave != "galar" else [3, 194, 196, 115, 6][k],
                                     "pokemon_species": {"name": n, "url": f"{B}/pokemon-species/{i}/"}}
                                    for k, (i, n) in enumerate(_pokedex(chave))]}
    if tipo_ == "pokemon" and chave.endswith("/encounters"):
        return ENCONTROS.get(int(chave.split("/")[0]), [])
    if tipo_ == "evolution-chain":
        return {"chain": CHAINS[chave]}
    if tipo_ == "pokemon-species":
        nome = chave if not chave.isdigit() else next(k for k,v in ESPECIE_ID.items() if str(v)==chave)
        var = VARIEDADES.get(nome, [(nome, ESPECIE_ID[nome], True)])
        return {"id":ESPECIE_ID[nome],"name":nome,"varieties":[{"is_default":d,"pokemon":{"name":n,"url":f"{B}/pokemon/{i}/"}} for n,i,d in var],
                "evolution_chain":{"url":f"{B}/evolution-chain/{CHAIN_DA_ESPECIE[nome]}/"}}
    if tipo_ == "pokemon":
        d = _poke(chave)
        if d is None:
            raise httpx.HTTPStatusError("404", request=httpx.Request("GET", url), response=httpx.Response(404))
        return d
    raise KeyError(url)
