# DexForge

![CI](https://github.com/gstvakihiro/DexForge/actions/workflows/ci.yml/badge.svg)

**Uma Pokédex completa, com cara de aparelho.** Busca, ficha detalhada, coleção pessoal,
comparador, team builder, painel com níveis e conquistas, jogos (Dex do Dia, Grade do Dia, Maior ou Menor, Duelo de stats, Masmorra do Dia e Liga)
com placar entre amigos — projeto de portfólio full stack, instalável como app no celular.

🌐 **Acesse:** [dexforge-zeta.vercel.app](https://dexforge-zeta.vercel.app)

![Navegando no DexForge: busca, ficha do Charizard e versão shiny](docs/img/navegacao.gif)

## Funcionalidades

<table>
  <tr>
    <td width="50%">
      <img src="docs/img/pokedex.webp" alt="Pokédex com cards coloridos pelo tipo" />
      <p><b>Pokédex</b> — as 1025 espécies, com filtro por nome, tipo, geração e jogo (com a numeração regional de cada jogo) e um sorteio de Pokémon aleatório.</p>
    </td>
    <td width="50%">
      <img src="docs/img/ficha.webp" alt="Ficha do Charizard" />
      <p><b>Ficha</b> — stats em barras segmentadas, fraquezas e resistências, versão shiny, formas (Mega, Gigantamax, regionais) e grito.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/img/evolucao.webp" alt="Evolução ramificada do Eevee" />
      <p><b>Evoluções completas</b> — inclusive as ramificadas, como as 8 do Eevee, com a condição de cada etapa.</p>
    </td>
    <td width="50%">
      <img src="docs/img/comparador.webp" alt="Comparador entre Charizard e Blastoise" />
      <p><b>Comparador</b> — dois Pokémon lado a lado, com vantagem de tipo e link compartilhável.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/img/team-builder.webp" alt="Team Builder com análise do time" />
      <p><b>Team Builder</b> — times de até 6, com fraquezas em comum e cobertura ofensiva calculadas pela tabela de tipos.</p>
    </td>
    <td width="50%">
      <img src="docs/img/painel.webp" alt="Painel com nível, XP, progresso e conquistas" />
      <p><b>Painel, níveis e conquistas</b> — nível de 1 a 30 com títulos, XP por fonte, progresso por geração e por tipo e 32 conquistas com aviso ao desbloquear.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/img/colecao.webp" alt="Coleção pessoal" />
      <p><b>Coleção</b> — favoritos e capturados, com o medidor da Pokédex Nacional.</p>
    </td>
    <td width="50%" align="center">
      <img src="docs/img/celular-ficha.webp" alt="Ficha no celular" width="45%" />
      <img src="docs/img/celular-home.webp" alt="Página inicial no celular" width="45%" />
      <p><b>Responsivo</b> — pensado também para o celular, com a navegação numa barra embaixo.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/img/dex-do-dia.webp" alt="Dex do Dia no modo Clássico, com quatro palpites comparados ao Pokémon secreto" />
      <p><b>Dex do Dia</b> — adivinhe o Pokémon do dia pelas pistas (Clássico) ou pela silhueta (Sombra), com sequência de dias.</p>
    </td>
    <td width="50%">
      <img src="docs/img/liga.webp" alt="Batalha da Liga num ginásio em pixel art" />
      <p><b>Liga</b> — monte um time na sorte e enfrente 5 adversários, do Rival ao Campeão, com a Liga do Dia igual para todos.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/img/grade-do-dia.webp" alt="Grade do Dia com oito casas preenchidas e a porcentagem de quem escolheu o mesmo Pokémon" />
      <p><b>Grade do Dia</b> — um Pokémon por casa que cumpra a regra da linha e a da coluna, com a raridade de cada escolha.</p>
    </td>
    <td width="50%">
      <img src="docs/img/maior-ou-menor.webp" alt="Maior ou Menor comparando os stats somados de Guzzlord e Marowak" />
      <p><b>Maior ou Menor</b> — qual é mais pesado, mais alto, mais rápido ou mais forte, com recorde por modo.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/img/masmorra.webp" alt="Masmorra do Dia: mapa em pixel art iluminado por tocha, energia, itens e o time" width="75%" />
      <p><b>Masmorra do Dia</b> — desça 10 andares no escuro com um Pokémon, recrute e evolua o time pelo caminho e enfrente os chefes.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/img/celular-placar.webp" alt="Placar de hoje do Dex do Dia entre amigos" width="30%" />
      <img src="docs/img/celular-perfil.webp" alt="Perfil público de treinador" width="30%" />
      <p><b>Placar e perfil público</b> — siga amigos, compare os jogos do dia e mostre nível, conquistas e time favorito.</p>
    </td>
  </tr>
</table>

Na ficha, a seção **Onde encontrar** mostra, jogo a jogo, a região, o local, como encontrar,
os níveis e a chance de aparecer, marcando o que é exclusivo de uma versão.

A **Liga** é um minijogo: em seis rodadas, você escolhe um entre três tipos sorteados e depois
um entre três Pokémon daquele tipo (lendários aparecem raramente, e dá para sortear de novo
3 vezes). Com o time montado, enfrenta 5 adversários cada vez mais fortes, do Rival ao Campeão,
em batalhas animadas golpe a golpe numa arena em pixel art: cada adversário tem seu salão,
na cor do tipo dele, e o Campeão luta num salão roxo e dourado. Uma derrota encerra a liga.
Na **Liga do Dia**, todo mundo recebe os mesmos sorteios e adversários e só vale a primeira
tentativa; o resultado se compartilha com uma trilha de quadradinhos (🟩🟩🟩🟥⬛) e um link
cuja prévia mostra o time e até onde a pessoa chegou. Com login, o recorde fica na conta e
a Liga libera 5 conquistas.

O **Dex do Dia** é um jogo diário de adivinhar o Pokémon, igual para todo mundo, em dois modos:
no **Clássico**, cada palpite mostra o que ele tem em comum com o secreto (tipos, geração, cor,
estágio na evolução, altura e peso); na **Sombra**, a silhueta começa bem de perto e se afasta a
cada erro. Nenhum Pokémon se repete no mesmo ano, e quem tem conta acumula sequência de dias,
XP e conquistas.

A **Grade do Dia** é um tabuleiro 3×3: cada casa pede um Pokémon que cumpra a regra da linha e
a da coluna (tipo, geração, estágio na evolução, lendário, peso, altura, velocidade, stats ou
cor), com 9 palpites e sem repetir Pokémon. A grade sai de uma semente com a data, então é a
mesma para todo mundo, e o sorteio garante que toda casa tenha pelo menos 3 respostas. No fim,
cada casa mostra quantos % dos jogadores escolheram o mesmo Pokémon, e a soma vira a pontuação
de **raridade** (quanto menor, mais original).

O **Maior ou Menor** é rápido e sem limite de partidas: aparecem dois Pokémon e você diz se o
segundo tem mais ou menos peso, altura, velocidade ou stats somados (ou tudo misturado, no modo
**Misto**). Empate conta como acerto, o desafiante nunca repete na partida nem fica colado no valor
do outro, e o primeiro erro encerra a sequência. O recorde de cada modo fica na conta.

O **Duelo de stats** é um jogo de cartas contra o computador: cada um começa com 10 Pokémon, quem
está na vez escolhe um stat da própria carta e o maior valor leva as duas. A carta do rival fica
virada, mas mostra os tipos, e há três truques de um uso (**Espiar** um stat dele, **Trocar** de
carta e **Turbo**, que faz o stat valer 1,5×). No **Duelo do Dia**, baralho e escolhas do rival saem
da semente da data, então a partida é igual para todo mundo e entra no placar; no **Duelo livre**,
o baralho é novo a cada partida, com rival Fácil, Normal ou Difícil.

A **Masmorra do Dia** é um roguelite de exploração. Cada andar é uma grade 7×7 no escuro: a
tocha só ilumina as casas em volta, e cada passo gasta energia. Nas casas aparecem grama com
Pokémon selvagens (vencendo, o time ganha experiência e às vezes o selvagem quer entrar), baús,
poções, frutas, armadilhas, fontes, um mercador de trocas e passagens que pulam um andar. Os
Pokémon evoluem ao subir de nível (as evoluções reais, com os níveis encurtados), a vantagem de
tipo decide as batalhas e chefes guardam a escada nos andares 5 e 10, com aviso do tipo deles
um andar antes. Sem energia, o time se cansa a cada passo e pode desmaiar. Toda partida rende
**brasas**, que compram melhorias permanentes no **Acampamento** (mais energia, um quarto lugar no
time, enxergar na diagonal...). As melhorias valem só na **Partida livre** e no **Abismo sem
fundo**, o modo infinito liberado depois de conquistar os 10 andares (um chefe a cada 5 andares e
placar de recordes; lá a experiência depende da diferença de nível, como nos jogos mais novos, e do
andar 20 em diante a **fúria do Abismo** deixa os Pokémon mais fortes a cada andar): a Masmorra do Dia sai da semente da data, é igual para todo mundo, vale uma
partida e entra no placar. De vez em quando aparece um Pokémon **brilhante** (raro e mais forte) ou
um **andar especial** (escuro, sala do tesouro ou ninho de um tipo só). Em cada andar ficam
**treinadores** que combinam com o lugar (Montanhista nas cavernas, Treinadora de Gelo na gruta de
cristal, Médium nas ruínas, Domadora de Dragões no abismo): parados, olhando para um lado, eles
enxergam duas casas à frente; entre na linha de visão e o treinador vem até você. São três
Pokémon um por um, ou quatro numa **batalha em dupla** (Gêmeas e Campistas), sem fuga, com uma
poção ou um cristal de prêmio. Os treinadores são personagens originais em pixel art, com um
bonequinho no mapa e um sprite de batalha de corpo inteiro. O equilíbrio é conferido por
um teste que joga centenas de partidas com sementes fixas. O mapa é pixel
art desenhada no código num canvas de 112×112 e ampliada sem suavizar, a luz da tocha é
recalculada só quando você anda, e os sons são sintetizados na hora com a Web Audio API, sem
arquivos.

Os jogos ficam juntos na aba **Jogos**, e no celular a navegação é uma barra fixa embaixo, ao
alcance do polegar.

O **placar de hoje** compara o Dex do Dia, a Grade do Dia, o Duelo do Dia, a Masmorra do Dia e a Liga do Dia com os amigos (é só seguir, sem
pedido de aceite) ou com todo mundo. Para aparecer, a pessoa escolhe um **nome de treinador**
e ganha um **perfil público** (`/treinador/nome`) com nível, título, conquistas, time favorito
e, para quem visita, um "hoje, vocês dois" comparando os resultados do dia. Ninguém aparece
antes de escolher o nome, o perfil pode ser desligado a qualquer momento, e nome real e e-mail
nunca são mostrados.

Quem tem conta ganha **XP e níveis** (de 1 a 30): 10 XP por captura, 500 por geração completa,
100 por conquista, até 60 por acerto no Dex do Dia, 10 por casa na Grade do Dia (mais 20 pela
grade completa), 5 por ponto de recorde no Maior ou Menor, 60 por vitória no Duelo do
Dia (30 no livre, 45 no Difícil, nas 5 primeiras vitórias do dia), 8 por andar na Masmorra do Dia
(mais 40 ao conquistá-la; 3 por andar nas 5 primeiras partidas livres do dia) e XP na Liga (a do Dia vale o dobro; ligas
livres rendem só as 5 primeiras do dia). Cada nível desbloqueia um título, e a pessoa escolhe qual exibir no Painel. O XP acompanha
a Pokédex de verdade (desmarcar uma captura tira o XP dela), mas os títulos ganhos ficam.

Também tem **modo escuro** (segue o tema do sistema, com um interruptor no topo do aparelho),
login com Google, prévia com imagem ao compartilhar links (inclusive uma por Pokémon)
e navegação por teclado com foco visível.

O DexForge é **instalável como app** (PWA): no Android e no computador pelo botão "Instalar o
app" da página inicial ou pelo menu do navegador; no iPhone, em Compartilhar › Adicionar à Tela
de Início. Ele abre em tela cheia, com ícone próprio e atalhos para o Dex do Dia, a Liga e a Pokédex.

## Stack

**Frontend:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4

**Backend:** FastAPI · SQLAlchemy 2 · Alembic · PostgreSQL · Redis (opcional) · JWT + OAuth Google

**Infra:** Docker · GitHub Actions · Vercel · Railway · Neon

## Arquitetura

```mermaid
flowchart LR
    U[Navegador] --> F[Frontend Next.js<br/>Vercel]
    F -- /api/* repassado --> B[API FastAPI<br/>Railway]
    F -- prévias de link --> P[PokéAPI]
    B --> P
    B --> D[(PostgreSQL<br/>Neon)]
    B --> C[(Cache<br/>Redis ou memória)]
    B --> G[Google OAuth]
```

Algumas decisões que valem destacar:

- **Cache em camadas para a PokéAPI.** Dados de Pokémon quase não mudam, então tudo passa por
  cache com TTL longo. O Redis é opcional: sem ele, o backend usa um cache em memória com limite
  de itens, e se o Redis cair no meio do caminho a API continua respondendo.
- **Tipos sem N+1.** Para os cards mostrarem os tipos, o backend monta uma vez um mapa
  nome → tipos a partir dos 18 endpoints de tipo, em vez de abrir a ficha de cada Pokémon.
- **Conquistas seguras contra concorrência.** O desbloqueio usa `INSERT ... ON CONFLICT DO NOTHING`,
  então duas requisições simultâneas nunca gravam nem anunciam a mesma conquista duas vezes.
- **Prévias de link independentes do backend.** As imagens de Open Graph são geradas no servidor
  do frontend direto da PokéAPI, então funcionam mesmo com a API "dormindo" no plano gratuito.
- **Sessão em cookies protegidos.** Os tokens JWT ficam em cookies `httpOnly` e `SameSite=Lax`,
  que o JavaScript da página não lê. O navegador fala com a API pelo próprio domínio
  (`/api/*`, repassado pelo Next.js), então os cookies são do site e não há CORS. O login
  com Google usa o parâmetro `state` contra login forjado, e a sessão se renova sozinha.
- **Locais sem dezenas de chamadas extras.** A PokéAPI só informa a área de encontro; uma tabela
  gerada a partir dos dados públicos dela (`backend/scripts/gerar_locais.py`) traduz cada área em
  local e região, sem 2 chamadas a mais por área.
- **Liga do Dia justa.** Cada sorteio tem a própria semente (dia + rodada + tipo + nº de
  rerolls), então quem chega à mesma etapa vê as mesmas opções mesmo tendo escolhido diferente
  antes. No banco, um índice único parcial garante uma tentativa por pessoa por dia.
- **Liga sem servidor e testável.** O jogo roda inteiro no navegador, com os stats das 1025
  espécies numa tabela de 99 KB (`frontend/scripts/gerar_dados_liga.py`). Todo sorteio usa um
  gerador com semente, então a mesma semente repete a partida, e a dificuldade foi calibrada
  simulando milhares de ligas: escolhendo bem, cerca de 1 em cada 6 chega ao título.
- **XP calculado, não acumulado.** O XP sai das tabelas que já existem (capturas, conquistas,
  resultados da Liga), então nunca fica fora de sincronia. Só o maior nível alcançado é guardado,
  com um `UPDATE` condicional que impede anunciar a mesma subida duas vezes.
- **Placar sem recalcular todo mundo.** O nível de cada pessoa fica guardado
  (`users.nivel_atual`) sempre que é calculado, então o placar sai de duas consultas, e não do
  XP de cada linha. O nome de treinador é único em minúsculas, com regras e filtro de palavrões
  iguais no servidor e no navegador.
- **Migrações automáticas no deploy.** O `start.sh` roda `alembic upgrade head` antes de subir a API.

## Como rodar localmente

```bash
# Clonar o repositório
git clone https://github.com/gstvakihiro/DexForge.git
cd DexForge

# Copiar os arquivos de variáveis de ambiente
cp frontend/.env.example frontend/.env.local
cp backend/.env.example backend/.env

# Subir com Docker
docker compose up

# Em outro terminal: criar/atualizar as tabelas do banco
docker compose exec backend alembic upgrade head
```

O frontend fica em `localhost:3000` e a documentação da API em `localhost:8000/docs`.

## Testes

A cada push, o GitHub Actions roda as duas suítes:

- **Backend (pytest):** contra um PostgreSQL de verdade, aplicando as migrações num banco vazio.
  Cobre busca e ficha, formas e evoluções ramificadas, coleção, times (inclusive o isolamento
  entre usuários), conquistas com requisições simultâneas, níveis e XP, Liga do Dia (uma
  tentativa por dia), Dex do Dia (sequência e acertos repetidos), nome de treinador, seguir,
  perfil privado e a ordem do placar, Grade do Dia (raridade, validação e XP),
  recordes do Maior ou Menor (só sobem, e o XP vem da diferença), Duelo de stats (uma partida do
  dia, XP das 5 primeiras vitórias livres, ordem do placar), Masmorra (uma partida do dia,
  brasas, melhorias, chefes coerentes com o andar, Abismo sem fundo liberado só para quem
  conquistou, placar), tokens JWT e o cache.
  A PokéAPI é trocada por dados fixos, então os testes não dependem de internet.
- **Frontend (Vitest):** tabela de tipos conferida com as contagens oficiais, contraste
  dos badges de tipo, formatação, as regras da Liga (sorteio, rerolls, raridade dos lendários,
  dificuldade crescente e batalha), os níveis e as regras do Dex do Dia (Pokémon do dia sem
  repetir no ano, comparação das pistas, pontuação e sequência) e da Grade do Dia (um ano
  inteiro de grades sorteadas, todas com resposta em toda casa) e do Maior ou Menor
  (comparações, empate e desafiantes sem repetir) e do Duelo de stats (baralho, empate na
  mesa, truques, rival e partidas do dia que se repetem iguais) e da Masmorra (mapa do dia igual
  para todos, escada longe do começo, chefes nos andares certos, melhorias só na partida livre,
  evolução por nível, brasas iguais às do servidor, treinadores longe do começo e do tipo
  certo, a luta em dupla e uma simulação de centenas de partidas que
  garante que a masmorra continua vencível, mas não fácil).

```bash
# Backend (precisa de um PostgreSQL; ajuste o DATABASE_URL)
cd backend
pip install -r requirements.txt -r requirements-dev.txt
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dexforge_test pytest

# Frontend
cd frontend
npm test
```

## Deploy

| Parte | Onde | Configuração |
|---|---|---|
| Banco | Neon | PostgreSQL gerenciado |
| Backend | Railway | Root directory `backend` (usa o `Dockerfile`; o `start.sh` roda as migrações a cada deploy) |
| Frontend | Vercel | Root directory `frontend` |
| Cache | — | Redis opcional: sem `REDIS_URL`, o backend usa cache em memória |

Variáveis de ambiente do **backend** (Railway): `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (`https://<frontend>/api/auth/google/callback`,
passando pelo proxy do frontend), `FRONTEND_URL` (URL da Vercel) e `ENVIRONMENT=production`.

Variável do **frontend** (Vercel): `NEXT_PUBLIC_API_URL` (URL do backend no Railway, para onde
o Next.js repassa as chamadas `/api/*`).

No Google Cloud Console, a `GOOGLE_REDIRECT_URI` de produção precisa estar cadastrada
em *Authorized redirect URIs*.

## Créditos

Dados e imagens dos Pokémon vêm da [PokéAPI](https://pokeapi.co). Pokémon e os nomes
relacionados são marcas da Nintendo, Game Freak e The Pokémon Company; este é um projeto
de fã, sem fins comerciais. Fonte Chakra Petch sob a licença SIL Open Font License.

## Licença

O código deste projeto está sob a licença MIT — veja [LICENSE](./LICENSE) para detalhes.
