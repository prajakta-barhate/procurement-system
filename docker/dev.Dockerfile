# Development image for docker compose: Node 24 plus OpenSSL, which the Prisma CLI needs.
FROM node:24-bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
