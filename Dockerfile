FROM nginx:alpine AS tls
RUN apk add --no-cache openssl \
    && mkdir -p /etc/nginx/ssl \
    && openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
       -keyout /etc/nginx/ssl/selfsigned.key \
       -out /etc/nginx/ssl/selfsigned.crt \
       -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 443

FROM node:24-bookworm-slim AS web
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:24-bookworm-slim AS app
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && install -d -m 700 -o node -g node /app/data
COPY backend/ ./backend/
COPY contracts/ ./contracts/
COPY --from=web /app/frontend/dist ./frontend/dist
USER node
ENV NODE_ENV=production DATA_DIR=/app/data
EXPOSE 8000
CMD ["node", "backend/server.js"]
