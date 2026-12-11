# DexForge 🔴

![CI](https://github.com/gstvakihiro/DexForge/actions/workflows/ci.yml/badge.svg)

> 🌐 **Acesse:** [dexforge-zeta.vercel.app](https://dexforge-zeta.vercel.app)

Uma Pokédex completa, construída como projeto de portfólio full stack — busca, coleção pessoal, comparador, team builder, dashboard e conquistas.

## Stack

**Frontend:** Next.js · TypeScript · Tailwind CSS · shadcn/ui · TanStack Query

**Backend:** FastAPI · SQLAlchemy · PostgreSQL · Redis · JWT + OAuth Google

**Infra:** Docker · GitHub Actions · Vercel · Railway · Neon

## Funcionalidades

- 🔎 **Busca** por nome, tipo e geração, com paginação e Pokémon aleatório
- 📄 **Página de detalhe** com tema por tipo, stats, cadeia de evolução e grito
- ❤️ **Coleção pessoal**: favoritos, capturados e progresso da Pokédex Nacional
- ⚖️ **Comparador** de stats e vantagem de tipo, com link compartilhável
- 🧩 **Team Builder** com análise de fraquezas em comum e cobertura ofensiva
- 📊 **Dashboard** com progresso por geração e por tipo
- 🏆 **13 conquistas** com aviso ao desbloquear
- 🔐 Login com Google (OAuth) e JWT com renovação automática

## Status do desenvolvimento

- [x] Fase 1 — Base e Autenticação
- [x] Fase 2 — Busca e Detalhes
- [x] Fase 3 — Favoritos e Coleção
- [x] Fase 4 — Comparador e Team Builder
- [x] Fase 5 — Dashboard, Conquistas e Deploy

## Como rodar localmente

```bash
# Clonar o repositório
git clone https://github.com/gstvakihiro/DexForge.git
cd dexforge

# Copiar os arquivos de variáveis de ambiente
cp frontend/.env.example frontend/.env.local
cp backend/.env.example backend/.env

# Subir com Docker
docker compose up

# Em outro terminal: criar/atualizar as tabelas do banco
docker compose exec backend alembic upgrade head
```

## Deploy

| Parte | Onde | Configuração |
|---|---|---|
| Banco | Neon | PostgreSQL gerenciado |
| Backend | Railway | Root directory `backend` (usa o `Dockerfile`; o `start.sh` roda as migrações a cada deploy) |
| Frontend | Vercel | Root directory `frontend` |
| Cache | — | Redis opcional: sem `REDIS_URL`, o backend usa cache em memória |

Variáveis de ambiente do **backend** (Railway): `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (`https://<backend>/auth/google/callback`),
`FRONTEND_URL` (URL da Vercel) e `ENVIRONMENT=production`.

Variável do **frontend** (Vercel): `NEXT_PUBLIC_API_URL` (URL do backend no Railway).

No Google Cloud Console, a `GOOGLE_REDIRECT_URI` de produção precisa estar cadastrada
em *Authorized redirect URIs*.

## Licença

Este projeto está sob a licença MIT — veja [LICENSE](./LICENSE) para detalhes.
