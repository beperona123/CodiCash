#!/bin/sh
set -e

if [ ! -d "node_modules/.prisma/client" ]; then
  echo "Gerando Prisma Client..."
  npx --no-install prisma generate
fi

echo "Aplicando migrações do Prisma..."
npx --no-install prisma migrate deploy

exec "$@"
