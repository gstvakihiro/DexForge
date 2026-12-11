# DexForge 🔴

![CI](https://github.com/gstvakihiro/DexForge/actions/workflows/ci.yml/badge.svg)

> 🚧 **Projeto em construção.** Acompanhe o progresso pelas fases abaixo.

Uma Pokédex completa, construída como projeto de portfólio full stack — busca, coleção pessoal, comparador, team builder e muito mais.

## Stack

**Frontend:** Next.js · TypeScript · Tailwind CSS · shadcn/ui · TanStack Query

**Backend:** FastAPI · SQLAlchemy · PostgreSQL · Redis · JWT + OAuth Google

**Infra:** Docker · GitHub Actions · Vercel · Railway · Neon · Upstash

## Status do desenvolvimento

- [x] Fase 1 — Base e Autenticação
- [x] Fase 2 — Busca e Detalhes
- [x] Fase 3 — Favoritos e Coleção
- [ ] Fase 4 — Comparador e Team Builder
- [ ] Fase 5 — Dashboard, Conquistas e Deploy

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

## Licença

Este projeto está sob a licença MIT — veja [LICENSE](./LICENSE) para detalhes.
