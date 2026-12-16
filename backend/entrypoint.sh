#!/bin/sh
set -e

if [ ! -d "node_modules/.prisma/client" ]; then
  echo "Gerando Prisma Client..."
  npx --no-install prisma generate
fi

if [ -f "dist/scripts/check-db-connection.js" ]; then
  node dist/scripts/check-db-connection.js
fi

MAX_RETRIES=5
ATTEMPT=1

while [ "$ATTEMPT" -le "$MAX_RETRIES" ]; do
  echo "Aplicando migrações do Prisma (tentativa ${ATTEMPT}/${MAX_RETRIES})..."
  if npx --no-install prisma migrate deploy; then
    echo "Migrações aplicadas com sucesso."
    break
  fi

  if [ "$ATTEMPT" -eq "$MAX_RETRIES" ]; then
    echo "Falha ao aplicar migrações do Prisma após ${MAX_RETRIES} tentativas." >&2
    exit 1
  fi

  echo "Banco ainda indisponível (cold start/rede). Aguardando 3s antes de tentar novamente..."
  sleep 3
  ATTEMPT=$((ATTEMPT + 1))
done

exec "$@"
