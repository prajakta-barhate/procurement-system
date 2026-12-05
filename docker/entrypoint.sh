#!/bin/sh
# Start-up for the production image (ADR-011): migrate, seed, then serve.
set -e
cd /app/apps/api

echo "Applying database migrations..."
/app/node_modules/.bin/prisma migrate deploy

echo "Seeding demo data (inserts only missing rows)..."
node dist/db/seed.js

echo "Starting the server..."
exec node dist/server.js
