#!/bin/sh
# Comando de inicialização em PRODUÇÃO (Railway).
# 1. Aplica as migrações pendentes no banco (idempotente: se já estiver em dia, não faz nada)
# 2. Sobe a API na porta que a plataforma informar em $PORT
set -e

alembic upgrade head

exec uvicorn app.main:app \
  --host 0.0.0.0 \
  --port "${PORT:-8000}" \
  --proxy-headers \
  --forwarded-allow-ips="*"
