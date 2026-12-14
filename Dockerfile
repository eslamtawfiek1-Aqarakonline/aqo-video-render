FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    fonts-noto-color-emoji libnss3 libdbus-1-3 libatk1.0-0 libgbm1 libasound2 libxrandr2 libxkbcommon0 \
    libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 ca-certificates \
    python3 python3-pil python3-pyproj \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci && npx remotion browser ensure
COPY . .
ENV PORT=8080 NODE_ENV=production
EXPOSE 8080
CMD ["node", "scripts/server.mjs"]
